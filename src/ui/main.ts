import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import {
  STATION_IDS,
  STATIONS,
  SUBAGENT_COLORS,
  type ActivityFeedItem,
  type RadarPrefs,
  type RadarStateSnapshot,
  type ReplayPulseFrame,
  type StationId,
  type StationMeta,
  type StationState,
  type SubagentOrbitItem,
} from '../shared/stations.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STATION_RADIUS = 152;
const DIAL_OUTER_RADIUS = 166;
const NODE_RADIUS = 21;
const HUB_RADIUS = 40;
const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const I18N = {
  en: {
    autoSession: 'Auto (Latest Active Session)',
    sweepOn: 'Radar',
    sweepOff: 'Paused',
    replayBtn: 'Replay 4×',
    replayExit: 'Live',
    replayEmpty: 'No recorded pulses yet',
    satellitesTitle: 'Subagent Satellites (Active & Recent)',
    satRunning: 'orbiting',
    satDone: 'done',
    satErr: 'error',
    reset: 'Reset',
    input: 'Input',
    cached: 'Cached',
    output: 'Output',
    steps: 'Steps',
    calls: 'Calls',
    avgTime: 'Avg Time',
    totalTime: 'Total Time',
    errors: 'Errors',
    drwTool: 'Tool / Hook',
    drwDuration: 'Latency',
    drwStep: 'Step',
    drwTime: 'Timestamp',
    drwModel: 'Model',
    drwStatus: 'Status',
    drwOk: 'Completed',
    drwErr: 'Error / Failed',
    drwCallsInGroup: 'Execution Breakdown',
    drwPrivTitle: 'Name-Only Privacy Boundary',
    drwPrivDesc:
      'Raw arguments, file contents, env secrets, full user paths, and URL query strings were stripped in-memory before recording this telemetry event.',
    recentActivity: 'Recent Activity (click row to inspect)',
    waiting: 'Scanning for agent telemetry… (click center hub to ping)',
    privacy: '100% Local · Passive Radar · Name-Only Telemetry',
    hubHint: 'Click hub to emit a test radar ping',
    compactWarn: (pct: number, cachePct: number) =>
      `Context at ${pct}% (${cachePct}% cached) — consider running <code>/compact</code> soon.`,
    compactCrit: (pct: number, cachePct: number) =>
      `Context critical at ${pct}% (${cachePct}% cached) — run <code>/compact</code> to free space.`,
    status: {
      idle: 'Scanning',
      thinking: 'Thinking',
      running_tools: 'Tracking',
      background_busy: 'Background',
      error: 'Alert',
      replay: 'Replay',
    },
  },
  pt: {
    autoSession: 'Auto (Sessão Mais Recente)',
    sweepOn: 'Radar',
    sweepOff: 'Pausado',
    replayBtn: 'Replay 4×',
    replayExit: 'Ao Vivo',
    replayEmpty: 'Sem pulsos gravados ainda',
    satellitesTitle: 'Satélites de Subagentes (Ativos e Recentes)',
    satRunning: 'em órbita',
    satDone: 'concluído',
    satErr: 'erro',
    reset: 'Limpar',
    input: 'Entrada',
    cached: 'Cache',
    output: 'Saída',
    steps: 'Passos',
    calls: 'Chamadas',
    avgTime: 'Tempo Médio',
    totalTime: 'Tempo Total',
    errors: 'Erros',
    drwTool: 'Tool / Hook',
    drwDuration: 'Latência',
    drwStep: 'Passo',
    drwTime: 'Horário Exato',
    drwModel: 'Modelo',
    drwStatus: 'Status',
    drwOk: 'Concluído',
    drwErr: 'Erro / Falha',
    drwCallsInGroup: 'Desmembramento da Execução',
    drwPrivTitle: 'Fronteira de Privacidade Name-Only',
    drwPrivDesc:
      'Argumentos brutos, conteúdos de arquivos, segredos de ambiente, caminhos completos e parâmetros de URL foram descartados em memória antes de gravar este evento.',
    recentActivity: 'Atividade Recente (clique para detalhar)',
    waiting: 'Varrendo telemetria do agente… (clique no centro para testar ping)',
    privacy: '100% Local · Radar Passivo · Telemetria Sanitizada',
    hubHint: 'Clique no núcleo central para disparar um ping de radar',
    compactWarn: (pct: number, cachePct: number) =>
      `Contexto em ${pct}% (${cachePct}% em cache) — bom momento para usar <code>/compact</code>.`,
    compactCrit: (pct: number, cachePct: number) =>
      `Contexto crítico em ${pct}% (${cachePct}% em cache) — use <code>/compact</code> para liberar janela.`,
    status: {
      idle: 'Varrendo',
      thinking: 'Pensando',
      running_tools: 'Rastreando',
      background_busy: 'Background',
      error: 'Alerta',
      replay: 'Replay',
    },
  },
} as const;

const STATION_ICONS: Record<StationId, string> = {
  you: 'M0 -6 a3.5 3.5 0 1 0 0.01 0 M-6 6.5 c0 -3.5 12 -3.5 12 0',
  model: 'M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z',
  memory: 'M-6 -4 c0 -2 12 -2 12 0 v8 c0 2 -12 2 -12 0 Z M-6 0 c0 2 12 2 12 0',
  files: 'M-5 -7 h6 l4 4 v10 h-10 Z M1 -7 v4 h4',
  shell: 'M-6 -4 l4 4 l-4 4 M0 4 h6',
  network: 'M0 -7 a7 7 0 1 0 0.01 0 M-7 0 h14 M0 -7 c2.5 2 2.5 12 0 14 M0 -7 c-2.5 2 -2.5 12 0 14',
  browser: 'M-7 -5 h14 v10 h-14 Z M-7 -2 h14',
  agents: 'M0 -3 a2.5 2.5 0 1 0 0.01 0 M-5.5 4 a2 2 0 1 0 0.01 0 M5.5 4 a2 2 0 1 0 0.01 0',
  skills: 'M-1 -7 l-5 8 h5 l-1 6 l7 -9 h-5 Z',
  hooks: 'M-4 -5 a3 3 0 1 0 3 3 v4 a3 3 0 0 0 6 0 v-2',
};

interface FlyingPulse {
  id: string;
  station: StationId;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  targetX: number;
  targetY: number;
  color: string;
  multiplier: number;
  startedAt: number;
  durationMs: number;
  rippleSpawned?: boolean;
}

interface CompletionWave {
  id: string;
  startedAt: number;
  durationMs: number;
  color: string;
}

interface SonarRipple {
  id: string;
  x: number;
  y: number;
  color: string;
  startedAt: number;
  durationMs: number;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function polarPoint(radius: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.cos(rad) * radius,
    y: Math.sin(rad) * radius,
  };
}

/**
 * Builds an annular sector SVG path (donut wedge) from `startDeg` to `endDeg`.
 */
function annularSectorPath(rInner: number, rOuter: number, startDeg: number, endDeg: number): string {
  const p1 = polarPoint(rOuter, startDeg);
  const p2 = polarPoint(rOuter, endDeg);
  const p3 = polarPoint(rInner, endDeg);
  const p4 = polarPoint(rInner, startDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function stationCoords(meta: StationMeta): { x: number; y: number } {
  return polarPoint(STATION_RADIUS, meta.angleDeg);
}

const COORDS_BY_ID: Record<StationId, { x: number; y: number; meta: StationMeta }> = {} as Record<
  StationId,
  { x: number; y: number; meta: StationMeta }
>;
for (const st of STATIONS) {
  const c = stationCoords(st);
  COORDS_BY_ID[st.id] = { x: c.x, y: c.y, meta: st };
}

function formatCompactTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function shortenModelName(model: string): string {
  if (!model || model === 'auto') return 'auto';
  return model
    .replace(/^gemini-/i, 'g-')
    .replace(/-medium$/i, '-med')
    .replace(/-preview$/i, '')
    .slice(0, 14);
}

function formatDuration(ms?: number): string {
  if (typeof ms !== 'number' || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.round((ms % 60_000) / 1000);
  return `${mins}m${secs}s`;
}

function formatRelativeTime(ts: number, now: number): string {
  const diffSec = Math.max(0, Math.round((now - ts) / 1000));
  if (diffSec < 2) return 'now';
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  return `${Math.floor(diffMin / 60)}h`;
}

/**
 * Positive angular distance (`0..360`) measuring how many degrees `targetDeg` lies BEHIND `beamDeg`
 * assuming clockwise rotation (`beamDeg` increasing).
 */
function degreesBehindSweep(beamDeg: number, targetDeg: number): number {
  const normBeam = ((beamDeg % 360) + 360) % 360;
  const normTarget = ((targetDeg % 360) + 360) % 360;
  return ((normBeam - normTarget) % 360 + 360) % 360;
}

class AgentRadarUI {
  private readonly app = new App({ name: 'Agent Radar', version: '0.3.0' }, {});
  private connected = false;
  private snapshot: RadarStateSnapshot | null = null;
  private latestLiveSnapshot: RadarStateSnapshot | null = null;
  private prefs: RadarPrefs = { lang: 'en', tokenBudget: 200000, sweepEnabled: true };
  private userInitializedLang = false;
  private selectedConversationId = '';
  private selectedStationFilter: StationId | null = null;
  private activeDrawerItem: ActivityFeedItem | null = null;

  // Session Replay State
  private replayActive = false;
  private replayPlaying = false;
  private replaySpeed: 2 | 4 | 8 = 4;
  private replayFrames: ReplayPulseFrame[] = [];
  private replayIndex = -1;
  private replayTimer: number | null = null;

  // Persistent SVG Satellite DOM cache (preserves hover <title> tooltips across 60fps frames)
  private satelliteDomMap = new Map<
    string,
    {
      station: 'agents' | 'browser';
      group: SVGGElement;
      halo: SVGCircleElement;
      dot: SVGCircleElement;
      timerText: SVGTextElement;
      titleEl: SVGTitleElement;
      lastSec: number;
    }
  >();
  private lastSatelliteBarSecond = -1;

  private seenPulseIds = new Set<string>();
  private initialSeedDone = false;
  private lastSeenCompletionTs = 0;

  private flyingPulses: FlyingPulse[] = [];
  private waves: CompletionWave[] = [];
  private ripples: SonarRipple[] = [];

  private sweepAngleDeg = -90;
  private lastFramePerf = performance.now();
  private trailDashOffset = 0;

  private pollTimer: number | null = null;
  private pollInFlight = false;

  // DOM Elements
  private readonly layerGrid = document.getElementById('layer-grid')!;
  private readonly layerSweep = document.getElementById('layer-sweep')!;
  private readonly layerTrail = document.getElementById('layer-trail')!;
  private readonly layerSpokes = document.getElementById('layer-spokes')!;
  private readonly layerWaves = document.getElementById('layer-waves')!;
  private readonly layerRipples = document.getElementById('layer-ripples')!;
  private readonly layerPulses = document.getElementById('layer-pulses')!;
  private readonly layerStations = document.getElementById('layer-stations')!;
  private readonly layerHub = document.getElementById('layer-hub')!;

  private readonly statusPill = document.getElementById('status-pill')!;
  private readonly statusText = document.getElementById('status-text')!;
  private readonly btnReplay = document.getElementById('btn-replay') as HTMLButtonElement;
  private readonly btnSweep = document.getElementById('btn-sweep') as HTMLButtonElement;
  private readonly btnBudget = document.getElementById('btn-budget') as HTMLButtonElement;
  private readonly btnLang = document.getElementById('btn-lang') as HTMLButtonElement;
  private readonly btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
  private readonly sessionSelect = document.getElementById('session-select') as HTMLSelectElement;

  private readonly replayBar = document.getElementById('replay-bar')!;
  private readonly btnReplayToggle = document.getElementById('btn-replay-toggle') as HTMLButtonElement;
  private readonly btnReplaySpeed = document.getElementById('btn-replay-speed') as HTMLButtonElement;
  private readonly replayScrub = document.getElementById('replay-scrub') as HTMLInputElement;
  private readonly replayCounter = document.getElementById('replay-counter')!;
  private readonly btnReplayLive = document.getElementById('btn-replay-live') as HTMLButtonElement;
  private readonly activeSatellitesBar = document.getElementById('active-satellites-bar')!;

  private readonly lblInput = document.getElementById('lbl-input')!;
  private readonly lblCache = document.getElementById('lbl-cache')!;
  private readonly lblOutput = document.getElementById('lbl-output')!;
  private readonly lblSteps = document.getElementById('lbl-steps')!;
  private readonly valInput = document.getElementById('val-input')!;
  private readonly valCache = document.getElementById('val-cache')!;
  private readonly valOutput = document.getElementById('val-output')!;
  private readonly valSteps = document.getElementById('val-steps')!;

  private readonly feedTitle = document.getElementById('feed-title')!;
  private readonly filterChip = document.getElementById('filter-chip')!;
  private readonly feedList = document.getElementById('feed-list')!;
  private readonly privacyFooter = document.getElementById('privacy-footer')!;

  private readonly compactBanner = document.getElementById('compact-banner')!;
  private readonly compactBannerText = document.getElementById('compact-banner-text')!;

  private readonly stationInspector = document.getElementById('station-inspector')!;
  private readonly inspDot = document.getElementById('insp-dot')!;
  private readonly inspTitle = document.getElementById('insp-title')!;
  private readonly inspSub = document.getElementById('insp-sub')!;
  private readonly inspClose = document.getElementById('insp-close')!;
  private readonly inspLblCalls = document.getElementById('insp-lbl-calls')!;
  private readonly inspLblAvg = document.getElementById('insp-lbl-avg')!;
  private readonly inspLblTotal = document.getElementById('insp-lbl-total')!;
  private readonly inspLblErrors = document.getElementById('insp-lbl-errors')!;
  private readonly inspValCalls = document.getElementById('insp-val-calls')!;
  private readonly inspValAvg = document.getElementById('insp-val-avg')!;
  private readonly inspValTotal = document.getElementById('insp-val-total')!;
  private readonly inspValErrors = document.getElementById('insp-val-errors')!;
  private readonly inspSatellites = document.getElementById('insp-satellites')!;
  private readonly inspSatTitle = document.getElementById('insp-sat-title')!;
  private readonly inspSatList = document.getElementById('insp-sat-list')!;

  private readonly drawerBackdrop = document.getElementById('drawer-backdrop')!;
  private readonly detailDrawer = document.getElementById('detail-drawer')!;
  private readonly drwClose = document.getElementById('drw-close')!;
  private readonly drwStationTag = document.getElementById('drw-station-tag')!;
  private readonly drwAzimuth = document.getElementById('drw-azimuth')!;
  private readonly drwMainLabel = document.getElementById('drw-main-label')!;
  private readonly drwMetaGrid = document.getElementById('drw-meta-grid')!;
  private readonly drwSubitemsTitle = document.getElementById('drw-subitems-title')!;
  private readonly drwSubitemsList = document.getElementById('drw-subitems-list')!;
  private readonly drwPrivTitle = document.getElementById('drw-priv-title')!;
  private readonly drwPrivDesc = document.getElementById('drw-priv-desc')!;

  // Persistent SVG refs for smooth 60fps animation
  private sweepGroup!: SVGGElement;
  private sweepLeadLine!: SVGLineElement;
  private sweepSlices: SVGPathElement[] = [];
  private hubPulseHalo!: SVGCircleElement;

  private spokeLines = new Map<StationId, SVGLineElement>();
  private stationNodes = new Map<
    StationId,
    {
      group: SVGGElement;
      phosphorHalo: SVGCircleElement;
      circle: SVGCircleElement;
      activeSpin: SVGCircleElement;
      errorRing: SVGCircleElement;
      titleText: SVGTextElement;
      subText: SVGTextElement;
      badgeGroup: SVGGElement;
      badgeRect: SVGRectElement;
      badgeText: SVGTextElement;
      orbitsGroup: SVGGElement;
    }
  >();
  private hubRingProgress!: SVGCircleElement;
  private hubPctText!: SVGTextElement;
  private hubTokensText!: SVGTextElement;
  private hubModelText!: SVGTextElement;
  private trailPath!: SVGPathElement;

  public async init(): Promise<void> {
    this.buildStaticSvgScene();
    this.bindControls();
    requestAnimationFrame((t) => this.animateFrame(t));

    // Register MCP App handlers BEFORE connect()
    this.app.ontoolinput = ({ arguments: args }) => {
      if (args && typeof args.conversationId === 'string' && args.conversationId.trim()) {
        this.selectedConversationId = args.conversationId.trim();
      }
    };

    this.app.ontoolresult = (result) => {
      if (result?.structuredContent) {
        this.applySnapshot(result.structuredContent as unknown as RadarStateSnapshot);
      }
    };

    this.app.onhostcontextchanged = (ctx) => {
      if (ctx.theme) {
        applyDocumentTheme(ctx.theme);
        document.documentElement.setAttribute('data-theme', ctx.theme);
      }
      if (ctx.styles?.variables) {
        applyHostStyleVariables(ctx.styles.variables);
      }
    };

    try {
      await this.app.connect();
      this.connected = true;
      const ctx = this.app.getHostContext();
      if (ctx?.theme) {
        applyDocumentTheme(ctx.theme);
        document.documentElement.setAttribute('data-theme', ctx.theme);
      }
      if (ctx?.styles?.variables) {
        applyHostStyleVariables(ctx.styles.variables);
      }
      if (!this.userInitializedLang && ctx?.locale?.toLowerCase().startsWith('pt')) {
        this.prefs.lang = 'pt';
        this.renderChromeText();
      }

      await this.pollState();
      this.scheduleNextPoll();
    } catch {
      this.renderChromeText();
    }
  }

  private buildStaticSvgScene(): void {
    // 1. Radar concentric range rings + 360° azimuth degree ticks
    for (const r of [76, 114, STATION_RADIUS]) {
      this.layerGrid.appendChild(
        svgEl('circle', {
          cx: 0,
          cy: 0,
          r,
          fill: 'none',
          stroke: 'var(--radar-grid)',
          'stroke-width': r === STATION_RADIUS ? 1.15 : 0.85,
          'stroke-dasharray': r === STATION_RADIUS ? 'none' : '3 4',
        }),
      );
    }

    // Outer azimuth dial ring & 40 precision ticks (major ticks at the 10 station angles)
    for (let i = 0; i < 40; i++) {
      const deg = -90 + i * 9;
      const isStationAzimuth = i % 4 === 0;
      const inner = isStationAzimuth ? DIAL_OUTER_RADIUS - 5.5 : DIAL_OUTER_RADIUS - 2.8;
      const outer = DIAL_OUTER_RADIUS;
      const pA = polarPoint(inner, deg);
      const pB = polarPoint(outer, deg);
      this.layerGrid.appendChild(
        svgEl('line', {
          x1: pA.x.toFixed(1),
          y1: pA.y.toFixed(1),
          x2: pB.x.toFixed(1),
          y2: pB.y.toFixed(1),
          stroke: 'var(--radar-spoke-idle)',
          'stroke-width': isStationAzimuth ? 1.3 : 0.75,
          opacity: isStationAzimuth ? 0.85 : 0.45,
        }),
      );
    }

    // 2. Signature Conical Azimuthal Radar Sweep Wedge (8 smooth gradient bands + leading scan beam)
    this.sweepGroup = svgEl('g');
    const sliceCount = 8;
    const totalWedgeDeg = 42;
    const stepDeg = totalWedgeDeg / sliceCount;
    const rIn = RING_RADIUS + 4;
    const rOut = STATION_RADIUS + 6;

    for (let s = 0; s < sliceCount; s++) {
      // Slice 0 is closest to leading edge (0 deg), trailing back into negative angles
      const endDeg = -s * stepDeg;
      const startDeg = -(s + 1) * stepDeg - 0.35;
      const alpha = 0.17 * Math.pow(1 - s / sliceCount, 1.55);
      const slice = svgEl('path', {
        d: annularSectorPath(rIn, rOut, startDeg, endDeg),
        fill: '#10b981',
        opacity: alpha.toFixed(3),
      });
      this.sweepGroup.appendChild(slice);
      this.sweepSlices.push(slice);
    }

    this.sweepLeadLine = svgEl('line', {
      x1: rIn,
      y1: 0,
      x2: rOut,
      y2: 0,
      stroke: '#10b981',
      'stroke-width': 1.55,
      'stroke-linecap': 'round',
      opacity: 0.62,
      filter: 'url(#glow-soft)',
    });
    this.sweepGroup.appendChild(this.sweepLeadLine);
    this.layerSweep.appendChild(this.sweepGroup);

    // 3. Route trail path (animated signal flow)
    this.trailPath = svgEl('path', {
      d: '',
      fill: 'none',
      stroke: 'var(--accent-info)',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-dasharray': '6 5',
      opacity: 0.58,
    });
    this.layerTrail.appendChild(this.trailPath);

    // 4. Spokes & 10 Stations
    for (const st of STATIONS) {
      const { x, y } = COORDS_BY_ID[st.id];

      const line = svgEl('line', {
        x1: 0,
        y1: 0,
        x2: x,
        y2: y,
        stroke: 'var(--radar-spoke-idle)',
        'stroke-width': 1.25,
        'stroke-linecap': 'round',
      });
      this.layerSpokes.appendChild(line);
      this.spokeLines.set(st.id, line);

      const group = svgEl('g', {
        class: 'station-group',
        transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)})`,
      });
      group.addEventListener('click', () => {
        this.selectedStationFilter = this.selectedStationFilter === st.id ? null : st.id;
        // Emit a tactile sonar ripple when clicking a station
        this.spawnSonarRipple(st.id, st.accent, performance.now());
        this.renderStations();
        this.renderStationInspector();
        this.renderFeed();
      });

      // Phosphor afterglow halo illuminated whenever the radar sweep beam crosses this station
      const phosphorHalo = svgEl('circle', {
        cx: 0,
        cy: 0,
        r: NODE_RADIUS + 5.5,
        fill: st.accent,
        opacity: 0,
        filter: 'url(#glow-soft)',
      });

      const errorRing = svgEl('circle', {
        cx: 0,
        cy: 0,
        r: NODE_RADIUS + 5,
        fill: 'none',
        stroke: 'var(--accent-err)',
        'stroke-width': 2.2,
        filter: 'url(#glow-error)',
        opacity: 0,
      });

      const activeSpin = svgEl('circle', {
        cx: 0,
        cy: 0,
        r: NODE_RADIUS + 4,
        fill: 'none',
        stroke: st.accent,
        'stroke-width': 2.3,
        'stroke-linecap': 'round',
        'stroke-dasharray': '24 130',
        opacity: 0,
      });

      const circle = svgEl('circle', {
        class: 'station-circle',
        cx: 0,
        cy: 0,
        r: NODE_RADIUS,
        fill: 'var(--node-fill)',
        stroke: st.accent,
        'stroke-width': 1.7,
      });

      const iconPath = svgEl('path', {
        d: STATION_ICONS[st.id],
        fill: 'none',
        stroke: st.accent,
        'stroke-width': 1.65,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });

      const labelYOffset = y < -110 ? -NODE_RADIUS - 16 : NODE_RADIUS + 14;
      const subYOffset = y < -110 ? -NODE_RADIUS - 5 : NODE_RADIUS + 25;

      const titleText = svgEl('text', {
        class: 'station-label',
        x: 0,
        y: labelYOffset,
      });
      titleText.textContent = st.label.en;

      const subText = svgEl('text', {
        class: 'station-sublabel',
        x: 0,
        y: subYOffset,
      });
      subText.textContent = '';

      const badgeGroup = svgEl('g', {
        transform: `translate(${NODE_RADIUS - 4}, ${-NODE_RADIUS + 4})`,
        opacity: 0,
      });
      const badgeRect = svgEl('rect', {
        x: -10,
        y: -7,
        width: 20,
        height: 14,
        rx: 7,
        fill: st.accent,
      });
      const badgeText = svgEl('text', {
        x: 0,
        y: 0.5,
        fill: '#ffffff',
        'font-size': '8.5px',
        'font-weight': '700',
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });
      badgeGroup.appendChild(badgeRect);
      badgeGroup.appendChild(badgeText);

      const orbitsGroup = svgEl('g');

      group.appendChild(phosphorHalo);
      group.appendChild(errorRing);
      group.appendChild(activeSpin);
      group.appendChild(orbitsGroup);
      group.appendChild(circle);
      group.appendChild(iconPath);
      group.appendChild(titleText);
      group.appendChild(subText);
      group.appendChild(badgeGroup);

      this.layerStations.appendChild(group);
      this.stationNodes.set(st.id, {
        group,
        phosphorHalo,
        circle,
        activeSpin,
        errorRing,
        titleText,
        subText,
        badgeGroup,
        badgeRect,
        badgeText,
        orbitsGroup,
      });
    }

    // 5. Central Hub + Context Saturation Ring (click to fire an interactive Radar Ping!)
    this.hubPulseHalo = svgEl('circle', {
      cx: 0,
      cy: 0,
      r: RING_RADIUS + 3,
      fill: 'none',
      stroke: '#8b5cf6',
      'stroke-width': 2.2,
      opacity: 0,
      filter: 'url(#glow-soft)',
    });

    const ringTrack = svgEl('circle', {
      cx: 0,
      cy: 0,
      r: RING_RADIUS,
      fill: 'none',
      stroke: 'var(--radar-spoke-idle)',
      'stroke-width': 5,
    });

    this.hubRingProgress = svgEl('circle', {
      cx: 0,
      cy: 0,
      r: RING_RADIUS,
      fill: 'none',
      stroke: 'var(--accent-ok)',
      'stroke-width': 5,
      'stroke-linecap': 'round',
      'stroke-dasharray': `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`,
      'stroke-dashoffset': RING_CIRCUMFERENCE,
      transform: 'rotate(-90)',
    });

    const hubCore = svgEl('circle', {
      cx: 0,
      cy: 0,
      r: HUB_RADIUS,
      fill: 'var(--hub-fill)',
      stroke: 'var(--border-primary)',
      'stroke-width': 1.2,
    });

    this.hubPctText = svgEl('text', {
      class: 'hub-pct',
      x: 0,
      y: -7,
    });
    this.hubPctText.textContent = '0%';

    this.hubTokensText = svgEl('text', {
      class: 'hub-tokens',
      x: 0,
      y: 10,
    });
    this.hubTokensText.textContent = '0 tok';

    this.hubModelText = svgEl('text', {
      class: 'hub-model',
      x: 0,
      y: 23,
    });
    this.hubModelText.textContent = 'auto';

    this.layerHub.appendChild(this.hubPulseHalo);
    this.layerHub.appendChild(ringTrack);
    this.layerHub.appendChild(this.hubRingProgress);
    this.layerHub.appendChild(hubCore);
    this.layerHub.appendChild(this.hubPctText);
    this.layerHub.appendChild(this.hubTokensText);
    this.layerHub.appendChild(this.hubModelText);

    this.layerHub.addEventListener('click', () => this.triggerInteractiveRadarPing());
  }

  /**
   * Fires an interactive radar ping wave + replays signal packets toward visited stations
   * so the user can test and experience the radar sweep & target-lock echoes anytime.
   */
  private triggerInteractiveRadarPing(): void {
    const nowPerf = performance.now();
    this.waves.push({
      id: `manual_ping_${nowPerf}`,
      startedAt: nowPerf,
      durationMs: 1350,
      color: '#10b981',
    });

    const visited = STATIONS.filter((st) => (this.snapshot?.stations[st.id]?.count ?? 0) > 0);
    const targets = visited.length > 0 ? visited : STATIONS.slice(0, 5);
    targets.forEach((st, idx) => {
      const pos = COORDS_BY_ID[st.id];
      this.flyingPulses.push({
        id: `ping_${st.id}_${nowPerf}`,
        station: st.id,
        fromX: 0,
        fromY: 0,
        toX: pos.x,
        toY: pos.y,
        targetX: pos.x,
        targetY: pos.y,
        color: st.accent,
        multiplier: 1,
        startedAt: nowPerf + idx * 75,
        durationMs: 760,
      });
    });
  }

  private bindControls(): void {
    this.btnReplay.addEventListener('click', () => {
      if (this.replayActive) {
        this.stopReplay();
      } else {
        this.startReplay();
      }
    });

    this.btnReplayToggle.addEventListener('click', () => {
      if (!this.replayActive) return;
      if (this.replayPlaying) {
        this.pauseReplay();
      } else if (this.replayIndex >= this.replayFrames.length - 1) {
        this.replayPlaying = true;
        this.stepReplayTo(0, true);
      } else {
        this.replayPlaying = true;
        this.renderReplayBar();
        this.renderChromeText();
        this.scheduleNextReplayStep();
      }
    });

    this.btnReplaySpeed.addEventListener('click', () => {
      this.replaySpeed = this.replaySpeed === 4 ? 8 : this.replaySpeed === 8 ? 2 : 4;
      this.renderReplayBar();
      this.renderChromeText();
      if (this.replayActive && this.replayPlaying) {
        this.scheduleNextReplayStep();
      }
    });

    this.replayScrub.addEventListener('input', () => {
      if (!this.replayActive) return;
      this.pauseReplay();
      const idx = Number(this.replayScrub.value);
      if (!Number.isNaN(idx)) {
        this.stepReplayTo(idx, true);
      }
    });

    this.btnReplayLive.addEventListener('click', () => this.stopReplay());

    this.activeSatellitesBar.addEventListener('click', (ev) => {
      const pill = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-sat-station]');
      if (!pill) return;
      const st = pill.getAttribute('data-sat-station') as StationId | null;
      if (st === 'agents' || st === 'browser') {
        this.selectedStationFilter = st;
        this.spawnSonarRipple(st, COORDS_BY_ID[st].meta.accent, performance.now());
        this.renderStations();
        this.renderStationInspector();
        this.renderFeed();
      }
    });

    this.btnSweep.addEventListener('click', async () => {
      const nextSweep = !(this.prefs.sweepEnabled !== false);
      this.prefs.sweepEnabled = nextSweep;
      this.renderAll();
      await this.savePrefs({ sweepEnabled: nextSweep });
    });

    this.btnLang.addEventListener('click', async () => {
      const nextLang = this.prefs.lang === 'en' ? 'pt' : 'en';
      this.prefs.lang = nextLang;
      this.userInitializedLang = true;
      this.renderAll();
      await this.savePrefs({ lang: nextLang });
    });

    this.btnBudget.addEventListener('click', async () => {
      const nextBudget = this.prefs.tokenBudget === 200000 ? 1000000 : 200000;
      this.prefs.tokenBudget = nextBudget;
      this.renderAll();
      await this.savePrefs({ tokenBudget: nextBudget });
    });

    this.btnReset.addEventListener('click', async () => {
      if (this.replayActive) {
        this.stopReplay();
      }
      if (!this.connected) return;
      try {
        const res = await this.app.callServerTool({
          name: 'app_reset_session',
          arguments: this.selectedConversationId
            ? { conversationId: this.selectedConversationId }
            : {},
        });
        this.seenPulseIds.clear();
        if (res?.structuredContent) {
          this.applySnapshot(res.structuredContent as unknown as RadarStateSnapshot);
        }
      } catch {
        // Ignore transient reset error
      }
    });

    this.sessionSelect.addEventListener('change', async () => {
      if (this.replayActive) {
        this.stopReplay();
      }
      this.selectedConversationId = this.sessionSelect.value;
      this.seenPulseIds.clear();
      this.initialSeedDone = false;
      await this.pollState();
    });

    this.filterChip.addEventListener('click', () => {
      this.selectedStationFilter = null;
      this.renderStations();
      this.renderStationInspector();
      this.renderFeed();
    });

    this.inspClose.addEventListener('click', () => {
      this.selectedStationFilter = null;
      this.renderStations();
      this.renderStationInspector();
      this.renderFeed();
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (this.activeDrawerItem) {
          this.closeDetailDrawer();
          return;
        }
        if (this.selectedStationFilter) {
          this.selectedStationFilter = null;
          this.renderStations();
          this.renderStationInspector();
          this.renderFeed();
          return;
        }
        if (this.replayActive) {
          this.stopReplay();
        }
      }
    });

    this.drwClose.addEventListener('click', () => this.closeDetailDrawer());
    this.drawerBackdrop.addEventListener('click', () => this.closeDetailDrawer());

    this.feedList.addEventListener('click', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-feed-id]');
      if (!target) return;
      const feedId = target.getAttribute('data-feed-id');
      const item = this.snapshot?.recentFeed.find((f) => f.id === feedId);
      if (item) {
        this.openDetailDrawer(item);
      }
    });
  }

  private openDetailDrawer(item: ActivityFeedItem): void {
    this.activeDrawerItem = item;
    this.renderDetailDrawer();
    this.detailDrawer.classList.add('is-open');
    this.detailDrawer.setAttribute('aria-hidden', 'false');
    this.drawerBackdrop.classList.add('is-open');
  }

  private closeDetailDrawer(): void {
    this.activeDrawerItem = null;
    this.detailDrawer.classList.remove('is-open');
    this.detailDrawer.setAttribute('aria-hidden', 'true');
    this.drawerBackdrop.classList.remove('is-open');
  }

  private renderDetailDrawer(): void {
    const item = this.activeDrawerItem;
    if (!item) return;
    const t = I18N[this.prefs.lang];
    const meta = COORDS_BY_ID[item.station].meta;

    this.drwStationTag.textContent = meta.label[this.prefs.lang];
    this.drwStationTag.style.background = item.isError ? '#ef4444' : meta.accent;
    const sign = meta.angleDeg >= 0 ? '+' : '';
    this.drwAzimuth.textContent = `AZ ${sign}${meta.angleDeg}°`;
    this.drwMainLabel.textContent = item.label;

    const d = new Date(item.ts);
    const pad = (n: number, len = 2) => String(n).padStart(len, '0');
    const exactTime = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
    const toolOrHook = item.toolName || item.hookEvent || item.phase;
    const stepStr = typeof item.stepIdx === 'number' ? `#${item.stepIdx}` : '—';
    const modelStr = shortenModelName(item.modelName || this.snapshot?.context.model || 'auto');
    const statusStr = item.isError ? t.drwErr : t.drwOk;

    const cells: Array<[string, string]> = [
      [t.drwTool, toolOrHook],
      [t.drwDuration, formatDuration(item.durationMs)],
      [t.drwStep, stepStr],
      [t.drwTime, exactTime],
      [t.drwModel, modelStr],
      [t.drwStatus, statusStr],
    ];

    this.drwMetaGrid.innerHTML = cells
      .map(
        ([lbl, val]) => `<div class="drawer-meta-item">
          <span class="metric-label">${lbl}</span>
          <span class="drawer-meta-val">${val.replace(/</g, '&lt;')}</span>
        </div>`,
      )
      .join('');

    this.drwSubitemsTitle.textContent = `${t.drwCallsInGroup} (${item.subItems?.length ?? 1})`;
    const subs = item.subItems && item.subItems.length > 0 ? item.subItems : [item];
    this.drwSubitemsList.innerHTML = subs
      .map((sub) => {
        const sLbl = sub.label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const sDur = formatDuration(sub.durationMs);
        return `<div class="drawer-subrow">
          <span>${sLbl}</span>
          <span style="color:var(--text-tertiary)">${sDur}</span>
        </div>`;
      })
      .join('');

    this.drwPrivTitle.textContent = t.drwPrivTitle;
    this.drwPrivDesc.textContent = t.drwPrivDesc;
  }

  private async savePrefs(partial: Partial<RadarPrefs>): Promise<void> {
    if (!this.connected) return;
    try {
      await this.app.callServerTool({
        name: 'app_save_prefs',
        arguments: partial as Record<string, unknown>,
      });
    } catch {
      // Ignore save error
    }
  }

  private scheduleNextPoll(): void {
    if (this.pollTimer !== null) {
      window.clearTimeout(this.pollTimer);
    }
    const active =
      this.snapshot?.status === 'thinking' ||
      this.snapshot?.status === 'running_tools' ||
      this.snapshot?.status === 'background_busy';
    const intervalMs = active ? 500 : 1400;
    this.pollTimer = window.setTimeout(async () => {
      await this.pollState();
      this.scheduleNextPoll();
    }, intervalMs);
  }

  private async pollState(): Promise<void> {
    if (!this.connected || this.pollInFlight) return;
    this.pollInFlight = true;
    try {
      const res = await this.app.callServerTool({
        name: 'app_get_state',
        arguments: this.selectedConversationId
          ? { conversationId: this.selectedConversationId }
          : {},
      });
      if (res?.structuredContent) {
        this.applySnapshot(res.structuredContent as unknown as RadarStateSnapshot);
      }
    } catch {
      // Ignore aborted/closed view tool call
    } finally {
      this.pollInFlight = false;
    }
  }

  private extractReplayFrames(snap: RadarStateSnapshot | null): ReplayPulseFrame[] {
    if (!snap) return [];
    if (Array.isArray(snap.timeline) && snap.timeline.length > 0) {
      return snap.timeline;
    }
    if (Array.isArray(snap.recentFeed) && snap.recentFeed.length > 0) {
      return [...snap.recentFeed].reverse().map((f) => ({
        id: f.id,
        ts: f.ts,
        from: f.station === 'you' ? 'you' : 'hub',
        to: f.station === 'you' ? 'hub' : f.station,
        station: f.station,
        label: f.label,
        toolName: f.toolName,
        hookEvent: f.hookEvent,
        stepIdx: f.stepIdx,
        durationMs: f.durationMs,
        multiplier: f.multiplier ?? 1,
        isError: Boolean(f.isError),
      }));
    }
    return snap.latestPulses.map((p) => ({ ...p }));
  }

  private startReplay(): void {
    const base = this.latestLiveSnapshot ?? this.snapshot;
    const frames = this.extractReplayFrames(base);
    if (!base || frames.length === 0) {
      this.triggerInteractiveRadarPing();
      return;
    }
    this.clearReplayTimer();
    this.replayActive = true;
    this.replayPlaying = true;
    this.replayFrames = frames;
    this.replayIndex = -1;
    this.flyingPulses = [];
    this.ripples = [];
    this.replayScrub.max = String(Math.max(0, frames.length - 1));
    this.stepReplayTo(0, true);
  }

  private pauseReplay(): void {
    this.replayPlaying = false;
    this.clearReplayTimer();
    this.renderReplayBar();
    this.renderChromeText();
  }

  private stopReplay(): void {
    this.clearReplayTimer();
    this.replayActive = false;
    this.replayPlaying = false;
    this.replayFrames = [];
    this.replayIndex = -1;
    this.replayBar.style.display = 'none';
    if (this.latestLiveSnapshot) {
      this.snapshot = this.latestLiveSnapshot;
    }
    this.renderAll();
  }

  private clearReplayTimer(): void {
    if (this.replayTimer !== null) {
      window.clearTimeout(this.replayTimer);
      this.replayTimer = null;
    }
  }

  private scheduleNextReplayStep(): void {
    this.clearReplayTimer();
    if (!this.replayActive || !this.replayPlaying) return;
    if (this.replayIndex >= this.replayFrames.length - 1) {
      this.replayPlaying = false;
      this.waves.push({
        id: `replay_done_${performance.now()}`,
        startedAt: performance.now(),
        durationMs: 1250,
        color: '#06b6d4',
      });
      this.renderReplayBar();
      this.renderChromeText();
      return;
    }
    const curr = this.replayFrames[this.replayIndex];
    const next = this.replayFrames[this.replayIndex + 1];
    const rawDelta = curr && next ? Math.max(120, next.ts - curr.ts) : 480;
    const scaled = Math.round(rawDelta / this.replaySpeed);
    const minGap = this.replaySpeed >= 8 ? 115 : 175;
    const maxGap = this.replaySpeed <= 2 ? 920 : 580;
    const delayMs = Math.max(minGap, Math.min(maxGap, scaled));

    this.replayTimer = window.setTimeout(() => {
      this.stepReplayTo(this.replayIndex + 1, true);
    }, delayMs);
  }

  private stepReplayTo(targetIdx: number, emitPulse: boolean): void {
    const base = this.latestLiveSnapshot ?? this.snapshot;
    if (!base || this.replayFrames.length === 0) return;
    const clamped = Math.max(0, Math.min(this.replayFrames.length - 1, targetIdx));
    this.replayIndex = clamped;

    // Build virtual progressive snapshot from frame 0..clamped
    const stations = {} as Record<StationId, StationState>;
    for (const id of STATION_IDS) {
      stations[id] = {
        id,
        count: 0,
        activeCount: 0,
        errorCount: 0,
        totalDurationMs: 0,
        completedDurationCount: 0,
        lastLabel: '',
        lastTs: 0,
        hasError: false,
      };
    }

    const trail: StationId[] = [];
    const feed: ActivityFeedItem[] = [];

    for (let i = 0; i <= clamped; i++) {
      const fr = this.replayFrames[i]!;
      const st = stations[fr.station];
      if (fr.station === 'you' && fr.hookEvent === 'PreInvocation') {
        for (const id of STATION_IDS) {
          stations[id].hasError = false;
        }
      }
      st.count += fr.multiplier || 1;
      st.lastLabel = fr.label;
      st.lastTs = fr.ts;
      if (fr.durationMs && fr.durationMs > 0) {
        st.totalDurationMs += fr.durationMs;
        st.completedDurationCount++;
        st.lastDurationMs = fr.durationMs;
      }
      if (fr.isError) {
        st.hasError = true;
        st.errorCount++;
      }
      if (trail[trail.length - 1] !== fr.station) {
        trail.push(fr.station);
        if (trail.length > 9) trail.shift();
      }
      feed.push({
        id: `rep_${fr.id}`,
        toolName: fr.toolName,
        hookEvent: fr.hookEvent,
        stepIdx: fr.stepIdx,
        modelName: base.context.model,
        ts: fr.ts,
        station: fr.station,
        phase: 'instant',
        label: fr.label,
        durationMs: fr.durationMs,
        isError: fr.isError,
        multiplier: fr.multiplier,
      });
    }

    const currentFrame = this.replayFrames[clamped]!;
    stations[currentFrame.station].activeCount = this.replayPlaying ? 1 : 0;

    this.snapshot = {
      ...base,
      serverTime: currentFrame.ts,
      status: currentFrame.isError ? 'error' : this.replayPlaying ? 'running_tools' : 'idle',
      stations,
      activeCalls: [],
      trail,
      recentFeed: feed.slice(-14).reverse(),
    };

    if (emitPulse) {
      const flightMs = this.replaySpeed >= 8 ? 440 : 650;
      this.spawnPulse(currentFrame, performance.now(), flightMs);
    }

    this.renderAll();
    if (this.replayPlaying) {
      this.scheduleNextReplayStep();
    }
  }

  private renderReplayBar(): void {
    if (!this.replayActive) {
      this.replayBar.style.display = 'none';
      return;
    }
    const t = I18N[this.prefs.lang];
    this.replayBar.style.display = 'flex';
    const atEnd = !this.replayPlaying && this.replayIndex >= this.replayFrames.length - 1;
    this.btnReplayToggle.textContent = this.replayPlaying ? '⏸' : atEnd ? '↺' : '▶';
    this.btnReplaySpeed.textContent = `${this.replaySpeed}×`;
    this.replayScrub.max = String(Math.max(0, this.replayFrames.length - 1));
    this.replayScrub.value = String(Math.max(0, this.replayIndex));
    this.replayCounter.textContent = `${Math.max(0, this.replayIndex + 1)} / ${this.replayFrames.length}`;
    this.btnReplayLive.textContent = t.replayExit;
  }

  private applySnapshot(snap: RadarStateSnapshot): void {
    this.latestLiveSnapshot = snap;

    // While replaying history, keep live telemetry buffered silently without overwriting replay state
    if (this.replayActive) {
      return;
    }

    const prevConvId = this.snapshot?.activeConversationId;
    if (prevConvId && prevConvId !== snap.activeConversationId) {
      this.seenPulseIds.clear();
      this.initialSeedDone = false;
    }

    this.snapshot = snap;
    if (snap.prefs) {
      this.prefs = {
        ...snap.prefs,
        sweepEnabled: snap.prefs.sweepEnabled !== false,
      };
      this.userInitializedLang = true;
    }

    const nowPerf = performance.now();

    if (!this.initialSeedDone) {
      for (const p of snap.latestPulses) {
        this.seenPulseIds.add(p.id);
      }
      // On initial open, replay the last 3 pulses + a welcome radar wave so the user
      // immediately experiences the recent route and target locks!
      const welcomePulses = snap.latestPulses.slice(-3);
      welcomePulses.forEach((p, idx) => {
        this.spawnPulse(p, nowPerf + idx * 140);
      });
      if (welcomePulses.length > 0) {
        this.waves.push({
          id: `welcome_${nowPerf}`,
          startedAt: nowPerf,
          durationMs: 1200,
          color: '#10b981',
        });
      }
      this.lastSeenCompletionTs = snap.lastCompletionTs;
      this.initialSeedDone = true;
    } else {
      let delayOffset = 0;
      for (const p of snap.latestPulses) {
        if (!this.seenPulseIds.has(p.id)) {
          this.seenPulseIds.add(p.id);
          this.spawnPulse(p, nowPerf + delayOffset);
          delayOffset += 110;
        }
      }
      if (snap.lastCompletionTs > 0 && snap.lastCompletionTs !== this.lastSeenCompletionTs) {
        this.lastSeenCompletionTs = snap.lastCompletionTs;
        this.waves.push({
          id: `wave_${snap.lastCompletionTs}`,
          startedAt: nowPerf,
          durationMs: 1400,
          color: '#10b981',
        });
      }
    }

    this.renderAll();
  }

  private spawnPulse(
    p: RadarStateSnapshot['latestPulses'][number],
    startAtPerf: number,
    durationMs = 840,
  ): void {
    const fromPos = p.from === 'hub' ? { x: 0, y: 0 } : COORDS_BY_ID[p.from];
    const toPos = p.to === 'hub' ? { x: 0, y: 0 } : COORDS_BY_ID[p.to];
    const stCoord = COORDS_BY_ID[p.station];
    const color = p.isError ? '#ef4444' : stCoord?.meta.accent ?? '#3b82f6';

    // If originating from 'you' toward 'hub', also ripple the 'you' station immediately
    if (p.from !== 'hub') {
      this.spawnSonarRipple(p.from, color, startAtPerf);
    }

    this.flyingPulses.push({
      id: p.id,
      station: p.station,
      fromX: fromPos.x,
      fromY: fromPos.y,
      toX: toPos.x,
      toY: toPos.y,
      targetX: stCoord.x,
      targetY: stCoord.y,
      color,
      multiplier: p.multiplier,
      startedAt: startAtPerf,
      durationMs,
    });
  }

  private spawnSonarRipple(station: StationId, color: string, startAtPerf: number): void {
    const pos = COORDS_BY_ID[station];
    this.ripples.push({
      id: `rip1_${station}_${startAtPerf}`,
      x: pos.x,
      y: pos.y,
      color,
      startedAt: startAtPerf,
      durationMs: 1450,
    });
    this.ripples.push({
      id: `rip2_${station}_${startAtPerf}`,
      x: pos.x,
      y: pos.y,
      color,
      startedAt: startAtPerf + 220,
      durationMs: 1450,
    });
  }

  private renderAll(): void {
    this.renderChromeText();
    this.renderReplayBar();
    this.renderSessionsDropdown();
    this.renderHubAndMetrics();
    this.renderStations();
    this.renderActiveSatellitesBar(Date.now());
    this.renderStationInspector();
    this.renderTrail();
    this.renderFeed();
    if (this.activeDrawerItem) {
      const updated = this.snapshot?.recentFeed.find((f) => f.id === this.activeDrawerItem?.id);
      if (updated) this.activeDrawerItem = updated;
      this.renderDetailDrawer();
    }
  }

  private renderChromeText(): void {
    const t = I18N[this.prefs.lang];
    const sweepOn = this.prefs.sweepEnabled !== false;
    this.btnSweep.textContent = sweepOn ? t.sweepOn : t.sweepOff;
    this.btnSweep.classList.toggle('is-active', sweepOn);

    this.btnReplay.textContent = this.replayActive ? `● ${this.replaySpeed}×` : t.replayBtn;
    this.btnReplay.classList.toggle('is-replay', this.replayActive);

    this.btnLang.textContent = this.prefs.lang.toUpperCase();
    this.btnBudget.textContent = this.prefs.tokenBudget === 1000000 ? '1M' : '200k';
    this.btnReset.textContent = t.reset;
    this.layerHub.setAttribute('title', t.hubHint);

    if (this.replayActive) {
      this.statusPill.setAttribute('data-status', 'replay');
      this.statusText.textContent = `${t.status.replay} ${this.replaySpeed}×`;
    } else {
      const statusKey = this.snapshot?.status ?? 'idle';
      this.statusPill.setAttribute('data-status', statusKey);
      this.statusText.textContent = t.status[statusKey];
    }

    this.lblInput.textContent = t.input;
    this.lblCache.textContent = t.cached;
    this.lblOutput.textContent = t.output;
    this.lblSteps.textContent = t.steps;
    this.inspLblCalls.textContent = t.calls;
    this.inspLblAvg.textContent = t.avgTime;
    this.inspLblTotal.textContent = t.totalTime;
    this.inspLblErrors.textContent = t.errors;
    this.feedTitle.textContent = t.recentActivity;
    this.privacyFooter.textContent = t.privacy;

    for (const st of STATIONS) {
      const refs = this.stationNodes.get(st.id);
      if (refs) {
        refs.titleText.textContent = st.label[this.prefs.lang];
      }
    }
  }

  private renderSessionsDropdown(): void {
    const t = I18N[this.prefs.lang];
    const sessions = this.snapshot?.sessions ?? [];
    const currentVal = this.selectedConversationId;

    const optionsHtml = [
      `<option value="">${t.autoSession}</option>`,
      ...sessions.map((s) => {
        const shortId = s.conversationId.slice(0, 8);
        const isCurrent =
          this.snapshot?.activeConversationId === s.conversationId && !currentVal ? ' ●' : '';
        const selected = currentVal === s.conversationId ? ' selected' : '';
        return `<option value="${s.conversationId}"${selected}>${s.workspaceName} · ${shortId}${isCurrent}</option>`;
      }),
    ].join('');

    if (this.sessionSelect.innerHTML !== optionsHtml) {
      this.sessionSelect.innerHTML = optionsHtml;
      this.sessionSelect.value = currentVal;
    }
  }

  private renderHubAndMetrics(): void {
    const ctx = this.snapshot?.context;
    const total = ctx?.totalContextTokens ?? 0;
    const budget = this.prefs.tokenBudget;
    const ratio = Math.min(1, total / budget);
    const pct = Math.round((total / budget) * 100);

    const offset = RING_CIRCUMFERENCE * (1 - ratio);
    this.hubRingProgress.setAttribute('stroke-dashoffset', offset.toFixed(2));

    let ringColor = 'var(--accent-ok)';
    if (pct >= 90) {
      ringColor = 'var(--accent-err)';
    } else if (pct >= 70) {
      ringColor = 'var(--accent-warn)';
    }
    this.hubRingProgress.setAttribute('stroke', ringColor);

    this.hubPctText.textContent = `${pct}%`;
    this.hubTokensText.textContent = `${formatCompactTokens(total)} / ${budget === 1000000 ? '1M' : '200k'}`;
    this.hubModelText.textContent = shortenModelName(ctx?.model ?? 'auto');

    this.valInput.textContent = formatCompactTokens(ctx?.inputTokens ?? 0);
    this.valCache.textContent = formatCompactTokens(ctx?.cacheReadTokens ?? 0);
    this.valOutput.textContent = formatCompactTokens(ctx?.outputTokens ?? 0);
    this.valSteps.textContent = String(ctx?.stepCount ?? 0);

    // Actionable /compact saturation advisory banner at >= 75%
    if (pct >= 75) {
      const t = I18N[this.prefs.lang];
      const cachePct = total > 0 ? Math.round(((ctx?.cacheReadTokens ?? 0) / total) * 100) : 0;
      this.compactBanner.style.display = 'flex';
      this.compactBanner.setAttribute('data-level', pct >= 90 ? 'critical' : 'warn');
      this.compactBannerText.innerHTML =
        pct >= 90 ? t.compactCrit(pct, cachePct) : t.compactWarn(pct, cachePct);
    } else {
      this.compactBanner.style.display = 'none';
    }
  }

  private renderStationInspector(): void {
    if (!this.selectedStationFilter) {
      this.stationInspector.style.display = 'none';
      return;
    }
    const meta = COORDS_BY_ID[this.selectedStationFilter].meta;
    const state = this.snapshot?.stations[this.selectedStationFilter];
    this.stationInspector.style.display = 'flex';
    this.inspDot.style.background = meta.accent;
    this.inspTitle.textContent = meta.label[this.prefs.lang];
    this.inspSub.textContent = meta.subtitle[this.prefs.lang];

    const count = state?.count ?? 0;
    const totalMs = state?.totalDurationMs ?? 0;
    const durCount = state?.completedDurationCount ?? 0;
    const avgMs = durCount > 0 ? totalMs / durCount : 0;
    const errors = state?.errorCount ?? 0;

    this.inspValCalls.textContent = String(count);
    this.inspValAvg.textContent = durCount > 0 ? formatDuration(avgMs) : '—';
    this.inspValTotal.textContent = totalMs > 0 ? formatDuration(totalMs) : '—';
    this.inspValErrors.textContent = String(errors);
    this.inspValErrors.style.color = errors > 0 ? 'var(--accent-err)' : 'var(--text-primary)';

    // Render identified subagent satellites roster when inspecting Agents or Browser
    if (this.selectedStationFilter === 'agents' || this.selectedStationFilter === 'browser') {
      const t = I18N[this.prefs.lang];
      const targetSt = this.selectedStationFilter;
      const nowEpoch = Date.now();
      const activeList = (this.snapshot?.orbitingSubagents ?? []).filter(
        (s) => (s.station ?? 'agents') === targetSt,
      );
      const recentList = (this.snapshot?.recentSubagents ?? []).filter(
        (s) => (s.station ?? 'agents') === targetSt,
      );
      const mergedMap = new Map<string, SubagentOrbitItem>();
      for (const item of activeList) {
        mergedMap.set(item.callId, { ...item, status: 'running' });
      }
      for (const item of recentList) {
        if (!mergedMap.has(item.callId)) {
          mergedMap.set(item.callId, item);
        }
      }
      const satellites = Array.from(mergedMap.values()).slice(0, 6);
      if (satellites.length > 0) {
        this.inspSatellites.style.display = 'flex';
        this.inspSatTitle.textContent = t.satellitesTitle;
        this.inspSatList.innerHTML = satellites
          .map((sat) => {
            const kind = sat.subagentType ?? (targetSt === 'browser' ? 'browser' : 'custom');
            const color = SUBAGENT_COLORS[kind] ?? '#f97316';
            const safeRole = sat.role
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
            const isRunning = sat.status === 'running' || activeList.some((a) => a.callId === sat.callId);
            const elapsedStr = isRunning
              ? `${t.satRunning} · ${Math.max(0, Math.round((nowEpoch - sat.startedAt) / 1000))}s`
              : sat.status === 'error'
                ? `${t.satErr}${sat.durationMs ? ` · ${formatDuration(sat.durationMs)}` : ''}`
                : `${t.satDone}${sat.durationMs ? ` · ${formatDuration(sat.durationMs)}` : ''}`;
            return `<div class="insp-sat-row">
              <div class="insp-sat-left">
                <span class="sat-dot" style="background:${color};box-shadow:0 0 6px ${color}"></span>
                <span class="sat-kind" style="color:${color}">${kind}</span>
                <span class="sat-role">${safeRole}</span>
              </div>
              <span class="sat-time">${elapsedStr}</span>
            </div>`;
          })
          .join('');
      } else {
        this.inspSatellites.style.display = 'none';
      }
    } else {
      this.inspSatellites.style.display = 'none';
    }
  }

  private renderActiveSatellitesBar(nowEpoch: number): void {
    const orbits = this.snapshot?.orbitingSubagents ?? [];
    if (orbits.length === 0 || this.replayActive) {
      this.activeSatellitesBar.style.display = 'none';
      return;
    }
    this.activeSatellitesBar.style.display = 'flex';
    this.activeSatellitesBar.innerHTML = orbits
      .map((sat) => {
        const station = sat.station ?? 'agents';
        const kind = sat.subagentType ?? (station === 'browser' ? 'browser' : 'custom');
        const color = SUBAGENT_COLORS[kind] ?? '#f97316';
        const secs = Math.max(0, Math.round((nowEpoch - sat.startedAt) / 1000));
        const safeRole = sat.role
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `<span class="sat-pill" data-sat-station="${station}" title="[${kind}] ${safeRole} (${secs}s)">
          <span class="sat-dot" style="background:${color};box-shadow:0 0 6px ${color}"></span>
          <span class="sat-kind" style="color:${color}">${kind}</span>
          <span class="sat-role">${safeRole}</span>
          <span class="sat-time">${secs}s</span>
        </span>`;
      })
      .join('');
  }

  private renderStations(): void {
    const snap = this.snapshot;
    for (const st of STATIONS) {
      const refs = this.stationNodes.get(st.id);
      const spoke = this.spokeLines.get(st.id);
      if (!refs || !spoke) continue;

      const state = snap?.stations[st.id];
      const count = state?.count ?? 0;
      const activeCount = state?.activeCount ?? 0;
      const hasError = state?.hasError ?? false;
      const isSelected = this.selectedStationFilter === st.id;

      const width = count === 0 ? 1.2 : Math.min(5.4, 1.45 + Math.log2(count + 1) * 0.85);
      spoke.setAttribute('stroke-width', width.toFixed(2));
      spoke.setAttribute(
        'stroke',
        hasError
          ? 'var(--accent-err)'
          : activeCount > 0 || isSelected
            ? st.accent
            : count > 0
              ? `${st.accent}77`
              : 'var(--radar-spoke-idle)',
      );

      refs.circle.setAttribute('stroke', hasError ? 'var(--accent-err)' : st.accent);
      refs.circle.setAttribute(
        'stroke-width',
        isSelected || activeCount > 0 ? '2.7' : count > 0 ? '2.0' : '1.4',
      );
      refs.group.setAttribute(
        'opacity',
        this.selectedStationFilter && !isSelected ? '0.45' : '1',
      );

      refs.errorRing.setAttribute('opacity', hasError ? '0.9' : '0');
      refs.activeSpin.setAttribute('opacity', activeCount > 0 ? '0.95' : '0');

      const shortSub = state?.lastLabel ? state.lastLabel.slice(0, 16) : '';
      refs.subText.textContent = shortSub;

      if (count > 0) {
        const text = count > 99 ? '99+' : String(count);
        refs.badgeText.textContent = text;
        const w = text.length >= 3 ? 24 : 18;
        refs.badgeRect.setAttribute('width', String(w));
        refs.badgeRect.setAttribute('x', String(-w / 2));
        refs.badgeGroup.setAttribute('opacity', '1');
      } else {
        refs.badgeGroup.setAttribute('opacity', '0');
      }
    }
  }

  private renderTrail(): void {
    const trail = this.snapshot?.trail ?? [];
    if (trail.length < 2) {
      this.trailPath.setAttribute('d', '');
      return;
    }
    const pts = trail.map((id) => COORDS_BY_ID[id]);
    let d = `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1]!;
      const curr = pts[i]!;
      const cx = ((prev.x + curr.x) / 2) * 0.62;
      const cy = ((prev.y + curr.y) / 2) * 0.62;
      d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
    this.trailPath.setAttribute('d', d);
  }

  private renderFeed(): void {
    const t = I18N[this.prefs.lang];
    const items = this.snapshot?.recentFeed ?? [];
    const now = this.snapshot?.serverTime ?? Date.now();

    if (this.selectedStationFilter) {
      const stMeta = COORDS_BY_ID[this.selectedStationFilter].meta;
      this.filterChip.style.display = 'inline-flex';
      this.filterChip.textContent = `${stMeta.label[this.prefs.lang]} ✕`;
    } else {
      this.filterChip.style.display = 'none';
    }

    const filtered = this.selectedStationFilter
      ? items.filter((item) => item.station === this.selectedStationFilter)
      : items;

    if (filtered.length === 0) {
      this.feedList.innerHTML = `<div class="empty-feed">${t.waiting}</div>`;
      return;
    }

    this.feedList.innerHTML = filtered
      .map((item) => {
        const meta = COORDS_BY_ID[item.station].meta;
        const multHtml =
          item.multiplier && item.multiplier > 1
            ? `<span class="mult-badge">×${item.multiplier}</span>`
            : '';
        const durHtml =
          item.durationMs && item.durationMs > 0
            ? `<span class="dur-badge${item.durationMs >= 2500 ? ' is-slow' : ''}">${formatDuration(item.durationMs)}</span>`
            : '';
        const errClass = item.isError ? ' is-error' : '';
        const safeLabel = item.label
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        const safeId = item.id.replace(/"/g, '');
        return `<div class="feed-row${errClass}" data-feed-id="${safeId}">
          <div class="feed-left">
            <span class="station-tag" style="background:${item.isError ? '#ef4444' : meta.accent}">${meta.label[this.prefs.lang]}</span>
            <span class="feed-label">${safeLabel}</span>
            ${multHtml}
          </div>
          <div class="feed-right">
            ${durHtml}
            <span class="feed-time">${formatRelativeTime(item.ts, now)}</span>
            <span class="feed-chevron">›</span>
          </div>
        </div>`;
      })
      .join('');
  }

  private animateFrame(nowPerf: number): void {
    const dtSec = Math.min(0.1, Math.max(0.001, (nowPerf - this.lastFramePerf) / 1000));
    this.lastFramePerf = nowPerf;

    const status = this.snapshot?.status ?? 'idle';
    const sweepOn = this.prefs.sweepEnabled !== false;

    // 1. Azimuthal Radar Sweep & Phosphor Blip Resonance
    if (sweepOn) {
      this.sweepGroup.setAttribute('opacity', '1');
      const degPerSec =
        status === 'thinking' || status === 'running_tools'
          ? 112
          : status === 'background_busy'
            ? 68
            : 34;
      this.sweepAngleDeg = (this.sweepAngleDeg + dtSec * degPerSec) % 360;
      this.sweepGroup.setAttribute('transform', `rotate(${this.sweepAngleDeg.toFixed(2)})`);

      const sweepColor =
        status === 'error'
          ? '#ef4444'
          : status === 'thinking'
            ? '#8b5cf6'
            : '#10b981';
      this.sweepLeadLine.setAttribute('stroke', sweepColor);
      for (const slice of this.sweepSlices) {
        slice.setAttribute('fill', sweepColor);
      }

      // Phosphor afterglow on stations swept by the rotating radar beam
      for (const st of STATIONS) {
        const refs = this.stationNodes.get(st.id);
        if (!refs) continue;
        const stState = this.snapshot?.stations[st.id];
        const count = stState?.count ?? 0;
        const activeCount = stState?.activeCount ?? 0;
        const hasError = stState?.hasError ?? false;

        if (count > 0 || activeCount > 0 || hasError) {
          const behind = degreesBehindSweep(this.sweepAngleDeg, st.angleDeg);
          if (behind <= 62) {
            const intensity = Math.exp(-behind / 22) * (activeCount > 0 ? 0.55 : 0.34);
            refs.phosphorHalo.setAttribute('opacity', intensity.toFixed(3));
            const pulseR = NODE_RADIUS + 4 + Math.exp(-behind / 18) * 4.5;
            refs.phosphorHalo.setAttribute('r', pulseR.toFixed(2));
          } else {
            refs.phosphorHalo.setAttribute('opacity', '0');
          }
        } else {
          refs.phosphorHalo.setAttribute('opacity', '0');
        }
      }
    } else {
      this.sweepGroup.setAttribute('opacity', '0');
      for (const st of STATIONS) {
        this.stationNodes.get(st.id)?.phosphorHalo.setAttribute('opacity', '0');
      }
    }

    // 2. Continuous directional flow along the active Route Trail
    if (this.trailPath.getAttribute('d')) {
      const trailSpeed = status === 'idle' ? 14 : 34;
      this.trailDashOffset = (this.trailDashOffset - dtSec * trailSpeed) % 110;
      this.trailPath.setAttribute('stroke-dashoffset', this.trailDashOffset.toFixed(1));
    }

    // 3. Breathing Central Hub Halo while Thinking / Active
    if (status === 'thinking' || status === 'running_tools') {
      const breath = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(nowPerf / 260));
      const haloR = RING_RADIUS + 3 + 3.5 * (0.5 + 0.5 * Math.sin(nowPerf / 260));
      this.hubPulseHalo.setAttribute('opacity', breath.toFixed(2));
      this.hubPulseHalo.setAttribute('r', haloR.toFixed(1));
      this.hubPulseHalo.setAttribute(
        'stroke',
        status === 'thinking' ? '#8b5cf6' : '#10b981',
      );
    } else {
      this.hubPulseHalo.setAttribute('opacity', '0');
    }

    // 4. Spin active station clock arcs
    const angle = ((nowPerf / 1000) * 260) % 360;
    for (const st of STATIONS) {
      const refs = this.stationNodes.get(st.id);
      if (!refs) continue;
      if ((this.snapshot?.stations[st.id]?.activeCount ?? 0) > 0) {
        refs.activeSpin.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
      }
    }

    // 5. Orbit identified subagent satellites around Agents and Browser stations (with live runtime & tooltip)
    const nowEpoch = Date.now();
    const allOrbits = this.replayActive ? [] : (this.snapshot?.orbitingSubagents ?? []);
    const activeOrbitKeys = new Set<string>();

    const orbitsByStation: Record<'agents' | 'browser', SubagentOrbitItem[]> = {
      agents: [],
      browser: [],
    };
    for (const orb of allOrbits) {
      const targetSt: 'agents' | 'browser' = orb.station === 'browser' ? 'browser' : 'agents';
      orbitsByStation[targetSt].push(orb);
    }

    for (const targetSt of ['agents', 'browser'] as const) {
      const stRefs = this.stationNodes.get(targetSt);
      if (!stRefs) continue;
      const list = orbitsByStation[targetSt];
      for (let i = 0; i < list.length; i++) {
        const orb = list[i]!;
        const key = `${targetSt}:${orb.callId}`;
        activeOrbitKeys.add(key);
        const kind = orb.subagentType ?? (targetSt === 'browser' ? 'browser' : 'custom');
        const color = SUBAGENT_COLORS[kind] ?? '#f97316';
        const elapsedSec = Math.max(0, Math.round((nowEpoch - orb.startedAt) / 1000));

        let dom = this.satelliteDomMap.get(key);
        if (!dom) {
          const group = svgEl('g', { class: 'satellite-node' });
          const titleEl = svgEl('title');
          const halo = svgEl('circle', {
            cx: 0,
            cy: 0,
            r: 6.2,
            fill: color,
            opacity: 0.25,
            filter: 'url(#glow-soft)',
          });
          const dot = svgEl('circle', {
            cx: 0,
            cy: 0,
            r: 3.7,
            fill: color,
            stroke: '#ffffff',
            'stroke-width': 0.9,
          });
          const timerText = svgEl('text', {
            class: 'satellite-timer-text',
            x: 6,
            y: 2.5,
          });
          group.appendChild(titleEl);
          group.appendChild(halo);
          group.appendChild(dot);
          group.appendChild(timerText);
          stRefs.orbitsGroup.appendChild(group);
          dom = {
            station: targetSt,
            group,
            halo,
            dot,
            timerText,
            titleEl,
            lastSec: -1,
          };
          this.satelliteDomMap.set(key, dom);
        }

        const speed = 1.65 + (i % 3) * 0.32;
        const phase = (i * (Math.PI * 2)) / Math.max(1, list.length);
        const theta = (nowPerf / 1000) * speed + phase;
        const orbitR = NODE_RADIUS + 9.5 + (i >= 3 ? 6 : 0);
        const ox = Math.cos(theta) * orbitR;
        const oy = Math.sin(theta) * orbitR;
        dom.group.setAttribute('transform', `translate(${ox.toFixed(1)}, ${oy.toFixed(1)})`);

        if (dom.lastSec !== elapsedSec) {
          dom.lastSec = elapsedSec;
          dom.timerText.textContent = `${elapsedSec}s`;
          dom.titleEl.textContent = `[${kind}] ${orb.role} · ${elapsedSec}s`;
        }
      }
    }

    // Remove DOM nodes for satellites that finished orbiting
    for (const [key, dom] of this.satelliteDomMap.entries()) {
      if (!activeOrbitKeys.has(key)) {
        dom.group.remove();
        this.satelliteDomMap.delete(key);
      }
    }

    // Tick active satellite timer bar & open station inspector once per second while satellites orbit
    const currEpochSec = Math.floor(nowEpoch / 1000);
    if (allOrbits.length > 0 && currEpochSec !== this.lastSatelliteBarSecond) {
      this.lastSatelliteBarSecond = currEpochSec;
      this.renderActiveSatellitesBar(nowEpoch);
      if (this.selectedStationFilter === 'agents' || this.selectedStationFilter === 'browser') {
        this.renderStationInspector();
      }
    }

    // 6. Animate flying vector signal packets along spokes -> trigger Sonar Ripples on arrival
    this.layerPulses.innerHTML = '';
    const remainingPulses: FlyingPulse[] = [];
    for (const p of this.flyingPulses) {
      if (nowPerf < p.startedAt) {
        remainingPulses.push(p);
        continue;
      }
      const progress = (nowPerf - p.startedAt) / p.durationMs;
      if (progress >= 0.92 && !p.rippleSpawned) {
        p.rippleSpawned = true;
        if (p.toX !== 0 || p.toY !== 0) {
          this.spawnSonarRipple(p.station, p.color, nowPerf);
        }
      }
      if (progress >= 1) continue;
      remainingPulses.push(p);

      const eased = 1 - Math.pow(1 - progress, 2.6);
      const x = p.fromX + (p.toX - p.fromX) * eased;
      const y = p.fromY + (p.toY - p.fromY) * eased;
      const tailProgress = Math.max(0, eased - 0.22);
      const tx = p.fromX + (p.toX - p.fromX) * tailProgress;
      const ty = p.fromY + (p.toY - p.fromY) * tailProgress;

      this.layerPulses.appendChild(
        svgEl('line', {
          x1: tx.toFixed(1),
          y1: ty.toFixed(1),
          x2: x.toFixed(1),
          y2: y.toFixed(1),
          stroke: p.color,
          'stroke-width': 3.4,
          'stroke-linecap': 'round',
          opacity: (1 - progress * 0.3).toFixed(2),
        }),
      );
      this.layerPulses.appendChild(
        svgEl('circle', {
          cx: x.toFixed(1),
          cy: y.toFixed(1),
          r: 4.8,
          fill: p.color,
          filter: 'url(#glow-soft)',
        }),
      );

      if (p.multiplier > 1) {
        const multTxt = svgEl('text', {
          x: (x + 8).toFixed(1),
          y: (y - 6).toFixed(1),
          fill: p.color,
          'font-size': '9.5px',
          'font-weight': '700',
        });
        multTxt.textContent = `×${p.multiplier}`;
        this.layerPulses.appendChild(multTxt);
      }
    }
    this.flyingPulses = remainingPulses;

    // 7. Animate Target-Lock Sonar Ripples at destination stations
    this.layerRipples.innerHTML = '';
    const remainingRipples: SonarRipple[] = [];
    for (const rp of this.ripples) {
      if (nowPerf < rp.startedAt) {
        remainingRipples.push(rp);
        continue;
      }
      const progress = (nowPerf - rp.startedAt) / rp.durationMs;
      if (progress >= 1) continue;
      remainingRipples.push(rp);

      const eased = 1 - Math.pow(1 - progress, 2.2);
      const r = NODE_RADIUS + eased * 19;
      const alpha = (1 - progress) * 0.65;
      this.layerRipples.appendChild(
        svgEl('circle', {
          cx: rp.x.toFixed(1),
          cy: rp.y.toFixed(1),
          r: r.toFixed(1),
          fill: 'none',
          stroke: rp.color,
          'stroke-width': (2.1 - progress * 1.1).toFixed(2),
          opacity: alpha.toFixed(2),
        }),
      );
    }
    this.ripples = remainingRipples;

    // 8. Animate expanding completion / manual ping wave rings
    this.layerWaves.innerHTML = '';
    const remainingWaves: CompletionWave[] = [];
    for (const w of this.waves) {
      const progress = (nowPerf - w.startedAt) / w.durationMs;
      if (progress >= 1) continue;
      remainingWaves.push(w);
      const r = HUB_RADIUS + (DIAL_OUTER_RADIUS - HUB_RADIUS) * progress;
      const alpha = (1 - progress) * 0.52;
      this.layerWaves.appendChild(
        svgEl('circle', {
          cx: 0,
          cy: 0,
          r: r.toFixed(1),
          fill: 'none',
          stroke: w.color,
          'stroke-width': 1.9,
          opacity: alpha.toFixed(2),
        }),
      );
    }
    this.waves = remainingWaves;

    requestAnimationFrame((t) => this.animateFrame(t));
  }
}

const ui = new AgentRadarUI();
void ui.init();
