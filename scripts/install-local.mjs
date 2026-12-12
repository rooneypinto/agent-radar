import { installPlugin } from '../bin/agent-radar.mjs';

const res = installPlugin();
console.log(`Installed Agent Radar plugin bundle to: ${res.targetDir}`);
