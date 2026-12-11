# Agent Radar (`agent-radar`) for Google Antigravity

> *Made using Google Antigravity agents, supervised by [Rooney Pinto](https://github.com/rooneypinto). Clean-room implementation written from scratch for Google Antigravity. Concept inspired by [alexeyw/lot-map](https://github.com/alexeyw/lot-map) (MIT License) for Claude Code.*

![Agent Radar Animated Preview](./assets/preview.svg)

**Agent Radar** is a 100% local, zero-network passive telemetry visualizer plugin for **Google Antigravity**, conceptually inspired by [`alexeyw/lot-map`](https://github.com/alexeyw/lot-map).

Instead of reading through long scrolling logs of tool calls, **Agent Radar** opens in your Antigravity **Side Pane (`+` -> Agent Radar)** and animates every turn in real time across **10 peripheral stations** surrounding a live **Context Window Saturation Ring**.

---

## Why "Agent Radar"?

While *Lot Map* frames an agent session around a transit/station map metaphor, **Agent Radar** adopts the engineering metaphor of a **Passive Telemetry Radar** (*Real-time Agent Detection And Ranging*):

1. **360° Azimuthal Detection (*Varredura de Setores*)**: Rather than an infinite vertical log scrolling off-screen, the radar places the session core at `(0, 0)` and distributes every operational subsystem across 10 fixed azimuths (*You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks*). A rotating radar sweep beam continuously scans the scope, illuminating active sectors with phosphor afterglow echoes and target-lock sonar ripples.
2. **Cognitive Horizon Ranging (*Alcance de Contexto*)**: Just as a radar measures distance to a range boundary, the central gauge measures exact token proximity (`input + cached + output`) toward your context window horizon (`70%` amber warning, `90%` red alert, plus an actionable `/compact` advisory banner at `>= 75%`).
3. **Passive Radar Principle (*Zero-Interference Observation*)**: In aerospace and signal engineering, a **passive radar** detects and tracks targets purely by listening to ambient reflections without emitting disruptive energy of its own. Likewise, **Agent Radar** listens passively to local lifecycle hooks without making network calls, without spending LLM tokens, and without altering prompts, permissions, or privacy.

---

## Key Features

- **10 Native Antigravity Stations**:
  1. **You / Você**: User prompts and interactive questions.
  2. **Model / Modelo**: Planner invocations, step latency, and active model badge.
  3. **Memory / Memória**: External MCP server tool and resource calls.
  4. **Files / Arquivos**: Workspace reads, writes, edits, and searches (truncated to last 2 path segments).
  5. **Shell / Terminal**: Sandboxed/host commands and background tasks (sanitized to binary + subcommand only).
  6. **Network / Rede**: Web searches, URL reads (hostname only), and Marketplace queries.
  7. **Browser / Navegador**: Live browser subagent and web UI tasks.
  8. **Agents / Agentes**: Subagents, workflows, and swarm members — renders **orbiting satellites** while subagents run.
  9. **Skills**: Automatically detects on-demand Antigravity `SKILL.md` activations.
  10. **Hooks**: Session lifecycle milestones, focus updates, and completion status.
- **Real Per-Call Latency & Station Performance Inspector**: Measures execution duration (`ms` / `s`) between `PreToolUse` and `PostToolUse`, highlights slow bottlenecks, and opens a 4-metric performance card (Calls, Avg Time, Total Time, Errors) when you click any station (`Esc` to clear).
- **Exact Context Saturation Ring**: Reads exact `input_tokens + cache_read_tokens + output_tokens` incrementally from the session's `transcript.jsonl`, with a 1-click toggle between **200k** (practical coding budget) and **1M** (full window).
- **Bilingual UI (`EN` / `PT`) & Host Theme Sync**: Switches instantaneously between English and Portuguese and adapts to Antigravity Light/Dark themes.
- **Zero Extra LLM Tokens**: Live UI updates use app-only MCP tools (`visibility: ["app"]`) invisible to the model.
- **Auditable Privacy (`Name-Only` Telemetry)**: Documented in [`SECURITY.md`](./SECURITY.md) and verified continuously by automated tests in CI.

---

## Quick Install (Users)

Because prebuilt zero-dependency bundles (`dist/` and `hooks/observe.mjs`) are included in the repository, anyone with Google Antigravity and Node.js 20+ can install **Agent Radar** directly without building:

```bash
git clone https://github.com/rooneypinto/agent-radar.git ~/.gemini/config/plugins/agent-radar
```

Antigravity discovers the plugin automatically — no restart required.

## How to Use in Antigravity

- **From the Side Pane UI**: Click the **`+`** button in the Auxiliary (Side) Pane header and select **Agent Radar** (click the center hub anytime to fire a manual radar ping!).
- **From Chat**: Run `/agent-radar` or ask *"Open Agent Radar in the side pane"*.
- **Manage Plugin**: Open `[agent-radar](customization://agent-radar)` in Antigravity Customizations.

## Development & Building from Source

```bash
npm install               # Install dev/build dependencies
npm test                  # Run privacy sanitizer & MCP contract tests
npm run install:plugin    # Rebuild bundles & sync to ~/.gemini/config/plugins/agent-radar/
```

---

## Project Links & Governance

- **Interactive Showcase Website**: [`docs/index.html`](./docs/index.html) *(GitHub Pages ready: `https://rooneypinto.github.io/agent-radar/`)*
- **Security & Privacy Audit**: [`SECURITY.md`](./SECURITY.md)
- **Implementation Roadmap**: [`ROADMAP.md`](./ROADMAP.md)
- **Changelog**: [`CHANGELOG.md`](./CHANGELOG.md)

## Credits & License

- *Made using Google Antigravity agents, supervised by [Rooney Pinto](https://github.com/rooneypinto). Clean-room implementation written from scratch for Google Antigravity. Concept inspired by [alexeyw/lot-map](https://github.com/alexeyw/lot-map) (MIT License) for Claude Code.*
- Built on Google Antigravity's native `hooks.json` (`protojson` contracts), `transcript.jsonl` token telemetry, and SEP-1865 MCP Apps SDK (`@modelcontextprotocol/ext-apps`).
- Released under the [MIT License](./LICENSE).
