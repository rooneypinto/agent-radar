export type StationId =
  | 'you'
  | 'model'
  | 'memory'
  | 'files'
  | 'shell'
  | 'network'
  | 'browser'
  | 'agents'
  | 'skills'
  | 'hooks';

export interface StationMeta {
  id: StationId;
  angleDeg: number;
  accent: string;
  label: {
    en: string;
    pt: string;
  };
  subtitle: {
    en: string;
    pt: string;
  };
}

export const STATIONS: readonly StationMeta[] = [
  {
    id: 'you',
    angleDeg: -90,
    accent: '#3b82f6',
    label: { en: 'You', pt: 'Você' },
    subtitle: { en: 'Prompts & input', pt: 'Prompts e interação' },
  },
  {
    id: 'model',
    angleDeg: -54,
    accent: '#8b5cf6',
    label: { en: 'Model', pt: 'Modelo' },
    subtitle: { en: 'LLM steps', pt: 'Passos do modelo' },
  },
  {
    id: 'memory',
    angleDeg: -18,
    accent: '#06b6d4',
    label: { en: 'Memory', pt: 'Memória' },
    subtitle: { en: 'MCP & resources', pt: 'MCP e recursos' },
  },
  {
    id: 'files',
    angleDeg: 18,
    accent: '#10b981',
    label: { en: 'Files', pt: 'Arquivos' },
    subtitle: { en: 'Read, edit, search', pt: 'Leitura e edição' },
  },
  {
    id: 'shell',
    angleDeg: 54,
    accent: '#f59e0b',
    label: { en: 'Shell', pt: 'Terminal' },
    subtitle: { en: 'Commands & tasks', pt: 'Comandos e tarefas' },
  },
  {
    id: 'network',
    angleDeg: 90,
    accent: '#0ea5e9',
    label: { en: 'Network', pt: 'Rede' },
    subtitle: { en: 'Web & catalog', pt: 'Web e catálogo' },
  },
  {
    id: 'browser',
    angleDeg: 126,
    accent: '#ec4899',
    label: { en: 'Browser', pt: 'Navegador' },
    subtitle: { en: 'Live web UI', pt: 'Automação web' },
  },
  {
    id: 'agents',
    angleDeg: 162,
    accent: '#f97316',
    label: { en: 'Agents', pt: 'Agentes' },
    subtitle: { en: 'Subagents & swarm', pt: 'Subagentes e fluxos' },
  },
  {
    id: 'skills',
    angleDeg: 198,
    accent: '#14b8a6',
    label: { en: 'Skills', pt: 'Skills' },
    subtitle: { en: 'Loaded guides', pt: 'Skills ativadas' },
  },
  {
    id: 'hooks',
    angleDeg: 234,
    accent: '#a855f7',
    label: { en: 'Hooks', pt: 'Hooks' },
    subtitle: { en: 'Lifecycle & focus', pt: 'Ciclo e progresso' },
  },
] as const;

export const STATION_IDS: readonly StationId[] = STATIONS.map((s) => s.id);

export type RadarEventPhase = 'start' | 'end' | 'instant';

export type SubagentKind =
  | 'research'
  | 'browser'
  | 'self'
  | 'image-generator'
  | 'workflow'
  | 'swarm'
  | 'custom';

export const SUBAGENT_COLORS: Record<SubagentKind, string> = {
  research: '#06b6d4',
  browser: '#ec4899',
  self: '#8b5cf6',
  'image-generator': '#10b981',
  workflow: '#f59e0b',
  swarm: '#eab308',
  custom: '#f97316',
};

export interface RadarEvent {
  seq?: number;
  ts: number;
  conversationId: string;
  hookEvent: string;
  toolName?: string;
  station: StationId;
  phase: RadarEventPhase;
  label: string;
  callId?: string;
  stepIdx?: number;
  invocationNum?: number;
  modelName?: string;
  isError?: boolean;
  isSubagent?: boolean;
  subagentType?: SubagentKind;
  fullyIdle?: boolean;
  terminationReason?: string;
  transcriptPath?: string;
  workspaceName?: string;
}

export interface RadarPrefs {
  lang: 'en' | 'pt';
  tokenBudget: 200000 | 1000000;
  sweepEnabled?: boolean;
}

export interface ContextMetrics {
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  totalContextTokens: number;
  stepCount: number;
  model: string;
}

export interface StationState {
  id: StationId;
  count: number;
  activeCount: number;
  errorCount: number;
  totalDurationMs: number;
  completedDurationCount: number;
  lastDurationMs?: number;
  lastLabel: string;
  lastTs: number;
  hasError: boolean;
}

export interface ActiveCallItem {
  callId: string;
  station: StationId;
  label: string;
  startedAt: number;
}

export interface SubagentOrbitItem {
  callId: string;
  role: string;
  subagentType: SubagentKind;
  station: 'agents' | 'browser';
  startedAt: number;
  durationMs?: number;
  status?: 'running' | 'done' | 'error';
}

export interface ReplayPulseFrame {
  id: string;
  ts: number;
  from: StationId | 'hub';
  to: StationId | 'hub';
  station: StationId;
  label: string;
  toolName?: string;
  hookEvent?: string;
  stepIdx?: number;
  durationMs?: number;
  multiplier: number;
  isError: boolean;
  subagentType?: SubagentKind;
}

export interface ActivitySubItem {
  callId?: string;
  toolName?: string;
  label: string;
  ts: number;
  durationMs?: number;
  isError?: boolean;
}

export interface ActivityFeedItem {
  id: string;
  callId?: string;
  toolName?: string;
  hookEvent?: string;
  stepIdx?: number;
  modelName?: string;
  ts: number;
  station: StationId;
  phase: RadarEventPhase;
  label: string;
  durationMs?: number;
  isError?: boolean;
  multiplier?: number;
  subItems?: ActivitySubItem[];
}

export interface SessionSummary {
  conversationId: string;
  workspaceName: string;
  modelName: string;
  lastActiveTs: number;
  eventCount: number;
}

export interface RadarStateSnapshot {
  serverTime: number;
  activeConversationId: string;
  sessions: SessionSummary[];
  prefs: RadarPrefs;
  status: 'idle' | 'thinking' | 'running_tools' | 'background_busy' | 'error';
  lastCompletionTs: number;
  turnCount: number;
  context: ContextMetrics;
  stations: Record<StationId, StationState>;
  activeCalls: ActiveCallItem[];
  orbitingSubagents: SubagentOrbitItem[];
  recentSubagents?: SubagentOrbitItem[];
  trail: StationId[];
  recentFeed: ActivityFeedItem[];
  timeline?: ReplayPulseFrame[];
  latestPulses: Array<{
    id: string;
    ts: number;
    from: StationId | 'hub';
    to: StationId | 'hub';
    station: StationId;
    label: string;
    multiplier: number;
    isError: boolean;
  }>;
}
