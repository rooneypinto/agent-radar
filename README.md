# Agent Radar (`agent-radar`) for Google Antigravity

[![CI](https://github.com/rooneypinto/agent-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/rooneypinto/agent-radar/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/rooneypinto/agent-radar?display_name=tag&color=10b981)](https://github.com/rooneypinto/agent-radar/releases)
[![Interactive Simulator](https://img.shields.io/badge/Interactive-Simulator-8b5cf6?logo=githubpages&logoColor=white)](https://rooneypinto.github.io/agent-radar/)
[![100% Local](https://img.shields.io/badge/Telemetry-100%25%20Local%20%C2%B7%200%20Tokens-06b6d4)](./SECURITY.md)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](./package.json)
[![Stars](https://img.shields.io/github/stars/rooneypinto/agent-radar?style=flat&color=eab308)](https://github.com/rooneypinto/agent-radar/stargazers)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**Language:** English · [Português](./README.pt.md)

**Website & Interactive Simulator:** [`https://rooneypinto.github.io/agent-radar/`](https://rooneypinto.github.io/agent-radar/) · **Source:** [`docs/index.html`](./docs/index.html)

![Agent Radar Animated Preview](./assets/preview.svg)

Modern agentic sessions orchestrate dozens of parallel file reads, shell commands, web lookups, MCP tools, skills, and background subagents—often buried inside long, fast-scrolling logs where it is difficult to see what the agent is doing right now, where latency bottlenecks are happening, or how close the conversation is to saturating its context window. **Agent Radar** brings calm, immediate observability to **Google Antigravity** by opening a live radial telemetry scope directly in your **Side Pane (`+` → Agent Radar)**.

Instead of parsing raw tool traces, every turn animates in real time across **10 native peripheral stations** (*You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks*) surrounding an exact **Context Window Saturation Ring** tailed incrementally from your local `transcript.jsonl` (`200k` / `1M` scale, with proactive `/compact` advisories). You can inspect per-call latency and error bursts in the **Station Performance Inspector**, follow color-coded orbiting satellites for active subagents and workflows, open any activity row in a slide-over detail drawer, or scrub back through long `/goal` and `/teamwork` runs using **Session Replay (`2×` / `4×` / `8×`)**.

Designed from the ground up as a **100% local, zero-network passive observer**, Agent Radar uses app-only SEP-1865 MCP tools (`visibility: ["app"]`) so live updates consume **zero extra LLM tokens**. Strict *Name-Only* sanitization ensures user prompts, full file paths, shell arguments, and query strings are never written to disk (audited in [`SECURITY.md`](./SECURITY.md) and enforced in CI), while native Light/Dark theme sync, full keyboard & `prefers-reduced-motion` accessibility, a bilingual **`EN / PT`** UI, and one-command installation work seamlessly across **macOS, Linux, and Windows**.

---

## Quick Install (macOS, Linux & Windows)

Prebuilt zero-dependency bundles (`dist/` and `hooks/observe.mjs`) are included, so no build step is needed. Requires Google Antigravity and Node.js 20+.

**Option A — One-command installer (macOS, Linux & Windows):**

```bash
npx github:rooneypinto/agent-radar install     # install or update
npx github:rooneypinto/agent-radar status      # show installed version
npx github:rooneypinto/agent-radar uninstall   # remove (add --purge to also delete local telemetry)
```

On Windows, the installer writes Windows-native `hooks.json` and `mcp_config.json` that launch Node.js directly (Antigravity runs hooks through `cmd /c`, which has no `sh`).

**Option B — Git clone (macOS & Linux):**

```bash
git clone https://github.com/rooneypinto/agent-radar.git ~/.gemini/config/plugins/agent-radar
```

Antigravity discovers the plugin automatically — no restart required. Open it via **Side Pane `+` → Agent Radar** or `/agent-radar` in chat.

---

## Why "Agent Radar"?

**Agent Radar** adopts the engineering metaphor of a **Passive Telemetry Radar** (*Real-time Agent Detection And Ranging*):

1. **360° Azimuthal Detection (*Sector Scanning*)**: Rather than an infinite vertical log scrolling off-screen, the radar places the session core at `(0, 0)` and distributes every operational subsystem across 10 fixed azimuths (*You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks*). A rotating radar sweep beam continuously scans the scope, illuminating active sectors with phosphor afterglow echoes and target-lock sonar ripples.
2. **Cognitive Horizon Ranging (*Context Horizon*)**: Just as a radar measures distance to a range boundary, the central gauge measures exact token proximity (`input + cached + output`) toward your context window horizon (`70%` amber warning, `90%` red alert, plus an actionable `/compact` advisory banner at `>= 75%`).
3. **Passive Radar Principle (*Zero-Interference Observation*)**: In aerospace and signal engineering, a **passive radar** detects and tracks targets purely by listening to ambient reflections without emitting disruptive energy of its own. Likewise, **Agent Radar** listens passively to local lifecycle hooks without making network calls, without spending LLM tokens, and without altering prompts, permissions, or privacy.

---

## Key Features

- **10 Native Antigravity Stations**:
  1. **You**: User prompts and interactive questions.
  2. **Model**: Planner invocations, step latency, and active model badge.
  3. **Memory**: External MCP server tool and resource calls.
  4. **Files**: Workspace reads, writes, edits, and searches (truncated to last 2 path segments).
  5. **Shell**: Sandboxed/host commands and background tasks (sanitized to binary + subcommand only).
  6. **Network**: Web searches, URL reads (hostname only), and Marketplace queries.
  7. **Browser**: Live browser subagent and web UI tasks — renders **pink orbiting satellites** while browser subagents work.
  8. **Agents**: Subagents, workflows, and swarm members — renders **color-coded orbiting satellites** (`research`, `self`, `image-generator`, `workflow`, `swarm`) with live elapsed runtime (`s`).
  9. **Skills**: Automatically detects on-demand Antigravity `SKILL.md` activations.
  10. **Hooks**: Session lifecycle milestones, focus updates, and completion status.
- **Session Replay Mode (`Replay 4×` / `2×` / `8×`)**: Chronologically replays recorded session pulses with compressed idle intervals, an interactive timeline scrubber, *Pause/Resume*, and instant return to `Live` (`Esc`) — ideal for reviewing long `/goal` and `/teamwork` runs.
- **Real Per-Call Latency, Station Inspector & Event Detail Drawer**: Measures execution duration (`ms` / `s`) between `PreToolUse` and `PostToolUse`, opens a 4-metric **Station Performance Inspector** on station click, and slides out a **Telemetry Event Detail Drawer** on activity row click (`Esc` to close).
- **Exact Context Saturation Ring + In-App `?` Guide**: Reads exact `input_tokens + cache_read_tokens + output_tokens` incrementally from the session's `transcript.jsonl`, with a 1-click toggle between **200k** and **1M**, plus a built-in **`?`** quick reference drawer.
- **Bilingual UI (`EN` / `PT`) & Host Theme Sync**: Switches instantaneously between English and Portuguese and adapts to Antigravity Light/Dark themes.
- **Zero Extra LLM Tokens**: Live UI updates use app-only MCP tools (`visibility: ["app"]`) invisible to the model.
- **Auditable Privacy (`Name-Only` Telemetry)**: Documented in [`SECURITY.md`](./SECURITY.md) and verified continuously by automated tests in CI.

---

## User Guide: How to Use & Read Agent Radar

*(Inside Antigravity, you can also click the **`?`** button in the top-right corner of Agent Radar anytime to open this guide in English or Portuguese.)*

### 1. How to Open & Use in Antigravity
- **From the Side Pane UI**: Click the **`+`** button in the Auxiliary (Side) Pane header and select **Agent Radar** (click the center hub anytime to fire a manual radar ping!).
- **From Chat**: Run `/agent-radar` or ask *"Open Agent Radar in the side pane"*.
- **Manage Plugin**: Open `[agent-radar](customization://agent-radar)` in Antigravity Customizations.

### 2. Central Hub & Context Window Numbers (`%` and `Current / Scale`)
The center of the radar acts as your **Conversation Context Window Horizon Gauge**:
- **The Two Token Values (e.g., `58.4k / 200k`)**:
  - **1st value (`58.4k` — Current Occupied Context)**: The exact number of tokens processed by the model in the latest step of the active conversation (`Input + Cached + Output`), read incrementally from Antigravity's local `transcript.jsonl`. It represents how much memory this conversation currently occupies.
  - **2nd value (`200k` or `1M` — Context Scale / Ceiling)**: Your chosen reference horizon. Click the **`200k` / `1M`** button in the header to toggle between **`200k`** (standard 200k window / recommended practical horizon before attention or latency degrades) and **`1M`** (full 1-million-token extended window on Gemini models).
- **The Center Percentage (e.g., `29%`) & Ring Color**:
  - Computed as `Current Occupied Context ÷ Selected Scale`, mirrored visually by the circular progress arc:
    - **Green (`0% – 69%`)**: Lightweight, healthy context window.
    - **Amber (`70% – 89%`)**: Context growing dense — at **`≥ 75%`**, an advisory banner appears with your cache-hit ratio suggesting `/compact`.
    - **Red (`≥ 90%`)**: Context window near saturation — run `/compact` in chat to summarize history and free up context immediately.
- **The 4 Metric Boxes Below the Radar**:
  - **Input**: Fresh (uncached) input tokens sent in the latest model step.
  - **Cached**: KV-cached prefix tokens reused from earlier turns in the conversation (high cache ratio = faster responses).
  - **Output**: Tokens generated by the model in its latest step.
  - **Steps**: Total planner steps recorded in the active session.
- **Important Note (Context Window vs. Account Quota)**: These metrics measure **only the memory footprint (context window) of the open conversation** — they do *not* measure your 5-hour or monthly account usage quota.

### 3. Visual Signals & Radar Animations
- **Rotating Sweep Beam Color & Speed**:
  - **Emerald (`#10b981`)**: Idle scanning (`34°/s`) or tracking active tool execution (`112°/s`).
  - **Violet (`#8b5cf6`)**: Model is actively thinking/planning (`112°/s`) with a breathing central halo.
  - **Red (`#ef4444`)**: A tool or step reported an error in the current turn.
- **Spoke Thickness & Phosphor Afterglow**: Spokes grow thicker logarithmically (`log2`) as a station accumulates calls. Visited stations emit a soft phosphor blip echo each time the radar beam sweeps past their azimuth.
- **Flying Signal Packets & `×N` Multipliers**: When the agent dispatches parallel tool calls in a single step (e.g., reading 5 files simultaneously), they travel together with a **`×5`** multiplier badge and trigger dual target-lock sonar ripples on arrival.
- **Dashed Route Trail**: Connects the last 9 distinct stations visited in chronological sequence, with animated directional flow.
- **Spinning Arcs & Error Rings**: In-flight calls spin a glowing arc around their station; errors highlight the station in red and automatically clear when you send your next prompt.

### 4. Subagent Satellites (`Agents` & `Browser`)
Whenever Antigravity spawns background subagents, workflows, or swarm workers, orbiting satellites appear around **`Agents`** (or **`Browser`** for browser subagents) with a live elapsed seconds timer (`14s`) and an active pill strip beneath the radar:
- **Cyan (`#06b6d4`)**: `research` subagent (read-only codebase exploration).
- **Pink (`#ec4899`)**: `browser` subagent (live webview UI interaction, orbiting **Browser**).
- **Violet (`#8b5cf6`)**: `self` subagent (full-capability delegated task).
- **Emerald (`#10b981`)**: `image-generator` subagent.
- **Amber / Gold (`#f59e0b` / `#eab308`)**: `workflow` script or `swarm` worker.

### 5. Controls & Interactive Inspection
- **`Replay 4×`**: Replays up to 160 chronological pulses of the selected session at `2×`, `4×`, or `8×` speed (compressing long idle pauses between user turns), with a draggable timeline scrubber, *Pause/Resume*, and **`Live`** (`Esc`) to return to live monitoring.
- **Click or `Tab` + `Enter` Any Station**: Opens the **Station Performance Inspector** (total calls, average latency, cumulative time, errors, and subagent satellite history) and filters the activity feed (`Esc` to clear).
- **Click or `Enter` Any Activity Row**: Opens the **Slide-Over Telemetry Event Detail Drawer** showing native tool/hook name, exact azimuth (`AZ +18°`), millisecond timestamp, parallel `×N` call breakdown, and privacy boundary proof.
- **Click or `Enter` the Center Hub**: Fires an interactive test radar ping across active stations anytime.
- **`+ Attach Summary` (Host Capability)**: When the host supports `updateModelContext`, attaches a compact *Name-Only* session diagnostics summary to your next chat prompt in one click.
- **Accessibility (`prefers-reduced-motion`) & `?` Guide**: Automatically pauses continuous rotation when the OS requests reduced motion, and offers a built-in bilingual (`EN` / `PT`) `?` quick-reference drawer.

---

## Architecture

Agent Radar operates entirely on your local machine with zero network calls and zero extra LLM tokens:

```mermaid
flowchart LR
  Hooks["Antigravity Lifecycle Hooks (hooks.json)"] --> Observer["Passive Observer (hooks/observe.mjs)"]
  Observer -->|"Name-Only sanitized events (256 KB ring buffer)"| Events["Local JSONL Telemetry"]
  Transcript["Local transcript.jsonl"] -->|"Incremental byte-offset token read"| Server["Stdio MCP Server (dist/server.mjs)"]
  Events --> Server
  Server -->|"App-only MCP tools (visibility: app)"| UI["Side Pane Radar UI (dist/app.html)"]
```

## Project Structure

```text
agent-radar/
├── .github/
│   ├── workflows/            # Multi-OS CI, automated Release & GitHub Pages deploy
│   ├── ISSUE_TEMPLATE/       # Structured YAML bug & feature forms
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── dependabot.yml
├── assets/                   # Logo and animated preview SVG
├── bin/                      # Cross-platform npx CLI installer & POSIX server launcher
├── dist/                     # Prebuilt zero-dependency MCP server & self-contained UI HTML
├── docs/                     # Interactive bilingual GitHub Pages simulator
├── hooks/                    # Passive lifecycle hook launcher & prebuilt observer bundle
├── scripts/                  # esbuild bundler & local plugin sync script
├── skills/agent-radar/       # Antigravity /agent-radar skill definition
├── src/                      # TypeScript source (hooks, MCP server, radar UI)
├── tests/                    # Privacy sanitizer, MCP contract & CLI installer tests
├── plugin.json               # Antigravity plugin manifest
├── hooks.json                # Passive lifecycle hook bindings
└── mcp_config.json           # Stdio MCP server configuration
```

---

## Development & Building from Source

```bash
npm install               # Install dev/build dependencies
npx tsc --noEmit          # Run strict TypeScript typecheck
npm run build             # Rebuild dist/ and hooks/observe.mjs bundles
npm test                  # Run privacy sanitizer, MCP contract & CLI installer tests
npm run install:plugin    # Rebuild bundles & sync to ~/.gemini/config/plugins/agent-radar/
```

---

## Project Links & Governance

- **Interactive Showcase Website**: [`https://rooneypinto.github.io/agent-radar/`](https://rooneypinto.github.io/agent-radar/) *(source: [`docs/index.html`](./docs/index.html))*
- **Security & Privacy Audit**: [`SECURITY.md`](./SECURITY.md)
- **Contributing Guide**: [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Code of Conduct**: [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **Implementation Roadmap**: [`ROADMAP.md`](./ROADMAP.md)
- **Changelog**: [`CHANGELOG.md`](./CHANGELOG.md)

## Credits & License

- *Made using Google Antigravity agents, supervised by [Rooney Pinto](https://github.com/rooneypinto). Clean-room implementation written from scratch for Google Antigravity. Concept inspired by [alexeyw/lot-map](https://github.com/alexeyw/lot-map) (MIT License) for Claude Code.*
- Built on Google Antigravity's native `hooks.json` (`protojson` contracts), `transcript.jsonl` token telemetry, and SEP-1865 MCP Apps SDK (`@modelcontextprotocol/ext-apps`).
- Released under the [MIT License](./LICENSE).

---

**If Agent Radar helps you understand and debug your AI agent sessions, consider giving it a ⭐ on GitHub — and [open an issue](https://github.com/rooneypinto/agent-radar/issues/new/choose) with an idea for a new station, a metric, another agent integration or an accessibility improvement.**
