# Agent Radar (`agent-radar`) — Project Memory & Engineering Context

This file preserves complete architectural and operational context across Antigravity sessions (and after `/compact`) so future turns can resume work immediately without re-deriving design decisions.

## 1. Project Identity & Repository
- **Plugin Name**: `agent-radar` (**Agent Radar**, current version `1.0.0`)
- **GitHub Repository**: `https://github.com/rooneypinto/agent-radar` (**Public**, MIT License)
- **Showcase Website**: `docs/index.html` — directly linked inside the repository and ready for **GitHub Pages** (`Branch: main`, `Folder: /docs` -> `https://rooneypinto.github.io/agent-radar/`, bidirectional links with `README.md` and `plugin.json`)
- **Local Install Target**: `~/.gemini/config/plugins/agent-radar/` (deployed via `npm run install:plugin`, or for end users `npx github:rooneypinto/agent-radar install` through the zero-dependency CLI `bin/agent-radar.mjs`)
- **Official Authorship Credit**:
  `Made using Google Antigravity agents, supervised by [Rooney Pinto](https://github.com/rooneypinto). Clean-room implementation written from scratch for Google Antigravity. Concept inspired by [alexeyw/lot-map](https://github.com/alexeyw/lot-map) (MIT License) for Claude Code.`
- **Repository Language Policy**: All repository Markdown docs (`README.md`, `ROADMAP.md`, `CHANGELOG.md`, `SECURITY.md`, `AGENTS.md`, `SKILL.md`), manifests, comments, and commit messages MUST be written in **100% pure English** (no mixed Portuguese parentheticals). Portuguese strings belong strictly inside the dedicated `pt` UI localization dictionaries (`src/shared/stations.ts`, `src/ui/main.ts`, and `docs/index.html`).

## 2. Architecture & Critical Antigravity Invariants
1. **Passive Lifecycle Hooks (`hooks.json` + `src/hooks/observe.ts` -> `hooks/observe.mjs`)**:
   - **CRITICAL INVARIANT**: In Antigravity `protojson`, `PreToolUse` **MUST** output `{"decision":"allow"}\n` (emitting empty `{}` causes Antigravity to deny all tool calls with `tool call denied by pre-tool hook`). `Stop` **MUST** output `{"decision":"stop"}\n` (any value other than `"continue"`). `SessionStart`, `PreInvocation`, `PostInvocation`, and `PostToolUse` output `{}\n`.
   - `hooks/observe.sh` and `bin/agent-radar-server` resolve Node.js across NVM (`~/.nvm/versions/node/*/bin/node`), Homebrew (`/opt/homebrew/bin/node`), and `/usr/local/bin/node` because GUI Electron processes on macOS may not load `~/.zshrc`.
   - **Strict Name-Only Privacy (`src/shared/classify.ts`, documented in `SECURITY.md`)**: Never persist raw prompts, file contents, env assignments (`KEY=secret`), CLI flags/arguments, full user paths (keep last 2 segments only), or URL credentials/queries (keep hostname only).
   - **Antigravity Skill Detection**: Reading `.../skills/<name>/SKILL.md` via `read_file` is automatically classified into the **`skills`** station (`skill:<name>`).
   - **Self-Filter**: Tool calls matching `agent-radar` / `open_agent_radar` / `app_get_state` / `app_save_prefs` are ignored by `classifyToolCall` to avoid visual feedback loops.

2. **MCP Server & Side-Pane MCP App (`src/server/` + `src/ui/` -> `dist/server.mjs` & `dist/app.html`)**:
   - Registered as **`aux_pane` only** (side-pane `+` -> **Agent Radar**, plus `/agent-radar` skill calling `open_agent_radar` on `agent-radar_server`).
   - App-only tools (`_meta.ui.visibility: ["app"]`): `app_get_state`, `app_save_prefs`, `app_reset_session` — invisible to the LLM, consuming **0 model tokens**.
   - **Plugin Data Path**: Antigravity uses `~/.gemini/antigravity/plugin_data/agent-radar` (and `~/.gemini/codenotch-bridge/plugin_data/agent-radar` in bridge surfaces). `RadarStateStore` guards against unexpanded `${PLUGIN_DATA}` strings and checks fallback `plugin_data` directories automatically.
   - **Exact Context Ring & User Guide (`?`)**: Incrementally tails `transcript.jsonl` by byte offset to extract `input_tokens + cache_read_tokens + output_tokens` and `model`. Center gauge displays `%` saturation + `Current Occupied Context / Reference Scale (200k or 1M)` (measuring the open conversation's context memory, distinct from the user's 5-hour account quota). Full bilingual (`EN`/`PT`) user guide is documented in `README.md`, `docs/index.html`, and the in-app `?` Quick Guide slide-over drawer.
   - **Prebuilt Bundles Committed**: `dist/server.mjs`, `dist/app.html` (single-file HTML for `default-src 'none'` CSP), and `hooks/observe.mjs` are committed in Git so `git clone` into `~/.gemini/config/plugins/agent-radar` works with zero build step.

3. **Cross-Platform & CI Notes**:
   - Antigravity runs hook commands via `sh -c` on Unix and `cmd /c` on Windows (cwd = plugin dir). Committed manifests use POSIX launchers (`hooks/observe.sh`, `sh bin/agent-radar-server`); the CLI installer rewrites `hooks.json` / `mcp_config.json` on `win32` to call `node hooks/observe.mjs` and `node ${PLUGIN_ROOT}/dist/server.mjs` directly. Windows behavior is covered by unit tests and the CI matrix but has not yet been verified on a real Windows Antigravity install.
   - Build-only libs live in `devDependencies`; `package.json` `files` limits the `npx` package to the runtime bundle. `.gitattributes` enforces LF.
   - Ready workflow template is at `.github/ci.workflow.yml` (kept outside `.github/workflows/` until `gh auth refresh -h github.com -s workflow` is authorized on the local `gh` OAuth token).

## 3. Next Scheduled Roadmap Milestones (see `ROADMAP.md`)
- **Stage 1 (`v0.3.0`) — DONE**: Session Replay mode (`2×`/`4×`/`8×` timeline playback + scrubber for `/goal` runs) + identified subagent role satellites (`research`, `browser`, `self`, `image-generator`, `workflow`, `swarm`) orbiting `Agents` & `Browser` across async `fullyIdle: false` turns.
- **Stage 2 (`v0.4.0`) — DONE**: `prefers-reduced-motion` + full keyboard navigation (`Tab`/`Enter`/`Space` with SVG focus rings and ARIA labels) + optional `app.updateModelContext()` session diagnostics pill (`+ Attach Summary`).
- **Stage 3 (`v0.5.0`) — DONE**: Windows-native manifests generated by the zero-dependency `npx github:rooneypinto/agent-radar install` CLI (`status`, `uninstall --purge`) + multi-OS CI matrix.
- **Stage 4 (`v1.0.0`) — DONE**: Public GitHub repository, GitHub Pages live at `https://rooneypinto.github.io/agent-radar/`, and official `v1.0.0` GitHub Release (ready for Antigravity Marketplace submission).
- **Stage 5 (`v1.1.0`) — PLANNED**: Multilingual UI expansion (`EN`, `PT`, `FR`, `DE`, `ES`, `LB`) with compact selector and `hostContext.locale` auto-detection.
