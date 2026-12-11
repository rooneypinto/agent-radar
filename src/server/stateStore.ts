import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { classifyToolCall, sanitizeIdentifier } from '../shared/classify.js';
import {
  STATION_IDS,
  type ActiveCallItem,
  type ActivityFeedItem,
  type ActivitySubItem,
  type ContextMetrics,
  type RadarEvent,
  type RadarPrefs,
  type RadarStateSnapshot,
  type ReplayPulseFrame,
  type SessionSummary,
  type StationId,
  type StationState,
  type SubagentKind,
  type SubagentOrbitItem,
} from '../shared/stations.js';

interface TranscriptCacheEntry {
  filePath: string;
  offset: number;
  partialLine: string;
  metrics: ContextMetrics;
  fallbackEvents: RadarEvent[];
}

const STALE_TOOL_MS = 120_000;
const STALE_SUBAGENT_MS = 600_000;

export class RadarStateStore {
  private readonly dataDir: string;
  private readonly transcriptCache = new Map<string, TranscriptCacheEntry>();

  private readonly fallbackDataDirs: string[];

  constructor(dataDir?: string) {
    const cleanArg = dataDir?.trim();
    const cleanEnv = process.env.PLUGIN_DATA?.trim();
    const defaultAgyDir = path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'agent-radar');
    this.dataDir =
      (cleanArg && !cleanArg.includes('${') ? cleanArg : '') ||
      (cleanEnv && !cleanEnv.includes('${') ? cleanEnv : '') ||
      defaultAgyDir;

    // Also inspect sibling Antigravity surface plugin_data directories if primary is empty
    this.fallbackDataDirs = [
      this.dataDir,
      defaultAgyDir,
      path.join(os.homedir(), '.gemini', 'codenotch-bridge', 'plugin_data', 'agent-radar'),
    ].filter((dir, idx, arr) => arr.indexOf(dir) === idx);
  }

  public getDataDir(): string {
    return this.dataDir;
  }

  public loadPrefs(): RadarPrefs {
    const prefsPath = path.join(this.dataDir, 'prefs.json');
    try {
      if (fs.existsSync(prefsPath)) {
        const raw = JSON.parse(fs.readFileSync(prefsPath, 'utf8')) as Partial<RadarPrefs>;
        return {
          lang: raw.lang === 'pt' ? 'pt' : 'en',
          tokenBudget: raw.tokenBudget === 1000000 ? 1000000 : 200000,
          sweepEnabled: raw.sweepEnabled !== false,
        };
      }
    } catch {
      // Fall back to defaults
    }
    return { lang: 'en', tokenBudget: 200000, sweepEnabled: true };
  }

  public savePrefs(partial: Partial<RadarPrefs>): RadarPrefs {
    const current = this.loadPrefs();
    const updated: RadarPrefs = {
      lang: partial.lang === 'pt' ? 'pt' : partial.lang === 'en' ? 'en' : current.lang,
      tokenBudget:
        partial.tokenBudget === 1000000
          ? 1000000
          : partial.tokenBudget === 200000
            ? 200000
            : current.tokenBudget,
      sweepEnabled:
        typeof partial.sweepEnabled === 'boolean'
          ? partial.sweepEnabled
          : current.sweepEnabled !== false,
    };
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(path.join(this.dataDir, 'prefs.json'), JSON.stringify(updated, null, 2), 'utf8');
    return updated;
  }

  public resetSession(conversationId?: string): void {
    const targetId = conversationId?.trim() || this.resolveActiveConversationId();
    if (!targetId) return;
    const safeId = targetId.replace(/[^a-zA-Z0-9_-]/g, '');
    const filePath = path.join(this.dataDir, 'events', `${safeId}.jsonl`);
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      this.transcriptCache.delete(safeId);
    } catch {
      // Ignore unlink errors
    }
  }

  public listSessions(): SessionSummary[] {
    const summariesByConv = new Map<string, SessionSummary>();

    for (const baseDir of this.fallbackDataDirs) {
      const eventsDir = path.join(baseDir, 'events');
      try {
        if (!fs.existsSync(eventsDir)) continue;
        const files = fs.readdirSync(eventsDir).filter((f) => f.endsWith('.jsonl'));
        for (const file of files) {
          const fullPath = path.join(eventsDir, file);
          const convId = file.replace(/\.jsonl$/, '');
          try {
            const content = fs.readFileSync(fullPath, 'utf8').trim();
            if (!content) continue;
            const lines = content.split('\n');
            const lastEvent = JSON.parse(lines[lines.length - 1]!) as RadarEvent;
            const ts = lastEvent.ts || fs.statSync(fullPath).mtimeMs;
            const existing = summariesByConv.get(convId);
            if (!existing || ts > existing.lastActiveTs) {
              summariesByConv.set(convId, {
                conversationId: convId,
                workspaceName: lastEvent.workspaceName || 'workspace',
                modelName: lastEvent.modelName || 'auto',
                lastActiveTs: ts,
                eventCount: lines.length,
              });
            }
          } catch {
            // Skip malformed file
          }
        }
      } catch {
        // Ignore directory read failure
      }
    }

    const summaries = Array.from(summariesByConv.values());

    // If no hook events exist yet (e.g., plugin just installed mid-conversation),
    // discover the most recent local brain transcript so the UI renders live data immediately!
    if (summaries.length === 0) {
      const discovered = this.discoverRecentBrainTranscripts(5);
      for (const item of discovered) {
        summaries.push({
          conversationId: item.conversationId,
          workspaceName: 'antigravity',
          modelName: 'auto',
          lastActiveTs: item.mtimeMs,
          eventCount: 0,
        });
      }
    }

    summaries.sort((a, b) => b.lastActiveTs - a.lastActiveTs);
    return summaries.slice(0, 12);
  }

  public resolveActiveConversationId(requestedId?: string): string {
    if (requestedId && requestedId.trim()) {
      return requestedId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    }
    let bestId = '';
    let bestTs = 0;
    for (const baseDir of this.fallbackDataDirs) {
      const latestMetaPath = path.join(baseDir, 'latest_session.json');
      try {
        if (fs.existsSync(latestMetaPath)) {
          const meta = JSON.parse(fs.readFileSync(latestMetaPath, 'utf8')) as {
            conversationId?: string;
            ts?: number;
          };
          const ts = meta.ts ?? 0;
          if (meta.conversationId && ts >= bestTs) {
            bestId = meta.conversationId;
            bestTs = ts;
          }
        }
      } catch {
        // Ignore
      }
    }
    if (bestId) return bestId;
    const sessions = this.listSessions();
    return sessions[0]?.conversationId ?? 'waiting';
  }

  public getSnapshot(requestedConversationId?: string): RadarStateSnapshot {
    const now = Date.now();
    const prefs = this.loadPrefs();
    const sessions = this.listSessions();
    const activeConversationId = this.resolveActiveConversationId(requestedConversationId);

    let events = this.readSessionEvents(activeConversationId);
    let transcriptPath = this.findTranscriptPath(activeConversationId, events);

    const transcriptData = transcriptPath
      ? this.readTranscriptIncremental(activeConversationId, transcriptPath)
      : {
          metrics: this.emptyMetrics(),
          fallbackEvents: [] as RadarEvent[],
        };

    // Hydrate from sanitized transcript steps if plugin was enabled mid-conversation before hooks fired
    if (events.length === 0 && transcriptData.fallbackEvents.length > 0) {
      events = transcriptData.fallbackEvents;
    }

    const stations = this.createInitialStations();
    const inFlight = new Map<
      string,
      {
        event: RadarEvent;
        feedItem?: ActivityFeedItem;
        subItem?: ActivitySubItem;
        pulseBucket?: ReplayPulseFrame & { stepKey: string };
      }
    >();
    const orbitingMap = new Map<string, SubagentOrbitItem>();
    const recentSubagentsMap = new Map<string, SubagentOrbitItem>();
    const trail: StationId[] = [];
    const recentFeed: ActivityFeedItem[] = [];
    const pulseBuckets: Array<ReplayPulseFrame & { stepKey: string }> = [];

    const inferSubagentKind = (ev: RadarEvent): SubagentKind => {
      if (ev.subagentType) return ev.subagentType;
      if (ev.station === 'browser' || ev.label.startsWith('browser:')) return 'browser';
      if (ev.toolName === 'run_workflow' || ev.label === 'workflow') return 'workflow';
      if (ev.toolName === 'swarm' || ev.label.startsWith('swarm:')) return 'swarm';
      const low = ev.label.toLowerCase();
      if (low.includes('research')) return 'research';
      if (low.includes('image')) return 'image-generator';
      if (low === 'self') return 'self';
      return 'custom';
    };

    let turnCount = 0;
    let lastCompletionTs = 0;
    let backgroundBusy = false;
    let latestModel = transcriptData.metrics.model || 'auto';

    for (let i = 0; i < events.length; i++) {
      const ev = events[i]!;
      if (ev.modelName && ev.modelName !== 'auto') {
        latestModel = ev.modelName;
      }

      const st = stations[ev.station];
      if (!st) continue;

      // Clear previous red error indicators on a fresh user prompt (lot-map rule)
      if (ev.station === 'you' && ev.hookEvent === 'PreInvocation') {
        turnCount++;
        backgroundBusy = false;
        for (const id of STATION_IDS) {
          stations[id].hasError = false;
        }
        inFlight.clear();
        orbitingMap.clear();
      }

      if (ev.phase === 'start' || ev.phase === 'instant') {
        st.count++;
        st.lastLabel = ev.label;
        st.lastTs = ev.ts;

        // Route trail updates when visiting a different station
        if (trail[trail.length - 1] !== ev.station) {
          trail.push(ev.station);
          if (trail.length > 9) trail.shift();
        }

        let createdFeedItem: ActivityFeedItem | undefined;
        const createdSubItem: ActivitySubItem = {
          callId: ev.callId,
          toolName: ev.toolName,
          label: ev.label,
          ts: ev.ts,
          isError: ev.isError,
        };
        let activeBucket: (ReplayPulseFrame & { stepKey: string }) | undefined;
        // Group parallel pulses flying out together (e.g. ×2, ×3)
        const stepKey = `${ev.station}:${ev.stepIdx ?? Math.floor(ev.ts / 350)}`;
        const prevPulse = pulseBuckets[pulseBuckets.length - 1];
        if (
          prevPulse &&
          prevPulse.station === ev.station &&
          (prevPulse.stepKey === stepKey || Math.abs(ev.ts - prevPulse.ts) <= 300)
        ) {
          prevPulse.multiplier++;
          prevPulse.id = `p_${i}_${ev.ts}_m${prevPulse.multiplier}`;
          prevPulse.ts = ev.ts;
          prevPulse.label = ev.label;
          if (ev.isSubagent) {
            prevPulse.subagentType = inferSubagentKind(ev);
          }
          activeBucket = prevPulse;
          const prevFeed = recentFeed[recentFeed.length - 1];
          if (prevFeed && prevFeed.station === ev.station) {
            prevFeed.multiplier = prevPulse.multiplier;
            prevFeed.label = ev.label;
            prevFeed.ts = ev.ts;
            prevFeed.subItems = prevFeed.subItems ?? [];
            prevFeed.subItems.push(createdSubItem);
            createdFeedItem = prevFeed;
          }
        } else {
          const fromNode: StationId | 'hub' = ev.station === 'you' ? 'you' : 'hub';
          const toNode: StationId | 'hub' = ev.station === 'you' ? 'hub' : ev.station;
          activeBucket = {
            id: `p_${i}_${ev.ts}`,
            ts: ev.ts,
            from: fromNode,
            to: toNode,
            station: ev.station,
            label: ev.label,
            toolName: ev.toolName,
            hookEvent: ev.hookEvent,
            stepIdx: ev.stepIdx,
            stepKey,
            multiplier: 1,
            isError: Boolean(ev.isError),
            subagentType: ev.isSubagent ? inferSubagentKind(ev) : undefined,
          };
          pulseBuckets.push(activeBucket);
          createdFeedItem = {
            id: `f_${i}_${ev.ts}`,
            callId: ev.callId,
            toolName: ev.toolName,
            hookEvent: ev.hookEvent,
            stepIdx: ev.stepIdx,
            modelName: latestModel,
            ts: ev.ts,
            station: ev.station,
            phase: ev.phase,
            label: ev.label,
            isError: ev.isError,
            multiplier: 1,
            subItems: [createdSubItem],
          };
          recentFeed.push(createdFeedItem);
        }

        if (ev.phase === 'start' && ev.callId) {
          inFlight.set(ev.callId, {
            event: ev,
            feedItem: createdFeedItem,
            subItem: createdSubItem,
            pulseBucket: activeBucket,
          });
          if (ev.isSubagent) {
            const subKind = inferSubagentKind(ev);
            const targetStation: 'agents' | 'browser' =
              ev.station === 'browser' || subKind === 'browser' ? 'browser' : 'agents';
            const cleanRole = ev.label.replace(/^browser:/i, '');
            const orbitItem: SubagentOrbitItem = {
              callId: ev.callId,
              role: cleanRole,
              subagentType: subKind,
              station: targetStation,
              startedAt: ev.ts,
              status: 'running',
            };
            orbitingMap.set(ev.callId, orbitItem);
            recentSubagentsMap.set(ev.callId, { ...orbitItem });
          }
        } else if (ev.phase === 'instant' && ev.isSubagent) {
          const subKind = inferSubagentKind(ev);
          const targetStation: 'agents' | 'browser' =
            ev.station === 'browser' || subKind === 'browser' ? 'browser' : 'agents';
          const key = ev.callId || `inst_sub_${i}_${ev.ts}`;
          recentSubagentsMap.set(key, {
            callId: key,
            role: ev.label.replace(/^browser:/i, ''),
            subagentType: subKind,
            station: targetStation,
            startedAt: ev.ts,
            status: ev.isError ? 'error' : 'done',
          });
        }
      } else if (ev.phase === 'end') {
        st.lastTs = ev.ts;
        if (ev.callId) {
          const started = inFlight.get(ev.callId);
          if (started && ev.ts >= started.event.ts) {
            const dur = Math.max(1, ev.ts - started.event.ts);
            st.totalDurationMs += dur;
            st.completedDurationCount++;
            st.lastDurationMs = dur;
            if (started.subItem) {
              started.subItem.durationMs = dur;
              if (ev.isError) started.subItem.isError = true;
            }
            if (started.feedItem) {
              started.feedItem.durationMs = Math.max(started.feedItem.durationMs ?? 0, dur);
              if (ev.isError) started.feedItem.isError = true;
            }
            if (started.pulseBucket) {
              started.pulseBucket.durationMs = Math.max(started.pulseBucket.durationMs ?? 0, dur);
              if (ev.isError) started.pulseBucket.isError = true;
            }
            const recordedSub = recentSubagentsMap.get(ev.callId);
            if (recordedSub && ev.isError) {
              recordedSub.durationMs = dur;
              recordedSub.status = 'error';
            }
          }
          inFlight.delete(ev.callId);
          // Subagent launches (invoke_subagent, swarm:add) return immediately while the worker
          // continues running asynchronously until Stop (fullyIdle !== false) or error.
          if (!started?.event.isSubagent || ev.isError) {
            orbitingMap.delete(ev.callId);
          }
        } else if (ev.station === 'model') {
          for (const [key, started] of inFlight.entries()) {
            if (key.startsWith('model_')) {
              if (ev.ts >= started.event.ts) {
                const dur = Math.max(1, ev.ts - started.event.ts);
                st.totalDurationMs += dur;
                st.completedDurationCount++;
                st.lastDurationMs = dur;
                if (started.feedItem) {
                  started.feedItem.durationMs = dur;
                }
                if (started.pulseBucket) {
                  started.pulseBucket.durationMs = dur;
                }
              }
              inFlight.delete(key);
            }
          }
        }
      }

      if (ev.isError) {
        st.hasError = true;
        st.errorCount++;
        recentFeed.push({
          id: `err_${i}_${ev.ts}`,
          ts: ev.ts,
          station: ev.station,
          phase: ev.phase,
          label: `${ev.label} (error)`,
          isError: true,
        });
      }

      if (ev.hookEvent === 'Stop') {
        inFlight.clear();
        backgroundBusy = ev.fullyIdle === false;
        // Only finalize orbiting background subagents when the session becomes fully idle (or errors)
        if (!backgroundBusy || ev.isError) {
          for (const [callId, orbit] of orbitingMap.entries()) {
            const rec = recentSubagentsMap.get(callId);
            if (rec && rec.status === 'running') {
              rec.durationMs = Math.max(1, ev.ts - orbit.startedAt);
              rec.status = ev.isError ? 'error' : 'done';
            }
          }
          orbitingMap.clear();
        }
        if (!ev.isError && ev.terminationReason === 'NO_TOOL_CALL') {
          lastCompletionTs = ev.ts;
        }
      }
    }

    // Expire stale in-flight entries so interrupted processes don't spin clocks indefinitely
    const activeCalls: ActiveCallItem[] = [];
    for (const [callId, item] of inFlight.entries()) {
      const maxAge = item.event.isSubagent ? STALE_SUBAGENT_MS : STALE_TOOL_MS;
      if (now - item.event.ts <= maxAge) {
        stations[item.event.station].activeCount++;
        activeCalls.push({
          callId,
          station: item.event.station,
          label: item.event.label,
          startedAt: item.event.ts,
        });
      }
    }

    const orbitingSubagents: SubagentOrbitItem[] = [];
    const activeCallIds = new Set(activeCalls.map((c) => c.callId));
    for (const orbit of orbitingMap.values()) {
      if (now - orbit.startedAt <= STALE_SUBAGENT_MS) {
        orbitingSubagents.push(orbit);
        if (!activeCallIds.has(orbit.callId)) {
          stations[orbit.station].activeCount++;
        }
      }
    }

    const hasAnyError = STATION_IDS.some((id) => stations[id].hasError);
    let status: RadarStateSnapshot['status'] = 'idle';
    if (stations.model.activeCount > 0) {
      status = 'thinking';
    } else if (activeCalls.length > 0) {
      status = 'running_tools';
    } else if (orbitingSubagents.length > 0) {
      status = 'background_busy';
    } else if (backgroundBusy) {
      status = 'background_busy';
      stations.shell.activeCount = Math.max(stations.shell.activeCount, 1);
    } else if (hasAnyError) {
      status = 'error';
    }

    const context: ContextMetrics = {
      ...transcriptData.metrics,
      model:
        transcriptData.metrics.model && transcriptData.metrics.model !== 'auto'
          ? transcriptData.metrics.model
          : latestModel,
    };

    const recentSubagents = Array.from(recentSubagentsMap.values())
      .map((sub) => {
        if (sub.status === 'running' && now - sub.startedAt > STALE_SUBAGENT_MS) {
          return { ...sub, status: 'done' as const };
        }
        return sub;
      })
      .slice(-10)
      .reverse();

    const cleanPulses: ReplayPulseFrame[] = pulseBuckets.map(({ stepKey: _sk, ...rest }) => rest);

    return {
      serverTime: now,
      activeConversationId,
      sessions,
      prefs,
      status,
      lastCompletionTs,
      turnCount: Math.max(turnCount, context.stepCount > 0 ? 1 : 0),
      context,
      stations,
      activeCalls,
      orbitingSubagents,
      recentSubagents,
      trail,
      recentFeed: recentFeed.slice(-14).reverse(),
      timeline: cleanPulses.slice(-160),
      latestPulses: cleanPulses.slice(-12),
    };
  }

  private createInitialStations(): Record<StationId, StationState> {
    const map = {} as Record<StationId, StationState>;
    for (const id of STATION_IDS) {
      map[id] = {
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
    return map;
  }

  private emptyMetrics(): ContextMetrics {
    return {
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      totalContextTokens: 0,
      stepCount: 0,
      model: 'auto',
    };
  }

  private readSessionEvents(conversationId: string): RadarEvent[] {
    if (!conversationId || conversationId === 'waiting') return [];
    const safeId = conversationId.replace(/[^a-zA-Z0-9_-]/g, '');
    for (const baseDir of this.fallbackDataDirs) {
      const filePath = path.join(baseDir, 'events', `${safeId}.jsonl`);
      try {
        if (!fs.existsSync(filePath)) continue;
        const raw = fs.readFileSync(filePath, 'utf8').trim();
        if (!raw) continue;
        const out: RadarEvent[] = [];
        for (const line of raw.split('\n')) {
          if (!line.trim()) continue;
          try {
            out.push(JSON.parse(line) as RadarEvent);
          } catch {
            // Skip partial line
          }
        }
        if (out.length > 0) return out;
      } catch {
        // Continue checking fallback dirs
      }
    }
    return [];
  }

  private findTranscriptPath(conversationId: string, events: RadarEvent[]): string | null {
    for (let i = events.length - 1; i >= 0; i--) {
      const p = events[i]?.transcriptPath;
      if (p && fs.existsSync(p)) return p;
    }
    if (!conversationId || conversationId === 'waiting') return null;
    const candidates = [
      path.join(
        os.homedir(),
        '.gemini',
        'antigravity',
        'brain',
        conversationId,
        '.system_generated',
        'logs',
        'transcript.jsonl',
      ),
      path.join(
        os.homedir(),
        '.gemini',
        'antigravity-ide',
        'brain',
        conversationId,
        '.system_generated',
        'logs',
        'transcript.jsonl',
      ),
      path.join(
        os.homedir(),
        '.gemini',
        'antigravity-cli',
        'brain',
        conversationId,
        '.system_generated',
        'logs',
        'transcript.jsonl',
      ),
    ];
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) return candidate;
      } catch {
        // Ignore inaccessible paths
      }
    }
    return null;
  }

  private discoverRecentBrainTranscripts(
    limit: number,
  ): Array<{ conversationId: string; transcriptPath: string; mtimeMs: number }> {
    const brainDir = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
    const found: Array<{ conversationId: string; transcriptPath: string; mtimeMs: number }> = [];
    try {
      if (!fs.existsSync(brainDir)) return [];
      const entries = fs.readdirSync(brainDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const tp = path.join(brainDir, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
        try {
          if (fs.existsSync(tp)) {
            const st = fs.statSync(tp);
            found.push({
              conversationId: entry.name,
              transcriptPath: tp,
              mtimeMs: st.mtimeMs,
            });
          }
        } catch {
          // Ignore individual stat error
        }
      }
    } catch {
      return [];
    }
    found.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return found.slice(0, limit);
  }

  /**
   * Reads only newly appended bytes of `transcript.jsonl` to extract exact token counts
   * (`input_tokens + cache_read_tokens + output_tokens`) and privacy-safe fallback events.
   */
  private readTranscriptIncremental(
    conversationId: string,
    transcriptPath: string,
  ): { metrics: ContextMetrics; fallbackEvents: RadarEvent[] } {
    try {
      const stat = fs.statSync(transcriptPath);
      let entry = this.transcriptCache.get(conversationId);

      if (!entry || entry.filePath !== transcriptPath || stat.size < entry.offset) {
        entry = {
          filePath: transcriptPath,
          offset: 0,
          partialLine: '',
          metrics: this.emptyMetrics(),
          fallbackEvents: [],
        };
        this.transcriptCache.set(conversationId, entry);
      }

      if (stat.size === entry.offset) {
        return { metrics: entry.metrics, fallbackEvents: entry.fallbackEvents };
      }

      const bytesToRead = stat.size - entry.offset;
      const buf = Buffer.allocUnsafe(bytesToRead);
      const fd = fs.openSync(transcriptPath, 'r');
      try {
        fs.readSync(fd, buf, 0, bytesToRead, entry.offset);
      } finally {
        fs.closeSync(fd);
      }

      entry.offset = stat.size;
      const chunk = entry.partialLine + buf.toString('utf8');
      const lines = chunk.split('\n');
      entry.partialLine = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const row = JSON.parse(line) as Record<string, unknown>;
          const stepIndex = typeof row.step_index === 'number' ? row.step_index : entry.metrics.stepCount;
          entry.metrics.stepCount = Math.max(entry.metrics.stepCount, stepIndex + 1);
          const createdTs =
            typeof row.created_at === 'string' ? Date.parse(row.created_at) || Date.now() : Date.now();

          if (row.type === 'USER_INPUT') {
            entry.fallbackEvents.push({
              ts: createdTs,
              conversationId,
              hookEvent: 'PreInvocation',
              station: 'you',
              phase: 'instant',
              label: 'user prompt',
            });
          } else if (row.type === 'PLANNER_RESPONSE') {
            const inTok = typeof row.input_tokens === 'number' ? row.input_tokens : 0;
            const cacheTok = typeof row.cache_read_tokens === 'number' ? row.cache_read_tokens : 0;
            const outTok = typeof row.output_tokens === 'number' ? row.output_tokens : 0;
            const model =
              typeof row.model === 'string' && row.model.trim()
                ? sanitizeIdentifier(row.model, 'auto')
                : entry.metrics.model;

            if (inTok > 0 || cacheTok > 0 || outTok > 0) {
              entry.metrics.inputTokens = inTok;
              entry.metrics.cacheReadTokens = cacheTok;
              entry.metrics.outputTokens = outTok;
              entry.metrics.totalContextTokens = inTok + cacheTok + outTok;
            }
            if (model) {
              entry.metrics.model = model;
            }

            entry.fallbackEvents.push({
              ts: createdTs,
              conversationId,
              hookEvent: 'PostInvocation',
              station: 'model',
              phase: 'instant',
              label: model || 'model',
              modelName: model,
              stepIdx: stepIndex,
            });

            if (Array.isArray(row.tool_calls)) {
              for (const tc of row.tool_calls) {
                if (!tc || typeof tc !== 'object') continue;
                const tcObj = tc as { name?: unknown; args?: Record<string, unknown> };
                // Transcript stores tool args values sometimes as JSON-encoded strings; normalize lightly
                const normalizedArgs: Record<string, unknown> = {};
                if (tcObj.args && typeof tcObj.args === 'object') {
                  for (const [k, v] of Object.entries(tcObj.args)) {
                    if (typeof v === 'string' && v.startsWith('"') && v.endsWith('"')) {
                      try {
                        normalizedArgs[k] = JSON.parse(v);
                        continue;
                      } catch {
                        // Keep raw string
                      }
                    }
                    normalizedArgs[k] = v;
                  }
                }
                const classified = classifyToolCall(tcObj.name, normalizedArgs);
                const safeTool =
                  typeof tcObj.name === 'string' ? sanitizeIdentifier(tcObj.name, 'tool') : 'tool';
                if (!classified.ignore) {
                  entry.fallbackEvents.push({
                    ts: createdTs + 2,
                    conversationId,
                    hookEvent: 'PostToolUse',
                    toolName: safeTool,
                    station: classified.station,
                    phase: 'instant',
                    label: classified.label,
                    isSubagent: classified.isSubagent,
                    subagentType: classified.subagentType,
                    stepIdx: stepIndex,
                    modelName: model,
                  });
                }
              }
            }
          }
        } catch {
          // Ignore malformed transcript row
        }
      }

      if (entry.fallbackEvents.length > 400) {
        entry.fallbackEvents = entry.fallbackEvents.slice(-400);
      }

      return { metrics: entry.metrics, fallbackEvents: entry.fallbackEvents };
    } catch {
      return { metrics: this.emptyMetrics(), fallbackEvents: [] };
    }
  }
}
