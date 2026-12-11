// src/hooks/observe.ts
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

// src/shared/classify.ts
var INTERNAL_TOOL_NAMES = /* @__PURE__ */ new Set([
  "open_agent_radar",
  "app_get_state",
  "app_save_prefs",
  "agent-radar_open_agent_radar",
  "agent-radar_agent-radar_open_agent_radar",
  "agent_radar_open_agent_radar"
]);
var WRAPPER_BINARIES = /* @__PURE__ */ new Set([
  "env",
  "sudo",
  "nohup",
  "time",
  "nice",
  "command",
  "builtin"
]);
function truncateLabel(value, maxLen = 36) {
  const cleaned = value.replace(/[\r\n\t]+/g, " ").trim();
  if (!cleaned) return "action";
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}\u2026` : cleaned;
}
function sanitizePath(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) {
    return "file";
  }
  const withoutQuery = rawPath.split(/[?#]/)[0] ?? "";
  const normalized = withoutQuery.replace(/\\/g, "/").replace(/\/+$/, "");
  const parts = normalized.split("/").filter((seg) => seg.length > 0 && seg !== "." && seg !== "~");
  if (parts.length === 0) return "root";
  const tail = parts.slice(-2).join("/");
  return truncateLabel(tail, 38);
}
function extractSkillNameFromPath(rawPath) {
  if (typeof rawPath !== "string") return null;
  const normalized = rawPath.replace(/\\/g, "/");
  const match = normalized.match(/(?:^|\/)skills\/([^/]+)\/SKILL\.md$/i);
  if (!match || !match[1]) return null;
  return sanitizeIdentifier(match[1]);
}
function sanitizeIdentifier(raw, fallback = "item") {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  const clean = raw.trim().replace(/[^a-zA-Z0-9._:@/-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return truncateLabel(clean || fallback, 32);
}
function sanitizeCommand(rawCommand) {
  if (typeof rawCommand !== "string" || !rawCommand.trim()) {
    return "shell";
  }
  const firstSegment = rawCommand.trim().split(/[|;&\r\n]/)[0] ?? "";
  const tokens = firstSegment.trim().split(/\s+/).filter((t) => t.length > 0);
  let idx = 0;
  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok)) {
      idx++;
      continue;
    }
    const base = tok.replace(/\\/g, "/").split("/").pop() ?? tok;
    if (WRAPPER_BINARIES.has(base) || tok.startsWith("-")) {
      idx++;
      continue;
    }
    break;
  }
  if (idx >= tokens.length) {
    return "shell";
  }
  const rawBin = tokens[idx];
  const binBase = (rawBin.replace(/\\/g, "/").split("/").pop() ?? rawBin).replace(/[^a-zA-Z0-9._+-]/g, "");
  if (!binBase) return "shell";
  const nextTok = tokens[idx + 1];
  if (nextTok && !nextTok.startsWith("-") && !nextTok.includes("/") && !nextTok.includes("\\") && !nextTok.includes("=") && !nextTok.includes(":") && !nextTok.includes(".") && /^[a-zA-Z][a-zA-Z0-9_-]{0,18}$/.test(nextTok)) {
    return `${binBase} ${nextTok}`;
  }
  return truncateLabel(binBase, 24);
}
function sanitizeDomain(rawUrlOrDomain) {
  if (typeof rawUrlOrDomain !== "string" || !rawUrlOrDomain.trim()) {
    return "network";
  }
  const trimmed = rawUrlOrDomain.trim();
  try {
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.hostname) {
      return truncateLabel(parsed.hostname.toLowerCase(), 34);
    }
  } catch {
  }
  const hostOnly = trimmed.split(/[/?#@:]/)[0] ?? "";
  const safe = hostOnly.replace(/[^a-zA-Z0-9.-]/g, "").toLowerCase();
  return truncateLabel(safe || "network", 34);
}
function sanitizeWorkspaceName(workspacePaths, cwd) {
  if (Array.isArray(workspacePaths) && workspacePaths.length > 0 && typeof workspacePaths[0] === "string") {
    const parts = workspacePaths[0].replace(/\\/g, "/").replace(/\/+$/, "").split("/").filter(Boolean);
    if (parts.length > 0) return truncateLabel(parts[parts.length - 1], 28);
  }
  if (typeof cwd === "string" && cwd.trim()) {
    const parts = cwd.replace(/\\/g, "/").replace(/\/+$/, "").split("/").filter(Boolean);
    if (parts.length > 0) return truncateLabel(parts[parts.length - 1], 28);
  }
  return "global";
}
function classifyToolCall(rawToolName, rawArgs) {
  const toolName = typeof rawToolName === "string" ? rawToolName.trim() : "";
  const lower = toolName.toLowerCase();
  const args = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  if (!lower) {
    return { station: "hooks", label: "tool" };
  }
  if (INTERNAL_TOOL_NAMES.has(lower) || lower.includes("agent-radar") || lower.includes("agent_radar")) {
    return { ignore: true, station: "memory", label: "agent-radar" };
  }
  if (lower === "call_mcp_tool" || lower === "list_resources" || lower === "read_resource") {
    const server = sanitizeIdentifier(args.ServerName, "mcp");
    if (server.includes("agent-radar") || server.includes("agent_radar")) {
      return { ignore: true, station: "memory", label: "agent-radar" };
    }
    const subTool = args.ToolName ? sanitizeIdentifier(args.ToolName, "") : lower.replace("_resources", "");
    return {
      station: "memory",
      label: truncateLabel(subTool ? `${server}:${subTool}` : server, 34)
    };
  }
  if (lower === "list_plugin_accounts") {
    return { station: "memory", label: "plugin accounts" };
  }
  if (lower === "read_file" || lower === "view_file") {
    const skillName = extractSkillNameFromPath(args.Path ?? args.AbsolutePath);
    if (skillName) {
      return {
        station: "skills",
        label: truncateLabel(`skill:${skillName}`, 34)
      };
    }
    return {
      station: "files",
      label: `read ${sanitizePath(args.Path ?? args.AbsolutePath)}`
    };
  }
  if (lower === "write_file" || lower === "write_to_file") {
    return {
      station: "files",
      label: `write ${sanitizePath(args.Path ?? args.TargetFile)}`
    };
  }
  if (lower === "edit_file" || lower === "replace_file_content" || lower === "multi_replace_file_content") {
    return {
      station: "files",
      label: `edit ${sanitizePath(args.Path ?? args.TargetFile)}`
    };
  }
  if (lower === "grep_search" || lower === "find_by_name" || lower === "list_dir" || lower === "view_file_outline" || lower === "view_code_item") {
    const target = args.SearchPath ?? args.SearchDirectory ?? args.DirectoryPath ?? args.File;
    const shortVerb = lower.replace("_search", "").replace("_by_name", "").replace("view_", "");
    return {
      station: "files",
      label: target ? `${shortVerb} ${sanitizePath(target)}` : shortVerb
    };
  }
  if (lower === "run_command") {
    return {
      station: "shell",
      label: sanitizeCommand(args.CommandLine)
    };
  }
  if (lower === "manage_task" || lower === "command_status" || lower === "send_command_input") {
    const action = typeof args.Action === "string" ? sanitizeIdentifier(args.Action, "task") : "task";
    return {
      station: "shell",
      label: `task:${action}`
    };
  }
  if (lower === "schedule") {
    const kind = args.CronExpression ? "cron" : "timer";
    return {
      station: "shell",
      label: `schedule:${kind}`
    };
  }
  if (lower === "search_web") {
    if (typeof args.domain === "string" && args.domain.trim()) {
      return {
        station: "network",
        label: `search ${sanitizeDomain(args.domain)}`
      };
    }
    return { station: "network", label: "web search" };
  }
  if (lower === "read_url_content") {
    return {
      station: "network",
      label: sanitizeDomain(args.Url ?? args.url)
    };
  }
  if (lower === "search_marketplace") {
    return {
      station: "network",
      label: "marketplace"
    };
  }
  if (lower.startsWith("browser_")) {
    const urlArg = args.Url ?? args.url;
    return {
      station: "browser",
      label: urlArg ? sanitizeDomain(urlArg) : sanitizeIdentifier(lower.replace(/^browser_/, ""), "browser")
    };
  }
  if (lower === "invoke_subagent") {
    const typeName = typeof args.TypeName === "string" ? args.TypeName.trim().toLowerCase() : "subagent";
    const role = typeof args.Role === "string" && args.Role.trim() ? sanitizeIdentifier(args.Role, typeName) : sanitizeIdentifier(typeName);
    const subagentType = typeName === "research" || typeName === "browser" || typeName === "self" || typeName === "image-generator" ? typeName : "custom";
    if (typeName === "browser") {
      return {
        station: "browser",
        label: `browser:${role}`,
        isSubagent: true,
        subagentType: "browser"
      };
    }
    return {
      station: "agents",
      label: role,
      isSubagent: true,
      subagentType
    };
  }
  if (lower === "define_subagent") {
    return {
      station: "agents",
      label: `define:${sanitizeIdentifier(args.Name, "agent")}`
    };
  }
  if (lower === "manage_subagents") {
    return {
      station: "agents",
      label: `subagents:${sanitizeIdentifier(args.Action, "list")}`
    };
  }
  if (lower === "send_message") {
    return {
      station: "agents",
      label: "agent message"
    };
  }
  if (lower === "run_workflow") {
    return {
      station: "agents",
      label: "workflow",
      isSubagent: true,
      subagentType: "workflow"
    };
  }
  if (lower === "swarm") {
    const action = sanitizeIdentifier(args.action, "swarm");
    const workerName = action === "add" && typeof args.name === "string" && args.name.trim() ? sanitizeIdentifier(args.name, "worker") : "";
    return {
      station: "agents",
      label: workerName ? `swarm:${workerName}` : `swarm:${action}`,
      isSubagent: action === "add",
      subagentType: action === "add" ? "swarm" : void 0
    };
  }
  if (lower === "ask_question") {
    return { station: "you", label: "ask question" };
  }
  if (lower === "ask_custom_permission") {
    return { station: "you", label: "permission request" };
  }
  if (lower === "update_focus") {
    return { station: "hooks", label: "focus update" };
  }
  if (lower === "update_steps") {
    return { station: "hooks", label: "steps checklist" };
  }
  if (lower === "generate_image") {
    return { station: "model", label: "image generation" };
  }
  if (lower.startsWith("mcp_") || lower.includes("_")) {
    return {
      station: "memory",
      label: sanitizeIdentifier(lower, "mcp-tool")
    };
  }
  return {
    station: "hooks",
    label: sanitizeIdentifier(lower, "tool")
  };
}

// src/hooks/observe.ts
var MAX_FILE_BYTES = 256 * 1024;
var KEEP_LINES_ON_ROTATE = 600;
function resolveDataDir() {
  const fromEnv = process.env.PLUGIN_DATA?.trim();
  if (fromEnv && !fromEnv.includes("${")) return fromEnv;
  return path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "agent-radar");
}
function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}
function appendEvents(dataDir, conversationId, events) {
  if (events.length === 0) return;
  const safeConvId = conversationId.replace(/[^a-zA-Z0-9_-]/g, "") || "default";
  const eventsDir = path.join(dataDir, "events");
  fs.mkdirSync(eventsDir, { recursive: true });
  const filePath = path.join(eventsDir, `${safeConvId}.jsonl`);
  const payload = events.map((ev) => JSON.stringify(ev)).join("\n") + "\n";
  fs.appendFileSync(filePath, payload, "utf8");
  try {
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_FILE_BYTES) {
      const content = fs.readFileSync(filePath, "utf8");
      const lines = content.trim().split("\n");
      const trimmed = lines.slice(-KEEP_LINES_ON_ROTATE).join("\n") + "\n";
      fs.writeFileSync(filePath, trimmed, "utf8");
    }
  } catch {
  }
  try {
    const last = events[events.length - 1];
    const metaPath = path.join(dataDir, "latest_session.json");
    fs.writeFileSync(
      metaPath,
      JSON.stringify({
        conversationId: safeConvId,
        ts: last.ts,
        workspaceName: last.workspaceName ?? "global",
        modelName: last.modelName ?? "auto",
        transcriptPath: last.transcriptPath ?? ""
      }),
      "utf8"
    );
  } catch {
  }
}
function writeHookResponse(hookEventName) {
  if (hookEventName === "PreToolUse") {
    process.stdout.write('{"decision":"allow"}\n');
    return;
  }
  if (hookEventName === "Stop") {
    process.stdout.write('{"decision":"stop"}\n');
    return;
  }
  process.stdout.write("{}\n");
}
function detectEventNameFallback(raw) {
  const match = raw.match(/"hookEventName"\s*:\s*"([^"]+)"/);
  return match?.[1] ?? "";
}
function main() {
  const raw = readStdin();
  if (!raw.trim()) {
    process.stdout.write("{}\n");
    return;
  }
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    writeHookResponse(detectEventNameFallback(raw));
    return;
  }
  const hookEventName = typeof input.hookEventName === "string" ? input.hookEventName : "";
  try {
    const now = Date.now();
    const conversationId = typeof input.conversationId === "string" && input.conversationId.trim() ? input.conversationId.trim() : "default";
    const modelName = typeof input.modelName === "string" && input.modelName.trim() ? sanitizeIdentifier(input.modelName, "auto") : "auto";
    const transcriptPath = typeof input.transcriptPath === "string" ? input.transcriptPath : void 0;
    const workspaceName = sanitizeWorkspaceName(input.workspacePaths, input.cwd);
    const events = [];
    if (hookEventName === "SessionStart") {
      events.push({
        ts: now,
        conversationId,
        hookEvent: hookEventName,
        station: "hooks",
        phase: "instant",
        label: "session start",
        modelName,
        transcriptPath,
        workspaceName
      });
    } else if (hookEventName === "PreInvocation") {
      const invocationNum = typeof input.invocationNum === "number" ? input.invocationNum : 0;
      if (invocationNum === 0) {
        events.push({
          ts: now,
          conversationId,
          hookEvent: hookEventName,
          station: "you",
          phase: "instant",
          label: "user prompt",
          invocationNum,
          modelName,
          transcriptPath,
          workspaceName
        });
      }
      events.push({
        ts: now + 1,
        conversationId,
        hookEvent: hookEventName,
        station: "model",
        phase: "start",
        label: modelName === "auto" ? "thinking" : modelName,
        callId: `model_${invocationNum}`,
        invocationNum,
        modelName,
        transcriptPath,
        workspaceName
      });
    } else if (hookEventName === "PostInvocation") {
      const invocationNum = typeof input.invocationNum === "number" ? input.invocationNum : 0;
      events.push({
        ts: now,
        conversationId,
        hookEvent: hookEventName,
        station: "model",
        phase: "end",
        label: modelName === "auto" ? "step done" : modelName,
        callId: `model_${invocationNum}`,
        invocationNum,
        modelName,
        transcriptPath,
        workspaceName
      });
    } else if (hookEventName === "PreToolUse" || hookEventName === "PostToolUse") {
      const toolCall = input.toolCall && typeof input.toolCall === "object" ? input.toolCall : {};
      const toolArgs = toolCall.args && typeof toolCall.args === "object" ? toolCall.args : null;
      const classified = classifyToolCall(toolCall.name, toolArgs);
      if (!classified.ignore) {
        const stepIdx = typeof input.stepIdx === "number" ? input.stepIdx : void 0;
        const callId = typeof toolCall.id === "string" && toolCall.id ? toolCall.id : `tool_${stepIdx ?? now}_${classified.station}`;
        const hasError = hookEventName === "PostToolUse" && typeof input.error === "string" && input.error.trim().length > 0;
        const safeToolName = typeof toolCall.name === "string" && toolCall.name.trim() ? sanitizeIdentifier(toolCall.name, "tool") : "tool";
        events.push({
          ts: now,
          conversationId,
          hookEvent: hookEventName,
          toolName: safeToolName,
          station: classified.station,
          phase: hookEventName === "PreToolUse" ? "start" : "end",
          label: classified.label,
          callId,
          stepIdx,
          modelName,
          isError: hasError || void 0,
          isSubagent: classified.isSubagent,
          subagentType: classified.subagentType,
          transcriptPath,
          workspaceName
        });
      }
    } else if (hookEventName === "Stop") {
      const reason = typeof input.terminationReason === "string" && input.terminationReason ? sanitizeIdentifier(input.terminationReason, "NO_TOOL_CALL") : "NO_TOOL_CALL";
      const hasError = reason === "ERROR" || reason === "MAX_TOKEN_BUDGET_EXCEEDED" || typeof input.error === "string" && input.error.trim().length > 0;
      const fullyIdle = typeof input.fullyIdle === "boolean" ? input.fullyIdle : true;
      events.push({
        ts: now,
        conversationId,
        hookEvent: hookEventName,
        station: "hooks",
        phase: "instant",
        label: reason === "NO_TOOL_CALL" ? "turn complete" : `stop:${reason.toLowerCase()}`,
        modelName,
        isError: hasError || void 0,
        fullyIdle,
        terminationReason: reason,
        transcriptPath,
        workspaceName
      });
    }
    if (events.length > 0) {
      appendEvents(resolveDataDir(), conversationId, events);
    }
  } catch {
  }
  writeHookResponse(hookEventName);
}
main();
