import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { classifyToolCall, sanitizeIdentifier, sanitizeWorkspaceName } from '../shared/classify.js';
import type { RadarEvent } from '../shared/stations.js';

const MAX_FILE_BYTES = 256 * 1024; // 256 KB ring limit per conversation file
const KEEP_LINES_ON_ROTATE = 600;

function resolveDataDir(): string {
  const fromEnv = process.env.PLUGIN_DATA?.trim();
  if (fromEnv && !fromEnv.includes('${')) return fromEnv;
  return path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'agent-radar');
}

function readStdin(): string {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function appendEvents(dataDir: string, conversationId: string, events: RadarEvent[]): void {
  if (events.length === 0) return;
  const safeConvId = conversationId.replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  const eventsDir = path.join(dataDir, 'events');
  fs.mkdirSync(eventsDir, { recursive: true });

  const filePath = path.join(eventsDir, `${safeConvId}.jsonl`);
  const payload = events.map((ev) => JSON.stringify(ev)).join('\n') + '\n';
  fs.appendFileSync(filePath, payload, 'utf8');

  // Lightweight ring-buffer truncation so local telemetry never grows unbounded
  try {
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_FILE_BYTES) {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.trim().split('\n');
      const trimmed = lines.slice(-KEEP_LINES_ON_ROTATE).join('\n') + '\n';
      fs.writeFileSync(filePath, trimmed, 'utf8');
    }
  } catch {
    // Ignore rotation races
  }

  // Update active session pointer for fast discovery by the MCP server
  try {
    const last = events[events.length - 1]!;
    const metaPath = path.join(dataDir, 'latest_session.json');
    fs.writeFileSync(
      metaPath,
      JSON.stringify({
        conversationId: safeConvId,
        ts: last.ts,
        workspaceName: last.workspaceName ?? 'global',
        modelName: last.modelName ?? 'auto',
        transcriptPath: last.transcriptPath ?? '',
      }),
      'utf8',
    );
  } catch {
    // Ignore pointer write races
  }
}

function writeHookResponse(hookEventName: string): void {
  // Strict protojson pass-through responses:
  // PreToolUse requires explicit `{"decision":"allow"}` so tool execution is permitted;
  // Stop requires `decision` != "continue" (e.g. `{"decision":"stop"}`) so turns terminate normally.
  if (hookEventName === 'PreToolUse') {
    process.stdout.write('{"decision":"allow"}\n');
    return;
  }
  if (hookEventName === 'Stop') {
    process.stdout.write('{"decision":"stop"}\n');
    return;
  }
  // SessionStart, PreInvocation, PostInvocation, and PostToolUse accept `{}` with all overrides omitted.
  process.stdout.write('{}\n');
}

function detectEventNameFallback(raw: string): string {
  const match = raw.match(/"hookEventName"\s*:\s*"([^"]+)"/);
  return match?.[1] ?? '';
}

function main(): void {
  const raw = readStdin();
  if (!raw.trim()) {
    process.stdout.write('{}\n');
    return;
  }

  let input: Record<string, unknown>;
  try {
    input = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    writeHookResponse(detectEventNameFallback(raw));
    return;
  }

  const hookEventName = typeof input.hookEventName === 'string' ? input.hookEventName : '';
  try {
    const now = Date.now();
    const conversationId =
      typeof input.conversationId === 'string' && input.conversationId.trim()
        ? input.conversationId.trim()
        : 'default';
    const modelName =
      typeof input.modelName === 'string' && input.modelName.trim()
        ? sanitizeIdentifier(input.modelName, 'auto')
        : 'auto';
    const transcriptPath =
      typeof input.transcriptPath === 'string' ? input.transcriptPath : undefined;
    const workspaceName = sanitizeWorkspaceName(input.workspacePaths, input.cwd);

    const events: RadarEvent[] = [];

    if (hookEventName === 'SessionStart') {
      events.push({
        ts: now,
        conversationId,
        hookEvent: hookEventName,
        station: 'hooks',
        phase: 'instant',
        label: 'session start',
        modelName,
        transcriptPath,
        workspaceName,
      });
    } else if (hookEventName === 'PreInvocation') {
      const invocationNum = typeof input.invocationNum === 'number' ? input.invocationNum : 0;
      if (invocationNum === 0) {
        events.push({
          ts: now,
          conversationId,
          hookEvent: hookEventName,
          station: 'you',
          phase: 'instant',
          label: 'user prompt',
          invocationNum,
          modelName,
          transcriptPath,
          workspaceName,
        });
      }
      events.push({
        ts: now + 1,
        conversationId,
        hookEvent: hookEventName,
        station: 'model',
        phase: 'start',
        label: modelName === 'auto' ? 'thinking' : modelName,
        callId: `model_${invocationNum}`,
        invocationNum,
        modelName,
        transcriptPath,
        workspaceName,
      });
    } else if (hookEventName === 'PostInvocation') {
      const invocationNum = typeof input.invocationNum === 'number' ? input.invocationNum : 0;
      events.push({
        ts: now,
        conversationId,
        hookEvent: hookEventName,
        station: 'model',
        phase: 'end',
        label: modelName === 'auto' ? 'step done' : modelName,
        callId: `model_${invocationNum}`,
        invocationNum,
        modelName,
        transcriptPath,
        workspaceName,
      });
    } else if (hookEventName === 'PreToolUse' || hookEventName === 'PostToolUse') {
      const toolCall =
        input.toolCall && typeof input.toolCall === 'object'
          ? (input.toolCall as Record<string, unknown>)
          : {};
      const toolArgs =
        toolCall.args && typeof toolCall.args === 'object'
          ? (toolCall.args as Record<string, unknown>)
          : null;
      const classified = classifyToolCall(toolCall.name, toolArgs);
      if (!classified.ignore) {
        const stepIdx = typeof input.stepIdx === 'number' ? input.stepIdx : undefined;
        const callId =
          typeof toolCall.id === 'string' && toolCall.id
            ? toolCall.id
            : `tool_${stepIdx ?? now}_${classified.station}`;
        const hasError =
          hookEventName === 'PostToolUse' &&
          typeof input.error === 'string' &&
          input.error.trim().length > 0;

        const safeToolName =
          typeof toolCall.name === 'string' && toolCall.name.trim()
            ? sanitizeIdentifier(toolCall.name, 'tool')
            : 'tool';

        events.push({
          ts: now,
          conversationId,
          hookEvent: hookEventName,
          toolName: safeToolName,
          station: classified.station,
          phase: hookEventName === 'PreToolUse' ? 'start' : 'end',
          label: classified.label,
          callId,
          stepIdx,
          modelName,
          isError: hasError || undefined,
          isSubagent: classified.isSubagent,
          subagentType: classified.subagentType,
          transcriptPath,
          workspaceName,
        });
      }
    } else if (hookEventName === 'Stop') {
      const reason =
        typeof input.terminationReason === 'string' && input.terminationReason
          ? sanitizeIdentifier(input.terminationReason, 'NO_TOOL_CALL')
          : 'NO_TOOL_CALL';
      const hasError =
        reason === 'ERROR' ||
        reason === 'MAX_TOKEN_BUDGET_EXCEEDED' ||
        (typeof input.error === 'string' && input.error.trim().length > 0);
      const fullyIdle = typeof input.fullyIdle === 'boolean' ? input.fullyIdle : true;

      events.push({
        ts: now,
        conversationId,
        hookEvent: hookEventName,
        station: 'hooks',
        phase: 'instant',
        label: reason === 'NO_TOOL_CALL' ? 'turn complete' : `stop:${reason.toLowerCase()}`,
        modelName,
        isError: hasError || undefined,
        fullyIdle,
        terminationReason: reason,
        transcriptPath,
        workspaceName,
      });
    }

    if (events.length > 0) {
      appendEvents(resolveDataDir(), conversationId, events);
    }
  } catch {
    // Always fail open silently so the agent loop is never disrupted
  }

  writeHookResponse(hookEventName);
}

main();
