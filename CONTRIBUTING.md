# Contributing to Agent Radar

Thank you for your interest in contributing to **Agent Radar** (`agent-radar`)! Contributions of all kinds—bug fixes, new station heuristics, accessibility improvements, translations, documentation, and tests—are very welcome.

By participating in this project, you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md).

---

## Core Design Invariants

Before submitting code, please ensure your changes preserve Agent Radar's core guarantees (see [`SECURITY.md`](./SECURITY.md)):

1. **100% Local & Zero Network Egress:** Neither `hooks/observe.mjs`, `dist/server.mjs`, nor `dist/app.html` may perform any network or DNS requests.
2. **Strict Passive Hook Boundary:** Lifecycle hooks must never modify tool arguments (`overwrite`), alter tool outputs (`overwriteResult`), inject prompts (`injectSteps`), or block execution (unexpected errors must fail open silently).
3. **Name-Only Telemetry Privacy:** Never persist user prompt text, raw full file paths, shell arguments/environment variables, or URL paths/query strings. All redaction invariants are enforced by automated tests.
4. **Zero Extra LLM Tokens:** Live UI polling and preferences tools must remain app-only (`_meta.ui.visibility: ["app"]`).
5. **Cross-Platform Support:** Changes to installers, hooks, or launchers must work on macOS, Linux, and Windows (Node.js 20+).

---

## Development Setup

### Prerequisites
- **Node.js** `>= 20`
- **Google Antigravity** (for live side-pane testing)

### Local Workflow

```bash
# 1. Clone your fork
git clone https://github.com/<your-username>/agent-radar.git
cd agent-radar

# 2. Install dev/build dependencies
npm install

# 3. Run typecheck, build, and automated tests
npx tsc --noEmit
npm run build
npm test

# 4. Install locally into Antigravity for manual testing
npm run install:plugin
```

### Why `dist/` and `hooks/observe.mjs` Are Committed
Prebuilt zero-dependency bundles (`dist/server.mjs`, `dist/app.html`, and `hooks/observe.mjs`) are checked into the repository so users can install directly via `npx github:rooneypinto/agent-radar install` or `git clone` without a build step or runtime `node_modules`.

**Important:** Whenever you edit files under `src/`, run `npm run build` and commit the regenerated bundles. CI automatically verifies that `dist/` and `hooks/observe.mjs` match `src/`.

---

## Pull Request Checklist

- [ ] Branch created from `main` with a clear name (e.g., `fix/windows-hook-path`, `feat/fr-locale`).
- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] `npm run build` has been run and updated bundles (`dist/`, `hooks/observe.mjs`) are included if `src/` changed.
- [ ] `npm test` passes (and new unit tests cover new behavior or privacy rules).
- [ ] `CHANGELOG.md` and `README.md` / `README.pt.md` updated if user-facing behavior changed.
- [ ] No sensitive data, personal paths, or network calls introduced.

---

## Reporting Bugs & Requesting Features

- **Bugs & Features:** Please use our [GitHub Issue templates](https://github.com/rooneypinto/agent-radar/issues/new/choose).
- **Security & Privacy Issues:** Do **not** open a public issue. Report privately via [GitHub Security Advisories](https://github.com/rooneypinto/agent-radar/security/advisories), as described in [`SECURITY.md`](./SECURITY.md).
