# Agent Radar (`agent-radar`) for Google Antigravity

**Agent Radar** is a 100% local, zero-network live radial session visualizer plugin for **Google Antigravity**, inspired by `alexeyw/lot-map`.

Instead of reading through long linear logs of tool calls, **Agent Radar** opens in your Antigravity **Side Pane (`+` -> Agent Radar)** and animates every turn in real time across **10 peripheral stations** surrounding a live **Context Window Saturation Ring**.

## Features

- **10 Native Antigravity Stations**:
  1. **You / Você**: User prompts and interactive questions.
  2. **Model / Modelo**: Planner invocations and active model badge.
  3. **Memory / Memória**: External MCP server tool and resource calls.
  4. **Files / Arquivos**: Workspace reads, writes, edits, and searches (truncated to last 2 path segments).
  5. **Shell / Terminal**: Sandboxed/host commands and background tasks (sanitized to binary + subcommand only).
  6. **Network / Rede**: Web searches, URL reads (hostname only), and Marketplace queries.
  7. **Browser / Navegador**: Live browser subagent and web UI tasks.
  8. **Agents / Agentes**: Subagents, workflows, and swarm members — renders **orbiting dots** while subagents run.
  9. **Skills**: Detects on-demand Antigravity `SKILL.md` activations automatically.
  10. **Hooks**: Session lifecycle milestones, focus updates, and completion status.
- **Exact Context Saturation Ring**: Reads exact `input_tokens + cache_read_tokens + output_tokens` incrementally from the session's `transcript.jsonl`, turning amber at `70%` and red at `90%`, with a 1-click toggle between **200k** (practical budget) and **1M** (full window).
- **Bilingual UI (`EN` / `PT`) & Host Theme Sync**: Switches instantaneously between English and Portuguese and adapts to Antigravity Light/Dark themes.
- **Zero Extra LLM Tokens**: Live UI updates use app-only MCP tools (`visibility: ["app"]`) invisible to the model.
- **Strict Privacy (`Name-Only` Telemetry)**: Runs 100% locally, makes zero network requests, never alters tool inputs/outputs or user permission gates, and strips raw prompts, environment variables, tokens, query parameters, and full paths.

## Quick Install (Users)

Because prebuilt zero-dependency bundles (`dist/` and `hooks/observe.mjs`) are included in the repository, anyone with Google Antigravity and Node.js 20+ can install **Agent Radar** directly without building:

```bash
git clone https://github.com/rooneypinto/agent-radar.git ~/.gemini/config/plugins/agent-radar
```

Antigravity discovers the plugin automatically — no restart required.

## Development & Building from Source

```bash
# Install dependencies
npm install

# Run unit & MCP integration tests
npm test

# Build & install locally into ~/.gemini/config/plugins/agent-radar/
npm run install:plugin
```

## How to Use in Antigravity

- **From the Side Pane UI**: Click the **`+`** button in the Auxiliary (Side) Pane header and select **Agent Radar**.
- **From Chat**: Run `/agent-radar` or ask *"Open Agent Radar in the side pane"*.
- **Manage Plugin**: Open `[agent-radar](customization://agent-radar)` in Antigravity Customizations.

## Credits & License

- **Clean-room implementation** written from scratch specifically for Google Antigravity (`hooks.json` `protojson` contracts, `transcript.jsonl` token telemetry, and SEP-1865 MCP Apps SDK `@modelcontextprotocol/ext-apps`).
- Conceptually inspired by [`alexeyw/lot-map`](https://github.com/alexeyw/lot-map) (MIT License) for Claude Code.
- Released under the [MIT License](./LICENSE).
