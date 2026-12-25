# Roadmap & Implementation Schedule (`ROADMAP.md`)

This document tracks the engineering milestones for **Agent Radar** (`agent-radar`), from core visualization capabilities through cross-platform packaging and **Antigravity Marketplace** submission.

---

## Completed Foundation — `v0.1.0` – `v0.2.1`
- [x] 360° azimuthal radar scope with rotating conical sweep wedge, phosphor afterglow echoes, and dual target-lock sonar ripples.
- [x] Incremental byte-offset `transcript.jsonl` token reader (`input + cached + output`) and actionable `/compact` saturation banner.
- [x] Real per-call tool/model execution latency (`ms` / `s`), 4-metric **Station Performance Inspector**, and **Slide-Over Telemetry Event Detail Drawer** (`Esc`).
- [x] Zero-dependency bilingual (`EN` / `PT`) interactive showcase website (`docs/index.html`) ready for GitHub Pages and animated SMIL SVG preview (`assets/preview.svg`).
- [x] GitHub Actions CI, Release & Pages workflows (`.github/workflows/`), `SECURITY.md` privacy audit specification, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, and `CHANGELOG.md`.

---

## Scheduled Release Milestones

### Stage 1 — `v0.3.0`: Session Replay (`4×`) & Identified Subagent Satellites (Completed)
**Goal:** Streamline post-run inspection of long autonomous `/goal` and `/teamwork` sessions.
- [x] **Session Replay Mode (`Live` / `Replay 4×`)**:
  - Chronologically replay recorded pulses of the selected conversation at `2×` / `4×` / `8×` speed with compressed idle gaps, an interactive timeline scrubber, *Pause / Resume / Restart* controls, and instant return to `Live` (`Esc`).
- [x] **Identified Subagent Satellites on `Agents` and `Browser`**:
  - Visually distinguish active and recent background subagents by role/kind (`research`, `browser`, `self`, `image-generator`, `workflow`, and `swarm` workers) via color-coded orbiting satellites, live elapsed runtime (`s`), native hover tooltips, an active satellite pill strip, and a per-station roster inside the Station Inspector.

### Stage 2 — `v0.4.0`: Universal Accessibility & One-Click Chat Diagnostics (Completed)
**Goal:** Universal usability polish and optional bidirectional chat context integration.
- [x] **`prefers-reduced-motion` Support & Full Keyboard Navigation**:
  - Automatically pause continuous sweep rotation and orbit motion when the OS requests reduced motion (preserving live counters, static indicators, and manual user override), plus full `Tab` / `Enter` / `Space` keyboard navigation with SVG focus rings and ARIA labels across all 10 stations, the central hub, satellite pills, and feed rows.
- [x] **Optional Session Diagnostics Pill (`app.updateModelContext`)**:
  - Render an optional **`+ Attach Summary`** button (displayed only when the MCP App host advertises `updateModelContext` capability) to attach a compact, strictly sanitized *Name-Only* session metrics summary to the user's next prompt in one click.

### Stage 3 — `v0.5.0`: Cross-Platform Portability (macOS, Linux & Windows) & `npx` CLI (Completed)
**Goal:** Frictionless installation across every operating system ahead of public launch.
- [x] **Cross-Platform Execution (Windows + Unix)**:
  - The installer writes Windows-native manifests (hooks via `cmd /c` and the MCP server both launch the prebuilt Node bundles directly) while macOS/Linux keep the committed POSIX `sh` launchers; CI template expanded to an `os: [ubuntu-latest, macos-latest, windows-latest]` matrix.
- [x] **One-Command Installer / Updater (`npx`)**:
  - `npx github:rooneypinto/agent-radar install` installs or updates the plugin, `status` reports the installed version, and `uninstall` (with optional `--purge`) removes it safely.

### Stage 4 — `v1.0.0`: Public Launch, GitHub Pages & Antigravity Marketplace (Completed)
**Goal:** Open-source release for the Antigravity community.
- [x] **Repository Launch Checklist**:
  - Switched `rooneypinto/agent-radar` visibility from *Private* to *Public*.
  - Enabled **GitHub Pages** pointing to branch `main` / folder `/docs` (`https://rooneypinto.github.io/agent-radar/`).
  - Cut the official `v1.0.0` tag and *GitHub Release*.
- [ ] **Antigravity Marketplace Submission**:
  - Submit the public `v1.0.0` release to the Antigravity community plugin catalog.

### Stage 5 — `v1.1.0`: Multilingual UI Expansion (`FR`, `DE`, `ES`, `LB`) (Planned)
**Goal:** Expand native UI localization across European and global Antigravity communities.
1. **Compact Language Selector (`EN`, `PT`, `FR`, `DE`, `ES`, `LB`)**:
   - Replace the two-state `EN`/`PT` toggle with a compact language selector supporting English, Portuguese, French, German, Spanish, and Luxembourgish across the side-pane UI, `?` quick guide, and `docs/index.html`, with automatic locale detection from `hostContext.locale`.
