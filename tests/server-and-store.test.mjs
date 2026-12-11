import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

test('MCP server aggregates parallel pulses, orbiting subagents, error states, and exact transcript tokens', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-radar-store-'));
  const fakeTranscript = path.join(tmpDir, 'transcript.jsonl');

  // Simulate Antigravity transcript.jsonl with exact token telemetry
  const transcriptRows = [
    {
      step_index: 0,
      source: 'USER_EXPLICIT',
      type: 'USER_INPUT',
      created_at: '2026-12-11T19:00:00Z',
      content: 'Build feature X',
    },
    {
      step_index: 1,
      source: 'MODEL',
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-11T19:00:05Z',
      model: 'gemini-4-carbon-medium',
      input_tokens: 12000,
      cache_read_tokens: 138000,
      output_tokens: 1500,
    },
  ];
  fs.writeFileSync(fakeTranscript, transcriptRows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');

  const hookScript = path.resolve('hooks/observe.sh');
  const sendHook = (payload) =>
    execFileSync(hookScript, [], {
      input: JSON.stringify({
        conversationId: 'session-alpha',
        transcriptPath: fakeTranscript,
        workspacePaths: ['/Users/rooney/Downloads/Projects/lot-map-antigravity-plugin'],
        ...payload,
      }),
      env: { ...process.env, PLUGIN_DATA: tmpDir },
      encoding: 'utf8',
    });

  // Turn 1: User prompt + 2 parallel file reads + 1 active subagent + 1 failed shell call
  sendHook({ hookEventName: 'PreInvocation', invocationNum: 0, modelName: 'gemini-4-carbon-medium' });
  sendHook({ hookEventName: 'PostInvocation', invocationNum: 0, modelName: 'gemini-4-carbon-medium' });

  sendHook({
    hookEventName: 'PreToolUse',
    stepIdx: 2,
    toolCall: { id: 'f1', name: 'read_file', args: { Path: '/repo/src/a.ts' } },
  });
  sendHook({
    hookEventName: 'PreToolUse',
    stepIdx: 2,
    toolCall: { id: 'f2', name: 'read_file', args: { Path: '/repo/src/b.ts' } },
  });
  sendHook({
    hookEventName: 'PostToolUse',
    stepIdx: 2,
    toolCall: { id: 'f1', name: 'read_file', args: { Path: '/repo/src/a.ts' } },
  });
  sendHook({
    hookEventName: 'PostToolUse',
    stepIdx: 2,
    toolCall: { id: 'f2', name: 'read_file', args: { Path: '/repo/src/b.ts' } },
  });

  // Spawn an active subagent (stays in-flight -> orbiting dot!)
  sendHook({
    hookEventName: 'PreToolUse',
    stepIdx: 3,
    toolCall: {
      id: 'sub1',
      name: 'invoke_subagent',
      args: { TypeName: 'research', Role: 'Codebase Researcher' },
    },
  });

  // Failed shell command -> glowing red error on shell station
  sendHook({
    hookEventName: 'PreToolUse',
    stepIdx: 4,
    toolCall: { id: 'sh1', name: 'run_command', args: { CommandLine: 'npm test' } },
  });
  sendHook({
    hookEventName: 'PostToolUse',
    stepIdx: 4,
    error: 'exit status 1',
    toolCall: { id: 'sh1', name: 'run_command', args: { CommandLine: 'npm test' } },
  });

  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');

  const transport = new StdioClientTransport({
    command: './bin/agent-radar-server',
    args: [`--data_dir=${tmpDir}`],
  });
  const client = new Client({ name: 'test-suite', version: '1.0.0' });
  await client.connect(transport);

  const stateRes = await client.callTool({ name: 'app_get_state', arguments: {} });
  const snap = stateRes.structuredContent;

  assert.equal(snap.activeConversationId, 'session-alpha');
  assert.equal(snap.context.totalContextTokens, 151500); // 12000 + 138000 + 1500
  assert.equal(snap.context.model, 'gemini-4-carbon-medium');
  assert.equal(snap.stations.files.count, 2);
  assert.ok(snap.stations.files.completedDurationCount >= 2);
  assert.ok(snap.stations.files.totalDurationMs >= 2);
  assert.equal(snap.stations.shell.hasError, true);
  assert.equal(snap.stations.shell.errorCount, 1);
  assert.equal(snap.orbitingSubagents.length, 1);
  assert.equal(snap.orbitingSubagents[0].role, 'Codebase-Researcher');

  // Parallel file reads grouped with multiplier ×2
  const filesPulse = snap.latestPulses.find((p) => p.station === 'files');
  assert.ok(filesPulse);
  assert.equal(filesPulse.multiplier, 2);

  // Next user prompt clears previous red error state and resets in-flight
  sendHook({ hookEventName: 'PreInvocation', invocationNum: 0, modelName: 'gemini-4-carbon-medium' });
  const stateRes2 = await client.callTool({ name: 'app_get_state', arguments: {} });
  assert.equal(stateRes2.structuredContent.stations.shell.hasError, false);

  // Verify ui://agent-radar/app.html resource returns valid self-contained MCP App HTML
  const uiRes = await client.readResource({ uri: 'ui://agent-radar/app.html' });
  assert.equal(uiRes.contents.length, 1);
  assert.equal(uiRes.contents[0].mimeType, 'text/html;profile=mcp-app');
  assert.ok(uiRes.contents[0].text.includes('Agent Radar'));
  assert.ok(!uiRes.contents[0].text.includes('<script src='));

  await client.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
