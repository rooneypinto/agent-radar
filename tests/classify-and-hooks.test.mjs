import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

test('hooks/observe.sh sanitizes sensitive data, detects skills, and outputs valid protojson fast', () => {
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-radar-test-'));
  // Windows has no `sh`: exercise the same Node bundle the Windows manifests launch directly.
  const isWin = process.platform === 'win32';
  const hookCmd = isWin ? process.execPath : path.resolve('hooks/observe.sh');
  const hookArgs = isWin ? [path.resolve('hooks/observe.mjs')] : [];

  const runHook = (payload) => {
    const t0 = performance.now();
    const out = execFileSync(hookCmd, hookArgs, {
      input: JSON.stringify(payload),
      env: { ...process.env, PLUGIN_DATA: tmpDataDir },
      encoding: 'utf8',
    });
    const elapsedMs = performance.now() - t0;
    return { out: out.trim(), elapsedMs };
  };

  // 1. PreInvocation (turn 0 -> You + Model)
  const r1 = runHook({
    hookEventName: 'PreInvocation',
    conversationId: 'conv-123',
    invocationNum: 0,
    modelName: 'gemini-4-carbon-medium',
    lastUserInput: 'SUPER_SECRET_PASSWORD_12345',
    workspacePaths: ['/Users/rooney/Downloads/Projects/my-secret-repo'],
  });
  assert.equal(r1.out, '{}');
  assert.ok(r1.elapsedMs < 350, `Hook took too long: ${r1.elapsedMs}ms`);

  // 2. PreToolUse reading SKILL.md -> routes to Skills station
  const r2 = runHook({
    hookEventName: 'PreToolUse',
    conversationId: 'conv-123',
    stepIdx: 2,
    toolCall: {
      id: 'call_skill_1',
      name: 'read_file',
      args: {
        Path: '/Users/rooney/.gemini/antigravity/builtin/skills/mcp-app-development/SKILL.md',
      },
    },
  });
  assert.equal(r2.out, '{"decision":"allow"}');

  // 3. PreToolUse running shell command with secret env var & token flags -> sanitizes to binary + subcommand
  const r3 = runHook({
    hookEventName: 'PreToolUse',
    conversationId: 'conv-123',
    stepIdx: 3,
    toolCall: {
      id: 'call_cmd_1',
      name: 'run_command',
      args: {
        CommandLine: 'API_KEY=sk-secret-9999 curl -H "Authorization: Bearer secret" https://api.example.com/v1/users?token=abc',
      },
    },
  });
  assert.equal(r3.out, '{"decision":"allow"}');

  // 4. PreToolUse reading URL with credentials/query -> keeps hostname only
  runHook({
    hookEventName: 'PreToolUse',
    conversationId: 'conv-123',
    stepIdx: 4,
    toolCall: {
      id: 'call_net_1',
      name: 'read_url_content',
      args: {
        Url: 'https://admin:hunter2@docs.antigravity.google:8443/private/path?api_key=xyz#hash',
      },
    },
  });

  // 5. Internal Agent Radar tool -> ignored completely
  runHook({
    hookEventName: 'PreToolUse',
    conversationId: 'conv-123',
    stepIdx: 5,
    toolCall: {
      id: 'call_internal',
      name: 'agent-radar_open_agent_radar',
      args: {},
    },
  });

  // 6. Stop hook -> valid Stop decision
  const rStop = runHook({
    hookEventName: 'Stop',
    conversationId: 'conv-123',
    terminationReason: 'NO_TOOL_CALL',
    fullyIdle: true,
  });
  assert.equal(rStop.out, '{"decision":"stop"}');

  // Verify stored JSONL events contain zero secrets
  const eventsRaw = fs.readFileSync(path.join(tmpDataDir, 'events', 'conv-123.jsonl'), 'utf8');
  assert.ok(!eventsRaw.includes('SUPER_SECRET_PASSWORD_12345'));
  assert.ok(!eventsRaw.includes('sk-secret-9999'));
  assert.ok(!eventsRaw.includes('hunter2'));
  assert.ok(!eventsRaw.includes('api_key=xyz'));
  assert.ok(!eventsRaw.includes('/Users/rooney'));
  assert.ok(!eventsRaw.includes('open_agent_radar'));

  const events = eventsRaw
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));

  assert.equal(events[0].station, 'you');
  assert.equal(events[1].station, 'model');
  assert.equal(events[2].station, 'skills');
  assert.equal(events[2].label, 'skill:mcp-app-development');
  assert.equal(events[3].station, 'shell');
  assert.equal(events[3].label, 'curl');
  assert.equal(events[4].station, 'network');
  assert.equal(events[4].label, 'docs.antigravity.google');
  assert.equal(events[5].station, 'hooks');
  assert.equal(events[5].label, 'turn complete');

  fs.rmSync(tmpDataDir, { recursive: true, force: true });
});
