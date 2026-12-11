import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import {
  STATIONS,
  type RadarPrefs,
  type RadarStateSnapshot,
  type StationId,
  type StationMeta,
} from '../shared/stations.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STATION_RADIUS = 152;
const NODE_RADIUS = 21;
const HUB_RADIUS = 40;
const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const I18N = {
  en: {
    autoSession: 'Auto (Latest Active Session)',
    reset: 'Reset',
    input: 'Input',
    cached: 'Cached',
    output: 'Output',
    steps: 'Steps',
    recentActivity: 'Recent Activity',
    waiting: 'Waiting for agent activity…',
    privacy: '100% Local · Zero Network · Name-Only Telemetry',
    clearFilter: 'All',
    status: {
      idle: 'Idle',
      thinking: 'Thinking',
      running_tools: 'Active',
      background_busy: 'Background',
      error: 'Error',
    },
  },
  pt: {
    autoSession: 'Auto (Sessão Mais Recente)',
    reset: 'Limpar',
    input: 'Entrada',
    cached: 'Cache',
    output: 'Saída',
    steps: 'Passos',
    recentActivity: 'Atividade Recente',
    waiting: 'Aguardando atividade do agente…',
    privacy: '100% Local · Sem Rede · Telemetria Sanitizada',
    clearFilter: 'Todas',
    status: {
      idle: 'Ocioso',
      thinking: 'Pensando',
      running_tools: 'Ativo',
      background_busy: 'Background',
      error: 'Erro',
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
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  multiplier: number;
  startedAt: number;
  durationMs: number;
}

interface CompletionWave {
  id: string;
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

function stationCoords(meta: StationMeta): { x: number; y: number } {
  const rad = (meta.angleDeg * Math.PI) / 180;
  return {
    x: Math.cos(rad) * STATION_RADIUS,
    y: Math.sin(rad) * STATION_RADIUS,
  };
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

function formatRelativeTime(ts: number, now: number): string {
  const diffSec = Math.max(0, Math.round((now - ts) / 1000));
  if (diffSec < 2) return 'now';
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  return `${Math.floor(diffMin / 60)}h`;
}

class AgentRadarUI {
  private readonly app = new App({ name: 'Agent Radar', version: '0.1.0' }, {});
  private connected = false;
  private snapshot: RadarStateSnapshot | null = null;
  private prefs: RadarPrefs = { lang: 'en', tokenBudget: 200000 };
  private userInitializedLang = false;
  private selectedConversationId = '';
  private selectedStationFilter: StationId | null = null;

  private seenPulseIds = new Set<string>();
  private initialSeedDone = false;
  private lastSeenCompletionTs = 0;

  private flyingPulses: FlyingPulse[] = [];
  private waves: CompletionWave[] = [];
  private pollTimer: number | null = null;
  private pollInFlight = false;

  // DOM Elements
  private readonly layerGrid = document.getElementById('layer-grid')!;
  private readonly layerTrail = document.getElementById('layer-trail')!;
  private readonly layerSpokes = document.getElementById('layer-spokes')!;
  private readonly layerWaves = document.getElementById('layer-waves')!;
  private readonly layerPulses = document.getElementById('layer-pulses')!;
  private readonly layerStations = document.getElementById('layer-stations')!;
  private readonly layerHub = document.getElementById('layer-hub')!;

  private readonly statusPill = document.getElementById('status-pill')!;
  private readonly statusText = document.getElementById('status-text')!;
  private readonly btnBudget = document.getElementById('btn-budget') as HTMLButtonElement;
  private readonly btnLang = document.getElementById('btn-lang') as HTMLButtonElement;
  private readonly btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
  private readonly sessionSelect = document.getElementById('session-select') as HTMLSelectElement;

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

  // Persistent SVG refs for smooth 60fps animation without DOM thrashing
  private spokeLines = new Map<StationId, SVGLineElement>();
  private stationNodes = new Map<
    StationId,
    {
      group: SVGGElement;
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

    // Register MCP App handlers BEFORE connect() so no initial notification is missed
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

      // Start immediate state fetch + adaptive polling
      await this.pollState();
      this.scheduleNextPoll();
    } catch {
      // Standalone preview fallback
      this.renderChromeText();
    }
  }

  private buildStaticSvgScene(): void {
    // 1. Radar concentric guide rings
    for (const r of [64, 108, STATION_RADIUS]) {
      this.layerGrid.appendChild(
        svgEl('circle', {
          cx: 0,
          cy: 0,
          r,
          fill: 'none',
          stroke: 'var(--radar-grid)',
          'stroke-width': r === STATION_RADIUS ? 1.1 : 0.8,
          'stroke-dasharray': r === STATION_RADIUS ? 'none' : '3 4',
        }),
      );
    }

    // 2. Route trail path
    this.trailPath = svgEl('path', {
      d: '',
      fill: 'none',
      stroke: 'var(--accent-info)',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-dasharray': '4 3',
      opacity: 0.48,
    });
    this.layerTrail.appendChild(this.trailPath);

    // 3. Spokes & 10 Stations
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
        this.renderStations();
        this.renderFeed();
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
        'stroke-width': 2.2,
        'stroke-linecap': 'round',
        'stroke-dasharray': '22 130',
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

      // Position text outside the ring radially so labels never collide with spokes
      const labelYOffset = y < -110 ? -NODE_RADIUS - 15 : NODE_RADIUS + 14;
      const subYOffset = y < -110 ? -NODE_RADIUS - 4 : NODE_RADIUS + 25;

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

      // Count badge on top-right corner of station circle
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

    // 4. Central Hub + Context Saturation Ring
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

    this.layerHub.appendChild(ringTrack);
    this.layerHub.appendChild(this.hubRingProgress);
    this.layerHub.appendChild(hubCore);
    this.layerHub.appendChild(this.hubPctText);
    this.layerHub.appendChild(this.hubTokensText);
    this.layerHub.appendChild(this.hubModelText);
  }

  private bindControls(): void {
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
      this.selectedConversationId = this.sessionSelect.value;
      this.seenPulseIds.clear();
      this.initialSeedDone = false;
      await this.pollState();
    });

    this.filterChip.addEventListener('click', () => {
      this.selectedStationFilter = null;
      this.renderStations();
      this.renderFeed();
    });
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
    const intervalMs = active ? 600 : 1600;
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

  private applySnapshot(snap: RadarStateSnapshot): void {
    const prevConvId = this.snapshot?.activeConversationId;
    if (prevConvId && prevConvId !== snap.activeConversationId) {
      this.seenPulseIds.clear();
      this.initialSeedDone = false;
    }

    this.snapshot = snap;
    if (snap.prefs) {
      this.prefs = snap.prefs;
      this.userInitializedLang = true;
    }

    const nowPerf = performance.now();

    // Enqueue flying pulses for newly observed events
    if (!this.initialSeedDone) {
      for (const p of snap.latestPulses) {
        this.seenPulseIds.add(p.id);
      }
      // Animate the most recent pulse on initial open if recent (<10s)
      const latest = snap.latestPulses[snap.latestPulses.length - 1];
      if (latest && snap.serverTime - latest.ts < 10_000) {
        this.spawnPulse(latest, nowPerf);
      }
      this.lastSeenCompletionTs = snap.lastCompletionTs;
      this.initialSeedDone = true;
    } else {
      let delayOffset = 0;
      for (const p of snap.latestPulses) {
        if (!this.seenPulseIds.has(p.id)) {
          this.seenPulseIds.add(p.id);
          this.spawnPulse(p, nowPerf + delayOffset);
          delayOffset += 95;
        }
      }
      if (snap.lastCompletionTs > 0 && snap.lastCompletionTs !== this.lastSeenCompletionTs) {
        this.lastSeenCompletionTs = snap.lastCompletionTs;
        this.waves.push({
          id: `wave_${snap.lastCompletionTs}`,
          startedAt: nowPerf,
          durationMs: 1250,
        });
      }
    }

    this.renderAll();
  }

  private spawnPulse(
    p: RadarStateSnapshot['latestPulses'][number],
    startAtPerf: number,
  ): void {
    const fromPos = p.from === 'hub' ? { x: 0, y: 0 } : COORDS_BY_ID[p.from];
    const toPos = p.to === 'hub' ? { x: 0, y: 0 } : COORDS_BY_ID[p.to];
    const stMeta = COORDS_BY_ID[p.station]?.meta;
    this.flyingPulses.push({
      id: p.id,
      fromX: fromPos.x,
      fromY: fromPos.y,
      toX: toPos.x,
      toY: toPos.y,
      color: p.isError ? '#ef4444' : stMeta?.accent ?? '#3b82f6',
      multiplier: p.multiplier,
      startedAt: startAtPerf,
      durationMs: 680,
    });
  }

  private renderAll(): void {
    this.renderChromeText();
    this.renderSessionsDropdown();
    this.renderHubAndMetrics();
    this.renderStations();
    this.renderTrail();
    this.renderFeed();
  }

  private renderChromeText(): void {
    const t = I18N[this.prefs.lang];
    this.btnLang.textContent = this.prefs.lang.toUpperCase();
    this.btnBudget.textContent = this.prefs.tokenBudget === 1000000 ? '1M' : '200k';
    this.btnReset.textContent = t.reset;

    const statusKey = this.snapshot?.status ?? 'idle';
    this.statusPill.setAttribute('data-status', statusKey);
    this.statusText.textContent = t.status[statusKey];

    this.lblInput.textContent = t.input;
    this.lblCache.textContent = t.cached;
    this.lblOutput.textContent = t.output;
    this.lblSteps.textContent = t.steps;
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

      // Spoke thickness grows logarithmically with station usage frequency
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

      refs.circle.setAttribute(
        'stroke',
        hasError ? 'var(--accent-err)' : st.accent,
      );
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

      // Sublabel shows short last sanitized action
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
      // Slight inward curve toward the hub for an organic transit-map route line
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
        const errClass = item.isError ? ' is-error' : '';
        const safeLabel = item.label
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `<div class="feed-row${errClass}">
          <div class="feed-left">
            <span class="station-tag" style="background:${item.isError ? '#ef4444' : meta.accent}">${meta.label[this.prefs.lang]}</span>
            <span class="feed-label">${safeLabel}</span>
            ${multHtml}
          </div>
          <span class="feed-time">${formatRelativeTime(item.ts, now)}</span>
        </div>`;
      })
      .join('');
  }

  private animateFrame(nowPerf: number): void {
    // 1. Spin active station clock arcs
    const angle = ((nowPerf / 1000) * 260) % 360;
    for (const st of STATIONS) {
      const refs = this.stationNodes.get(st.id);
      if (!refs) continue;
      if ((this.snapshot?.stations[st.id]?.activeCount ?? 0) > 0) {
        refs.activeSpin.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
      }
    }

    // 2. Orbit active subagent dots around the Agents station
    const agentsRefs = this.stationNodes.get('agents');
    if (agentsRefs) {
      const orbits = this.snapshot?.orbitingSubagents ?? [];
      agentsRefs.orbitsGroup.innerHTML = '';
      for (let i = 0; i < orbits.length; i++) {
        const speed = 1.9 + (i % 3) * 0.35;
        const phase = (i * (Math.PI * 2)) / Math.max(1, orbits.length);
        const theta = (nowPerf / 1000) * speed + phase;
        const orbitR = NODE_RADIUS + 8.5;
        const ox = Math.cos(theta) * orbitR;
        const oy = Math.sin(theta) * orbitR;
        agentsRefs.orbitsGroup.appendChild(
          svgEl('circle', {
            cx: ox.toFixed(1),
            cy: oy.toFixed(1),
            r: 3.4,
            fill: '#f97316',
            filter: 'url(#glow-soft)',
          }),
        );
      }
    }

    // 3. Animate flying pulses along spokes
    this.layerPulses.innerHTML = '';
    const remainingPulses: FlyingPulse[] = [];
    for (const p of this.flyingPulses) {
      if (nowPerf < p.startedAt) {
        remainingPulses.push(p);
        continue;
      }
      const progress = (nowPerf - p.startedAt) / p.durationMs;
      if (progress >= 1) continue;
      remainingPulses.push(p);

      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const x = p.fromX + (p.toX - p.fromX) * eased;
      const y = p.fromY + (p.toY - p.fromY) * eased;
      const tailProgress = Math.max(0, eased - 0.14);
      const tx = p.fromX + (p.toX - p.fromX) * tailProgress;
      const ty = p.fromY + (p.toY - p.fromY) * tailProgress;

      this.layerPulses.appendChild(
        svgEl('line', {
          x1: tx.toFixed(1),
          y1: ty.toFixed(1),
          x2: x.toFixed(1),
          y2: y.toFixed(1),
          stroke: p.color,
          'stroke-width': 3.2,
          'stroke-linecap': 'round',
          opacity: (1 - progress * 0.35).toFixed(2),
        }),
      );
      this.layerPulses.appendChild(
        svgEl('circle', {
          cx: x.toFixed(1),
          cy: y.toFixed(1),
          r: 4.5,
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

    // 4. Animate expanding completion wave rings
    this.layerWaves.innerHTML = '';
    const remainingWaves: CompletionWave[] = [];
    for (const w of this.waves) {
      const progress = (nowPerf - w.startedAt) / w.durationMs;
      if (progress >= 1) continue;
      remainingWaves.push(w);
      const r = HUB_RADIUS + (STATION_RADIUS + 20 - HUB_RADIUS) * progress;
      const alpha = (1 - progress) * 0.55;
      this.layerWaves.appendChild(
        svgEl('circle', {
          cx: 0,
          cy: 0,
          r: r.toFixed(1),
          fill: 'none',
          stroke: 'var(--accent-ok)',
          'stroke-width': 2,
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
