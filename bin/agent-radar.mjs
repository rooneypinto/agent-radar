#!/usr/bin/env node
// Agent Radar cross-platform installer CLI (zero runtime dependencies).
//
//   npx github:rooneypinto/agent-radar install      Install or update the plugin
//   npx github:rooneypinto/agent-radar uninstall    Remove the plugin (--purge also deletes local telemetry)
//   npx github:rooneypinto/agent-radar status       Show installed version and paths
//
// On macOS/Linux the committed POSIX launchers are used as-is. On Windows, where Antigravity
// runs hooks through `cmd /c` and has no `sh`, the installer writes Windows-native manifests
// that invoke the prebuilt Node bundles directly.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ID = 'agent-radar';
export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const FILES_TO_COPY = [
  { rel: 'plugin.json' },
  { rel: 'mcp_config.json' },
  { rel: 'hooks.json' },
  { rel: 'README.md' },
  { rel: 'LICENSE' },
  { rel: 'SECURITY.md' },
  { rel: 'CHANGELOG.md' },
  { rel: 'assets/logo.svg' },
  { rel: 'bin/agent-radar-server', executable: true },
  { rel: 'hooks/observe.sh', executable: true },
  { rel: 'hooks/observe.mjs' },
  { rel: 'dist/server.mjs' },
  { rel: 'dist/app.html' },
  { rel: 'skills/agent-radar/SKILL.md' },
];

export function defaultInstallDir() {
  return (
    process.env.AGENT_RADAR_INSTALL_DIR?.trim() ||
    path.join(os.homedir(), '.gemini', 'config', 'plugins', PLUGIN_ID)
  );
}

export function pluginDataDirs() {
  return [
    path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', PLUGIN_ID),
    path.join(os.homedir(), '.gemini', 'codenotch-bridge', 'plugin_data', PLUGIN_ID),
  ];
}

/** Windows hooks run via `cmd /c` (no `sh`), so call the prebuilt Node bundle directly. */
export function windowsHooksJson(posixHooksJson) {
  const hooks = JSON.parse(posixHooksJson);
  const rewrite = (node) => {
    if (Array.isArray(node)) {
      node.forEach(rewrite);
    } else if (node && typeof node === 'object') {
      if (node.type === 'command' && typeof node.command === 'string') {
        node.command = 'node hooks/observe.mjs';
      }
      Object.values(node).forEach(rewrite);
    }
  };
  rewrite(hooks);
  return `${JSON.stringify(hooks, null, 2)}\n`;
}

/** Windows has no `sh`, so spawn the bundled stdio MCP server with Node directly. */
export function windowsMcpConfigJson() {
  const config = {
    mcpServers: {
      server: {
        command: 'node',
        args: ['${PLUGIN_ROOT}/dist/server.mjs', '--data_dir=${PLUGIN_DATA}'],
      },
    },
  };
  return `${JSON.stringify(config, null, 2)}\n`;
}

function readPackageVersion(root) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'plugin.json'), 'utf8')).version ?? 'unknown';
  } catch {
    return null;
  }
}

export function installPlugin({ targetDir = defaultInstallDir(), platform = process.platform, sourceDir = PACKAGE_ROOT } = {}) {
  for (const item of FILES_TO_COPY) {
    const src = path.join(sourceDir, item.rel);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required bundle file: ${src}. Run "npm run build" first.`);
    }
  }

  fs.mkdirSync(targetDir, { recursive: true });
  for (const item of FILES_TO_COPY) {
    const src = path.join(sourceDir, item.rel);
    const dest = path.join(targetDir, item.rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    if (item.executable && platform !== 'win32') {
      fs.chmodSync(dest, 0o755);
    }
  }

  if (platform === 'win32') {
    const posixHooks = fs.readFileSync(path.join(sourceDir, 'hooks.json'), 'utf8');
    fs.writeFileSync(path.join(targetDir, 'hooks.json'), windowsHooksJson(posixHooks), 'utf8');
    fs.writeFileSync(path.join(targetDir, 'mcp_config.json'), windowsMcpConfigJson(), 'utf8');
  }

  return { targetDir, platform, version: readPackageVersion(targetDir) };
}

export function uninstallPlugin({ targetDir = defaultInstallDir(), purge = false } = {}) {
  const removed = [];
  const manifest = path.join(targetDir, 'plugin.json');
  if (fs.existsSync(manifest)) {
    let name = '';
    try {
      name = JSON.parse(fs.readFileSync(manifest, 'utf8')).name;
    } catch {
      // Unreadable manifest: refuse to delete an unknown directory.
    }
    if (name !== PLUGIN_ID) {
      throw new Error(`Refusing to remove ${targetDir}: plugin.json does not belong to "${PLUGIN_ID}".`);
    }
    fs.rmSync(targetDir, { recursive: true, force: true });
    removed.push(targetDir);
  }
  if (purge) {
    for (const dir of pluginDataDirs()) {
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
        removed.push(dir);
      }
    }
  }
  return removed;
}

function parseArgs(argv) {
  const opts = { command: 'help', dir: undefined, platform: undefined, purge: false };
  const rest = [...argv];
  while (rest.length > 0) {
    const arg = rest.shift();
    if (arg === '--dir') opts.dir = rest.shift();
    else if (arg.startsWith('--dir=')) opts.dir = arg.slice('--dir='.length);
    else if (arg === '--platform') opts.platform = rest.shift();
    else if (arg.startsWith('--platform=')) opts.platform = arg.slice('--platform='.length);
    else if (arg === '--purge') opts.purge = true;
    else if (arg === '--uninstall') opts.command = 'uninstall';
    else if (arg === '--version' || arg === '-v') opts.command = 'version';
    else if (arg === '--help' || arg === '-h') opts.command = 'help';
    else if (!arg.startsWith('-')) opts.command = arg;
  }
  return opts;
}

const HELP = `Agent Radar installer

Usage:
  npx github:rooneypinto/agent-radar install              Install or update the plugin
  npx github:rooneypinto/agent-radar uninstall [--purge]  Remove the plugin (--purge deletes local telemetry)
  npx github:rooneypinto/agent-radar status               Show install location and version

Options:
  --dir <path>        Custom install directory (default: ~/.gemini/config/plugins/agent-radar)
  --platform <name>   Override target platform (darwin | linux | win32)
`;

export function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  const targetDir = opts.dir ? path.resolve(opts.dir) : defaultInstallDir();

  switch (opts.command) {
    case 'install':
    case 'update': {
      const res = installPlugin({ targetDir, platform: opts.platform ?? process.platform });
      console.log(`Agent Radar v${res.version} installed to: ${res.targetDir}`);
      if (res.platform === 'win32') {
        console.log('Windows manifests written (hooks and MCP server launch Node.js directly).');
      }
      console.log('Antigravity discovers the plugin automatically. Open it via Side Pane "+" -> Agent Radar.');
      return 0;
    }
    case 'uninstall': {
      const removed = uninstallPlugin({ targetDir, purge: opts.purge });
      if (removed.length === 0) {
        console.log(`Agent Radar is not installed at: ${targetDir}`);
      } else {
        for (const dir of removed) console.log(`Removed: ${dir}`);
      }
      return 0;
    }
    case 'status': {
      const version = readPackageVersion(targetDir);
      console.log(version ? `Agent Radar v${version} installed at: ${targetDir}` : `Agent Radar is not installed at: ${targetDir}`);
      console.log(`Bundled package version: v${readPackageVersion(PACKAGE_ROOT)}`);
      return 0;
    }
    case 'version':
      console.log(readPackageVersion(PACKAGE_ROOT));
      return 0;
    default:
      console.log(HELP);
      return opts.command === 'help' ? 0 : 1;
  }
}

function isDirectRun() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  try {
    process.exitCode = main();
  } catch (err) {
    console.error(`Agent Radar installer error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}
