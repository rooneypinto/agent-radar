---
name: agent-radar
description: Opens and manages Agent Radar, the live local-only radial session activity map and context window saturation meter in the Antigravity side pane. Use when the user invokes /agent-radar or asks to open, view, or check the Agent Radar / Lot Map visual session monitor.
---

# Agent Radar

**Agent Radar** renders a live, 100% local hub-and-spoke activity visualizer in the Antigravity side pane (`aux_pane`). It passively observes lifecycle hooks and exact token counts from `transcript.jsonl` across 10 stations (*You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks*) without making network requests or storing raw prompts/secrets.

## How to Open Agent Radar

1. **Via MCP Tool (Preferred when requested in chat):**
   - Call `open_agent_radar` on the `agent-radar_server` MCP server (read its tool schema first if lazy-loaded).
   - Pass `{}` to automatically track the latest active session, or pass `{"conversationId": "<current-conversation-id>"}` if you want to pin a specific conversation.
2. **Directly from the UI (Zero tokens):**
   - Users can also open **Agent Radar** anytime by clicking **`+`** in the Antigravity Auxiliary (Side) Pane header and choosing **Agent Radar**.
