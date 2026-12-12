import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { RadarStateStore } from './stateStore.js';

const APP_URI = 'ui://agent-radar/app.html';
const APP_MIME = 'text/html;profile=mcp-app';

function parseDataDirArg(): string | undefined {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--data_dir=')) {
      return arg.slice('--data_dir='.length);
    }
  }
  return process.env.PLUGIN_DATA;
}

function resolveAppHtmlPath(): string {
  const override = process.env.AGENT_RADAR_APP_HTML?.trim();
  if (override && fs.existsSync(override)) {
    return override;
  }
  const pluginRoot = process.env.PLUGIN_ROOT?.trim();
  if (pluginRoot) {
    const candidate = path.join(pluginRoot, 'dist', 'app.html');
    if (fs.existsSync(candidate)) return candidate;
  }
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const sibling = path.join(currentDir, 'app.html');
  if (fs.existsSync(sibling)) return sibling;
  return path.resolve(currentDir, '..', 'dist', 'app.html');
}

function loadAppHtml(): string {
  const htmlPath = resolveAppHtmlPath();
  try {
    return fs.readFileSync(htmlPath, 'utf8');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `<!doctype html><html><body style="font-family:sans-serif;padding:16px"><h3>Agent Radar UI bundle missing</h3><p>${msg}</p></body></html>`;
  }
}

async function main(): Promise<void> {
  const store = new RadarStateStore(parseDataDirArg());

  const server = new McpServer(
    {
      name: 'agent-radar',
      version: '0.5.0',
    },
    {
      capabilities: {
        resources: {},
        tools: {},
      },
    },
  );

  // 1. UI HTML Resource (SEP-1865 MCP App)
  server.registerResource(
    'Agent Radar UI',
    APP_URI,
    {
      title: 'Agent Radar',
      description: 'Interactive local-only radial session visualizer for Antigravity',
      mimeType: APP_MIME,
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
    async () => ({
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME,
          text: loadAppHtml(),
        },
      ],
    }),
  );

  // 2. Side-Pane (`aux_pane`) Entrypoint Tool
  server.registerTool(
    'open_agent_radar',
    {
      title: 'Agent Radar',
      description:
        'Opens the live local-only radial session activity map (Agent Radar) in the Antigravity side pane.',
      inputSchema: {
        conversationId: z
          .string()
          .optional()
          .describe('Optional conversation ID to focus. Omit to show the most active session.'),
      },
      _meta: {
        ui: {
          resourceUri: APP_URI,
        },
        'com.google.antigravity/ui': {
          entrypoints: [
            {
              type: 'aux_pane',
              title: 'Agent Radar',
            },
          ],
        },
      },
    },
    async ({ conversationId }) => {
      const snapshot = store.getSnapshot(conversationId);
      const ctxK = Math.round(snapshot.context.totalContextTokens / 1000);
      return {
        content: [
          {
            type: 'text',
            text: `Agent Radar opened in side pane (session: ${snapshot.activeConversationId}, model: ${snapshot.context.model}, context: ~${ctxK}k tokens).`,
          },
        ],
        structuredContent: snapshot as unknown as Record<string, unknown>,
      };
    },
  );

  // 3. App-Only Polling Tool (hidden from model -> zero token overhead!)
  server.registerTool(
    'app_get_state',
    {
      title: 'Get Radar State',
      description: 'App-only live telemetry state fetch.',
      inputSchema: {
        conversationId: z.string().optional(),
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async ({ conversationId }) => {
      const snapshot = store.getSnapshot(conversationId);
      return {
        content: [{ type: 'text', text: 'ok' }],
        structuredContent: snapshot as unknown as Record<string, unknown>,
      };
    },
  );

  // 4. App-Only Preferences Persistence Tool
  server.registerTool(
    'app_save_prefs',
    {
      title: 'Save Radar Preferences',
      description: 'App-only UI preferences persistence (EN/PT language, context ring scale).',
      inputSchema: {
        lang: z.enum(['en', 'pt']).optional(),
        tokenBudget: z.union([z.literal(200000), z.literal(1000000)]).optional(),
        sweepEnabled: z.boolean().optional(),
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async ({ lang, tokenBudget, sweepEnabled }) => {
      const prefs = store.savePrefs({ lang, tokenBudget, sweepEnabled });
      return {
        content: [{ type: 'text', text: 'saved' }],
        structuredContent: { prefs } as unknown as Record<string, unknown>,
      };
    },
  );

  // 5. App-Only Session Reset Tool
  server.registerTool(
    'app_reset_session',
    {
      title: 'Reset Session Radar Telemetry',
      description: 'Clears local radar counters for the selected session.',
      inputSchema: {
        conversationId: z.string().optional(),
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    async ({ conversationId }) => {
      store.resetSession(conversationId);
      const snapshot = store.getSnapshot(conversationId);
      return {
        content: [{ type: 'text', text: 'reset' }],
        structuredContent: snapshot as unknown as Record<string, unknown>,
      };
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  process.stderr.write(`Agent Radar MCP Server fatal error: ${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
