import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  FILES_TO_COPY,
  installPlugin,
  uninstallPlugin,
  windowsHooksJson,
} from '../bin/agent-radar.mjs';

test('npx CLI installs POSIX and Windows bundles, then uninstalls safely', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-radar-cli-'));

  // 1. POSIX install keeps committed `sh` launchers and marks them executable
  const posixDir = path.join(tmpRoot, 'posix');
  const posix = installPlugin({ targetDir: posixDir, platform: 'linux' });
  assert.equal(posix.version, JSON.parse(fs.readFileSync('plugin.json', 'utf8')).version);
  for (const item of FILES_TO_COPY) {
    assert.ok(fs.existsSync(path.join(posixDir, item.rel)), `missing ${item.rel}`);
  }
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(posixDir, 'mcp_config.json'), 'utf8')),
    JSON.parse(fs.readFileSync('mcp_config.json', 'utf8')),
  );
  if (process.platform !== 'win32') {
    assert.ok(fs.statSync(path.join(posixDir, 'hooks/observe.sh')).mode & 0o111);
    assert.ok(fs.statSync(path.join(posixDir, 'bin/agent-radar-server')).mode & 0o111);
  }

  // 2. Windows install rewrites every hook and the MCP server to launch Node directly (no `sh`)
  const winDir = path.join(tmpRoot, 'win');
  installPlugin({ targetDir: winDir, platform: 'win32' });
  const winHooksRaw = fs.readFileSync(path.join(winDir, 'hooks.json'), 'utf8');
  assert.ok(!winHooksRaw.includes('observe.sh'));
  const commands = winHooksRaw.match(/"command": "[^"]+"/g) ?? [];
  assert.equal(commands.length, 6);
  assert.ok(commands.every((c) => c === '"command": "node hooks/observe.mjs"'));
  const winMcp = JSON.parse(fs.readFileSync(path.join(winDir, 'mcp_config.json'), 'utf8'));
  assert.equal(winMcp.mcpServers.server.command, 'node');
  assert.deepEqual(winMcp.mcpServers.server.args, ['${PLUGIN_ROOT}/dist/server.mjs', '--data_dir=${PLUGIN_DATA}']);

  // Transform keeps every non-command field (events, matchers, timeouts) intact
  const original = JSON.parse(fs.readFileSync('hooks.json', 'utf8'));
  const transformed = JSON.parse(windowsHooksJson(JSON.stringify(original)));
  assert.deepEqual(Object.keys(transformed['agent-radar-telemetry']), Object.keys(original['agent-radar-telemetry']));
  assert.equal(transformed['agent-radar-telemetry'].PreToolUse[0].matcher, '*');

  // 3. CLI entrypoint works end-to-end (status, uninstall)
  const cli = path.resolve('bin/agent-radar.mjs');
  const statusOut = execFileSync(process.execPath, [cli, 'status', '--dir', posixDir], { encoding: 'utf8' });
  assert.match(statusOut, /installed at/);
  const unOut = execFileSync(process.execPath, [cli, 'uninstall', '--dir', posixDir], { encoding: 'utf8' });
  assert.match(unOut, /Removed:/);
  assert.ok(!fs.existsSync(posixDir));

  // 4. Uninstall refuses to delete directories that do not belong to agent-radar
  const foreignDir = path.join(tmpRoot, 'foreign');
  fs.mkdirSync(foreignDir);
  fs.writeFileSync(path.join(foreignDir, 'plugin.json'), JSON.stringify({ name: 'other-plugin' }));
  assert.throws(() => uninstallPlugin({ targetDir: foreignDir }), /Refusing to remove/);
  assert.ok(fs.existsSync(foreignDir));

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});
