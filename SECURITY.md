# Security & Privacy Architecture (`SECURITY.md`)

**Agent Radar** (`agent-radar`) is designed from the ground up as a **100% local, zero-network, passive observer** for Google Antigravity. Because the plugin registers lifecycle hooks in `hooks.json`, this document provides a transparent, auditable specification of what the plugin reads, writes, and guarantees.

---

## 1. Core Security Guarantees

1. **Zero Network Egress**
   - Neither the hook observer (`hooks/observe.mjs`), the stdio MCP server (`dist/server.mjs`), nor the UI bundle (`dist/app.html`) makes any HTTP, HTTPS, WebSocket, or DNS requests.
   - The MCP App runs inside Antigravity's isolated iframe origin under its strict default Content Security Policy (`default-src 'none'`), with no external `connectDomains` or `resourceDomains` requested.

2. **Strict Passive Hook Boundary (Zero Interference)**
   - `hooks/observe.mjs` never modifies tool arguments (`overwrite` is never set).
   - `hooks/observe.mjs` never alters or redacts tool outputs (`overwriteResult` is never set).
   - `hooks/observe.mjs` never injects hidden prompts or system messages (`injectSteps` is never set).
   - `PreToolUse` returns `{"decision":"allow"}` to pass hook observation without blocking, while Antigravity's built-in sandbox, non-workspace file policies, and organization hooks remain fully enforced. Any unexpected runtime error fails open silently.

3. **Zero LLM Token Consumption**
   - Live UI polling (`app_get_state`), preference saving (`app_save_prefs`), and session resets (`app_reset_session`) are registered with `_meta.ui.visibility: ["app"]`, making them invisible to the LLM context window.

---

## 2. Name-Only Telemetry Schema (What Is Stored on Disk)

Events are stored locally on your machine inside Antigravity's per-plugin data directory (`~/.gemini/antigravity/plugin_data/agent-radar/events/<conversationId>.jsonl`) and capped by an automatic **256 KB ring buffer** per session.

| Data Source | Raw Input Seen Ephemerally by Hook | Sanitized Value Persisted to Local JSONL |
| :--- | :--- | :--- |
| **User Prompts** | `lastUserInput` | **Never persisted** (dropped completely; recorded only as `"user prompt"`). |
| **File Paths** | `/Users/alice/secret-corp/api/auth/login.ts` | Truncated to last 2 segments only: `read auth/login.ts`. |
| **Skill Reads** | `.../skills/mcp-app-development/SKILL.md` | Skill identifier only: `skill:mcp-app-development`. |
| **Shell Commands** | `API_KEY=sk-123 curl -H "Auth: ..." https://...` | Leading env assignments, flags, paths, and args stripped: `curl` or `git status`. |
| **URLs / Web** | `https://user:pass@api.example.com:8443/v1?key=secret` | Public hostname only: `api.example.com` (search queries are never logged). |
| **Context Tokens** | Local `transcript.jsonl` | Numeric counters only (`input_tokens`, `cache_read_tokens`, `output_tokens`, `model`). |

Automated unit tests in [`tests/classify-and-hooks.test.mjs`](./tests/classify-and-hooks.test.mjs) enforce these redaction invariants on every CI run.

---

## 3. Reporting a Vulnerability

If you discover a privacy leak, sanitization bypass, or security issue, please open a private report via **GitHub Security Advisories** on [`rooneypinto/agent-radar`](https://github.com/rooneypinto/agent-radar/security/advisories) rather than filing a public issue with exploit details.
