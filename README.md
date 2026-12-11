# Agent Radar (`agent-radar`) for Google Antigravity

**Agent Radar** is a 100% local, zero-network live radial session visualizer plugin for **Google Antigravity**, inspired by `alexeyw/lot-map`.

Instead of reading through long linear logs of tool calls, **Agent Radar** opens in your Antigravity **Side Pane (`+` -> Agent Radar)** and animates every turn in real time across **10 peripheral stations** surrounding a live **Context Window Saturation Ring**.

## Why "Agent Radar"?

While *Lot Map* frames an agent session around a transit/station map metaphor, **Agent Radar** adopts the engineering metaphor of a **Passive Telemetry Radar** (*Real-time Agent Detection And Ranging*):

1. **360° Azimuthal Detection (*Varredura de Setores*)**: Rather than an infinite vertical log scrolling off-screen, the radar places the session core at `(0, 0)` and distributes every operational subsystem across 10 fixed azimuths (*You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks*). A rotating radar sweep beam continuously scans the scope, illuminating active sectors with phosphor afterglow echoes and target-lock sonar ripples.
2. **Cognitive Horizon Ranging (*Alcance de Contexto*)**: Just as a radar measures distance to a range boundary, the central gauge measures exact token proximity (`input + cached + output`) toward your context window horizon (`70%` amber warning, `90%` red alert), letting you trigger `/compact` before quality degrades.
3. **Passive Radar Principle (*Zero-Interference Observation*)**: In aerospace and signal engineering, a **passive radar** detects and tracks targets purely by listening to ambient reflections without emitting disruptive energy of its own. Likewise, **Agent Radar** listens passively to local lifecycle hooks without making network calls, without spending LLM tokens, and without altering prompts, permissions, or privacy.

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
