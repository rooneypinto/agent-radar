import type { StationId, SubagentKind } from './stations.js';

export interface ClassificationResult {
  ignore?: boolean;
  station: StationId;
  label: string;
  isSubagent?: boolean;
  subagentType?: SubagentKind;
}

const INTERNAL_TOOL_NAMES = new Set([
  'open_agent_radar',
  'app_get_state',
  'app_save_prefs',
  'agent-radar_open_agent_radar',
  'agent-radar_agent-radar_open_agent_radar',
  'agent_radar_open_agent_radar',
]);

const WRAPPER_BINARIES = new Set([
  'env',
  'sudo',
  'nohup',
  'time',
  'nice',
  'command',
  'builtin',
]);

function truncateLabel(value: string, maxLen = 36): string {
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned) return 'action';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}…` : cleaned;
}

/**
 * Strips full directory structures and usernames, keeping at most the last 2 path segments.
 */
export function sanitizePath(rawPath: unknown): string {
  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    return 'file';
  }
  const withoutQuery = rawPath.split(/[?#]/)[0] ?? '';
  const normalized = withoutQuery.replace(/\\/g, '/').replace(/\/+$/, '');
  const parts = normalized.split('/').filter((seg) => seg.length > 0 && seg !== '.' && seg !== '~');
  if (parts.length === 0) return 'root';
  const tail = parts.slice(-2).join('/');
  return truncateLabel(tail, 38);
}

/**
 * Checks whether a file path points to an Antigravity skill definition (`.../skills/<name>/SKILL.md`).
 */
export function extractSkillNameFromPath(rawPath: unknown): string | null {
  if (typeof rawPath !== 'string') return null;
  const normalized = rawPath.replace(/\\/g, '/');
  const match = normalized.match(/(?:^|\/)skills\/([^/]+)\/SKILL\.md$/i);
  if (!match || !match[1]) return null;
  return sanitizeIdentifier(match[1]);
}

/**
 * Keeps only clean identifier characters, stripping anything resembling tokens or query data.
 */
export function sanitizeIdentifier(raw: unknown, fallback = 'item'): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const clean = raw
    .trim()
    .replace(/[^a-zA-Z0-9._:@/-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return truncateLabel(clean || fallback, 32);
}

/**
 * Extracts only binary name + safe subcommand from a shell command line.
 * Drops environment variable assignments (`KEY=secret`), flags, file paths, URLs, and arguments.
 */
export function sanitizeCommand(rawCommand: unknown): string {
  if (typeof rawCommand !== 'string' || !rawCommand.trim()) {
    return 'shell';
  }
  // Take only the first command before pipes/chains so no payload leaks
  const firstSegment = rawCommand.trim().split(/[|;&\r\n]/)[0] ?? '';
  const tokens = firstSegment
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);

  let idx = 0;
  // Skip leading ENV=val assignments and wrapper commands
  while (idx < tokens.length) {
    const tok = tokens[idx]!;
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok)) {
      idx++;
      continue;
    }
    const base = tok.replace(/\\/g, '/').split('/').pop() ?? tok;
    if (WRAPPER_BINARIES.has(base) || tok.startsWith('-')) {
      idx++;
      continue;
    }
    break;
  }

  if (idx >= tokens.length) {
    return 'shell';
  }

  const rawBin = tokens[idx]!;
  const binBase = (rawBin.replace(/\\/g, '/').split('/').pop() ?? rawBin).replace(/[^a-zA-Z0-9._+-]/g, '');
  if (!binBase) return 'shell';

  // Optionally keep a clean subcommand keyword (e.g., `git status`, `npm test`, `agy plugin`)
  const nextTok = tokens[idx + 1];
  if (
    nextTok &&
    !nextTok.startsWith('-') &&
    !nextTok.includes('/') &&
    !nextTok.includes('\\') &&
    !nextTok.includes('=') &&
    !nextTok.includes(':') &&
    !nextTok.includes('.') &&
    /^[a-zA-Z][a-zA-Z0-9_-]{0,18}$/.test(nextTok)
  ) {
    return `${binBase} ${nextTok}`;
  }

  return truncateLabel(binBase, 24);
}

/**
 * Extracts only the public hostname from a URL or domain string, stripping credentials, ports, paths, and queries.
 */
export function sanitizeDomain(rawUrlOrDomain: unknown): string {
  if (typeof rawUrlOrDomain !== 'string' || !rawUrlOrDomain.trim()) {
    return 'network';
  }
  const trimmed = rawUrlOrDomain.trim();
  try {
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.hostname) {
      return truncateLabel(parsed.hostname.toLowerCase(), 34);
    }
  } catch {
    // Fall back to safe character stripping without exposing path/query
  }
  const hostOnly = trimmed.split(/[/?#@:]/)[0] ?? '';
  const safe = hostOnly.replace(/[^a-zA-Z0-9.-]/g, '').toLowerCase();
  return truncateLabel(safe || 'network', 34);
}

/**
 * Sanitizes workspace path into just its folder basename.
 */
export function sanitizeWorkspaceName(workspacePaths: unknown, cwd?: unknown): string {
  if (Array.isArray(workspacePaths) && workspacePaths.length > 0 && typeof workspacePaths[0] === 'string') {
    const parts = workspacePaths[0].replace(/\\/g, '/').replace(/\/+$/, '').split('/').filter(Boolean);
    if (parts.length > 0) return truncateLabel(parts[parts.length - 1]!, 28);
  }
  if (typeof cwd === 'string' && cwd.trim()) {
    const parts = cwd.replace(/\\/g, '/').replace(/\/+$/, '').split('/').filter(Boolean);
    if (parts.length > 0) return truncateLabel(parts[parts.length - 1]!, 28);
  }
  return 'global';
}

/**
 * Classifies an Antigravity tool call into one of the 10 stations with a strict name-only label.
 */
export function classifyToolCall(
  rawToolName: unknown,
  rawArgs?: Record<string, unknown> | null,
): ClassificationResult {
  const toolName = typeof rawToolName === 'string' ? rawToolName.trim() : '';
  const lower = toolName.toLowerCase();
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};

  if (!lower) {
    return { station: 'hooks', label: 'tool' };
  }

  // Ignore Agent Radar's own UI & polling tools to avoid visual feedback loops
  if (
    INTERNAL_TOOL_NAMES.has(lower) ||
    lower.includes('agent-radar') ||
    lower.includes('agent_radar')
  ) {
    return { ignore: true, station: 'memory', label: 'agent-radar' };
  }

  // 1. Check MCP explicit calls first (ignore if targeting agent-radar)
  if (lower === 'call_mcp_tool' || lower === 'list_resources' || lower === 'read_resource') {
    const server = sanitizeIdentifier(args.ServerName, 'mcp');
    if (server.includes('agent-radar') || server.includes('agent_radar')) {
      return { ignore: true, station: 'memory', label: 'agent-radar' };
    }
    const subTool = args.ToolName ? sanitizeIdentifier(args.ToolName, '') : lower.replace('_resources', '');
    return {
      station: 'memory',
      label: truncateLabel(subTool ? `${server}:${subTool}` : server, 34),
    };
  }

  if (lower === 'list_plugin_accounts') {
    return { station: 'memory', label: 'plugin accounts' };
  }

  // 2. File reading that actually activates a SKILL.md -> route to Skills station!
  if (lower === 'read_file' || lower === 'view_file') {
    const skillName = extractSkillNameFromPath(args.Path ?? args.AbsolutePath);
    if (skillName) {
      return {
        station: 'skills',
        label: truncateLabel(`skill:${skillName}`, 34),
      };
    }
    return {
      station: 'files',
      label: `read ${sanitizePath(args.Path ?? args.AbsolutePath)}`,
    };
  }

  // 3. Other File operations
  if (lower === 'write_file' || lower === 'write_to_file') {
    return {
      station: 'files',
      label: `write ${sanitizePath(args.Path ?? args.TargetFile)}`,
    };
  }

  if (
    lower === 'edit_file' ||
    lower === 'replace_file_content' ||
    lower === 'multi_replace_file_content'
  ) {
    return {
      station: 'files',
      label: `edit ${sanitizePath(args.Path ?? args.TargetFile)}`,
    };
  }

  if (
    lower === 'grep_search' ||
    lower === 'find_by_name' ||
    lower === 'list_dir' ||
    lower === 'view_file_outline' ||
    lower === 'view_code_item'
  ) {
    const target = args.SearchPath ?? args.SearchDirectory ?? args.DirectoryPath ?? args.File;
    const shortVerb = lower.replace('_search', '').replace('_by_name', '').replace('view_', '');
    return {
      station: 'files',
      label: target ? `${shortVerb} ${sanitizePath(target)}` : shortVerb,
    };
  }

  // 4. Shell & background task operations
  if (lower === 'run_command') {
    return {
      station: 'shell',
      label: sanitizeCommand(args.CommandLine),
    };
  }

  if (lower === 'manage_task' || lower === 'command_status' || lower === 'send_command_input') {
    const action = typeof args.Action === 'string' ? sanitizeIdentifier(args.Action, 'task') : 'task';
    return {
      station: 'shell',
      label: `task:${action}`,
    };
  }

  if (lower === 'schedule') {
    const kind = args.CronExpression ? 'cron' : 'timer';
    return {
      station: 'shell',
      label: `schedule:${kind}`,
    };
  }

  // 5. Network & Marketplace searches
  if (lower === 'search_web') {
    if (typeof args.domain === 'string' && args.domain.trim()) {
      return {
        station: 'network',
        label: `search ${sanitizeDomain(args.domain)}`,
      };
    }
    return { station: 'network', label: 'web search' };
  }

  if (lower === 'read_url_content') {
    return {
      station: 'network',
      label: sanitizeDomain(args.Url ?? args.url),
    };
  }

  if (lower === 'search_marketplace') {
    return {
      station: 'network',
      label: 'marketplace',
    };
  }

  // 6. Browser tools & Browser subagent
  if (lower.startsWith('browser_')) {
    const urlArg = args.Url ?? args.url;
    return {
      station: 'browser',
      label: urlArg ? sanitizeDomain(urlArg) : sanitizeIdentifier(lower.replace(/^browser_/, ''), 'browser'),
    };
  }

  // 7. Subagents, Workflows & Swarm
  if (lower === 'invoke_subagent') {
    const typeName = typeof args.TypeName === 'string' ? args.TypeName.trim().toLowerCase() : 'subagent';
    const role = typeof args.Role === 'string' && args.Role.trim() ? sanitizeIdentifier(args.Role, typeName) : sanitizeIdentifier(typeName);
    const subagentType: SubagentKind =
      typeName === 'research' ||
      typeName === 'browser' ||
      typeName === 'self' ||
      typeName === 'image-generator'
        ? typeName
        : 'custom';
    if (typeName === 'browser') {
      return {
        station: 'browser',
        label: `browser:${role}`,
        isSubagent: true,
        subagentType: 'browser',
      };
    }
    return {
      station: 'agents',
      label: role,
      isSubagent: true,
      subagentType,
    };
  }

  if (lower === 'define_subagent') {
    return {
      station: 'agents',
      label: `define:${sanitizeIdentifier(args.Name, 'agent')}`,
    };
  }

  if (lower === 'manage_subagents') {
    return {
      station: 'agents',
      label: `subagents:${sanitizeIdentifier(args.Action, 'list')}`,
    };
  }

  if (lower === 'send_message') {
    return {
      station: 'agents',
      label: 'agent message',
    };
  }

  if (lower === 'run_workflow') {
    return {
      station: 'agents',
      label: 'workflow',
      isSubagent: true,
      subagentType: 'workflow',
    };
  }

  if (lower === 'swarm') {
    const action = sanitizeIdentifier(args.action, 'swarm');
    const workerName =
      action === 'add' && typeof args.name === 'string' && args.name.trim()
        ? sanitizeIdentifier(args.name, 'worker')
        : '';
    return {
      station: 'agents',
      label: workerName ? `swarm:${workerName}` : `swarm:${action}`,
      isSubagent: action === 'add',
      subagentType: action === 'add' ? 'swarm' : undefined,
    };
  }

  // 8. User interaction tools
  if (lower === 'ask_question') {
    return { station: 'you', label: 'ask question' };
  }

  if (lower === 'ask_custom_permission') {
    return { station: 'you', label: 'permission request' };
  }

  // 9. Lifecycle / progress focus updates
  if (lower === 'update_focus') {
    return { station: 'hooks', label: 'focus update' };
  }

  if (lower === 'update_steps') {
    return { station: 'hooks', label: 'steps checklist' };
  }

  // 10. Model / generative tools
  if (lower === 'generate_image') {
    return { station: 'model', label: 'image generation' };
  }

  // 11. Prefixed MCP tools exposed directly (`mcp_<server>_<tool>` or `<plugin>_<server>_<tool>`)
  if (lower.startsWith('mcp_') || lower.includes('_')) {
    return {
      station: 'memory',
      label: sanitizeIdentifier(lower, 'mcp-tool'),
    };
  }

  return {
    station: 'hooks',
    label: sanitizeIdentifier(lower, 'tool'),
  };
}
