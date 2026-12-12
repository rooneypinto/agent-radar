# Changelog

All notable changes to **Agent Radar** (`agent-radar`) are documented in this file.

## [1.0.0] - 2026-12-12

### Added
- **First Public Open-Source Release**: Published `rooneypinto/agent-radar` publicly under the MIT License with GitHub Pages live at `https://rooneypinto.github.io/agent-radar/` and one-command cross-platform installation via `npx github:rooneypinto/agent-radar install`.
- **Complete Feature Set**: 360° azimuthal radar scope across 10 Antigravity stations, exact `transcript.jsonl` context window ring (`200k` / `1M`) with `/compact` advisory banner, real per-call latency & Station Performance Inspector, Slide-Over Telemetry Event Detail Drawer, Session Replay (`2×` / `4×` / `8×`), color-coded orbiting subagent satellites (`Agents` & `Browser`), `prefers-reduced-motion` + full keyboard navigation, optional `+ Attach Summary` chat diagnostics (`app.updateModelContext`), in-app bilingual (`EN` / `PT`) `?` quick guide, and strict audited *Name-Only* privacy.

## [0.5.0] - 2026-12-12

### Added
- **One-Command `npx` Installer CLI (`bin/agent-radar.mjs`)**: Zero-dependency cross-platform installer exposed through `package.json` `bin`. Install or update with `npx github:rooneypinto/agent-radar install`, inspect with `status`, and remove with `uninstall` (`--purge` also deletes local telemetry). Supports `--dir` and `--platform` overrides and refuses to delete directories whose `plugin.json` does not belong to `agent-radar`.
- **Windows Support**: Because Antigravity runs hooks through `cmd /c` on Windows (no `sh`), the installer writes Windows-native `hooks.json` and `mcp_config.json` that launch the prebuilt Node bundles (`hooks/observe.mjs`, `dist/server.mjs`) directly. macOS and Linux keep the committed POSIX launchers unchanged.
- **Multi-OS CI Matrix**: CI template now runs on `ubuntu-latest`, `macos-latest`, and `windows-latest`, including an end-to-end CLI install/status/uninstall smoke test.
- **Installer Test Suite (`tests/cli-installer.test.mjs`)**: Verifies POSIX and Windows bundle generation, manifest rewriting, executable bits, CLI commands, and the uninstall safety guard.

### Changed
- Build-only libraries moved to `devDependencies` (runtime bundles are prebuilt), so `npx` installs fetch zero runtime dependencies.
- Added `.gitattributes` (`eol=lf`) so launchers and bundles stay byte-identical on Windows checkouts.
- `scripts/install-local.mjs` now reuses the shared CLI install logic.

## [0.4.0] - 2026-12-12

### Added
- **Universal Accessibility (`prefers-reduced-motion` & Full Keyboard Navigation)**: Automatically detects OS `prefers-reduced-motion: reduce` (with live `MediaQueryList` updates and manual user override on the `Sweep` button), pausing continuous sweep rotation, trail motion, and orbit spin while preserving live metrics and static indicators. All 10 SVG stations, the central hub, orbiting satellite pills, filter chips, and activity rows are keyboard-focusable (`Tab`) with visible focus rings, `aria-label` / `aria-pressed` state, and `Enter` / `Space` activation.
- **Optional One-Click Chat Diagnostics Pill (`app.updateModelContext`)**: Displays `+ Attach Summary` when the MCP App host advertises `updateModelContext` capability, attaching a compact, strictly sanitized *Name-Only* session diagnostics summary (context saturation, token breakdown, visited station latencies, and subagent satellites) to the user's next prompt.

## [0.3.0] - 2026-12-11

### Added
- **Session Replay Mode (`Replay 4×` / `2×` / `8×`)**: Chronologically replays up to 160 recorded signal pulses of the selected session with compressed idle intervals, an interactive timeline scrubber, *Pause / Resume / Restart* controls, and one-click return to `Live` (`Esc`). Live telemetry continues buffering silently during playback.
- **Identified Subagent Satellites (`Agents` & `Browser`)**: Orbiting subagents are now color-coded by role/kind (`research`, `browser`, `self`, `image-generator`, `workflow`, `swarm`, `custom`), persist smoothly across frames with native hover tooltips and live elapsed runtime (`s`), stay in orbit across asynchronous `Stop (fullyIdle: false)` waits, and render an active satellite pill strip plus a per-station roster inside the `Agents` and `Browser` Station Inspectors.

## [0.2.1] - 2026-12-11

### Added
- **Slide-Over Telemetry Event Detail Drawer**: Clicking any row in the activity feed (both in the Antigravity side-pane plugin and on the showcase website) slides out a detailed inspector showing native tool/hook name, azimuth sector, millisecond timestamp, latency, parallel execution breakdown (`×N` individual calls), and privacy boundary details (`Esc` to close).
- **Persistent Workspace Memory (`AGENTS.md`)**: Documented architecture, critical hook/MCP invariants, build/deploy workflow, and roadmap for cross-session continuity.
- **Refined Authorship Attribution**: Updated credits in `README.md` and `docs/index.html` to credit Google Antigravity agents supervised by Rooney Pinto alongside conceptual inspiration from `alexeyw/lot-map`.

## [0.2.0] - 2026-12-11

### Added
- **Real Tool & Model Latency Telemetry**: Correlates `PreToolUse`/`PostToolUse` and `PreInvocation`/`PostInvocation` timestamps to display exact execution durations (`ms` / `s`) on activity feed rows, highlighting slow bottlenecks (`>= 2.5s`).
- **Interactive Station Performance Inspector**: Clicking any of the 10 stations opens a live breakdown of total calls, average execution time, cumulative time, and error count (dismissible via `✕` or `Esc`).
- **Actionable `/compact` Saturation Banner**: Displays an automatic context window advisory (including cache-hit ratio) when token saturation reaches `75%` (amber warning) or `90%` (critical red alert).
- **Interactive Showcase Website (`docs/index.html`)**: Zero-dependency bilingual (`EN` / `PT`) landing page ready for GitHub Pages with a live 60fps interactive radar simulator and human + AI authorship credit.
- **Animated GitHub SVG Preview (`assets/preview.svg`)**: Pure SMIL/SVG animated preview embedded in `README.md`.
- **Repository Governance & CI**: Added `.github/workflows/ci.yml`, `SECURITY.md` privacy audit specification, and `ROADMAP.md` implementation schedule.

## [0.1.0] - 2026-12-11

### Added
- Initial release of **Agent Radar** for Google Antigravity (`aux_pane` MCP App + passive `hooks.json` observer + `/agent-radar` skill).
- **Signature 360° Azimuthal Radar Animation Suite**: Rotating conical sweep wedge, phosphor blip afterglow on visited stations, dual target-lock sonar ripples, directional route trail flow, orbiting subagent satellites, and click-to-ping central hub.
- **Exact Context Window Saturation Ring**: Incremental byte-offset tailing of Antigravity's `transcript.jsonl` (`input_tokens + cache_read_tokens + output_tokens`) with `200k` / `1M` budget toggle.
- **Bilingual (`EN` / `PT`) & Host Theme Sync**: Live adaptation to Antigravity Light and Dark themes.
