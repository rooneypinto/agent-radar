import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const targetDir =
  process.env.AGENT_RADAR_INSTALL_DIR?.trim() ||
  path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agent-radar');

const FILES_TO_COPY = [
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

fs.mkdirSync(targetDir, { recursive: true });

for (const item of FILES_TO_COPY) {
  const src = path.join(rootDir, item.rel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required build artifact: ${src}. Run "npm run build" first.`);
  }
  const dest = path.join(targetDir, item.rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  if (item.executable) {
    fs.chmodSync(dest, 0o755);
  }
}

console.log(`Installed Agent Radar plugin bundle to: ${targetDir}`);
