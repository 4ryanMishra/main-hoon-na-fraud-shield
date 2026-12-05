import {
  createInitialCusumState,
  updateCusum,
} from './cusum';
import {
  createInitialMass,
  updateDempsterShafer,
} from './dempsterShafer';
import { computeCialdiniEntropy } from './entropy';
import {
  appendEvidenceBlock,
  GENESIS_HASH,
} from './evidenceChain';
import { evaluatePtmtlShield } from './ptmtlShield';
import {
  CusumState,
  DempsterShaferMass,
  EngineSnapshot,
  EvidenceBlock,
  ExtractedSignal,
  InputSource,
  PtmtlTrigger,
  RiskState,
  TacticType,
  TimedSignal,
  TurnRecord,
} from './types';

export interface ProcessTurnInput {
  text: string;
  signals: ExtractedSignal[];
  timestampMs: number;
  source: InputSource;
  engine: 'gemini' | 'fallback';
  latencyMs: number;
  fallbackReason?: string;
}

export class CoercionEngine {
  private sessionId: string;
  private dempsterShafer: DempsterShaferMass;
  private cusum: CusumState;
  private signalHistory: TimedSignal[];
  private firedInvariantsMap: Map<string, PtmtlTrigger>;
  private safeWordProtocolActive: boolean;
  private evidenceChain: EvidenceBlock[];
  private turns: TurnRecord[];
  private firstTurnTimestampMs: number | null;
  private interveneTimestampMs: number | null;
  private lastEngine: 'gemini' | 'fallback';
  private lastLatencyMs: number;
  private lastFallbackReason?: string;

  constructor(sessionId = `mhn-${Date.now()}`) {
    this.sessionId = sessionId;
    this.dempsterShafer = createInitialMass();
    this.cusum = createInitialCusumState();
    this.signalHistory = [];
    this.firedInvariantsMap = new Map();
    this.safeWordProtocolActive = false;
    this.evidenceChain = [];
    this.turns = [];
    this.firstTurnTimestampMs = null;
    this.interveneTimestampMs = null;
    this.lastEngine = 'fallback';
    this.lastLatencyMs = 0;
    this.lastFallbackReason = undefined;
  }

  public reset(newSessionId = `mhn-${Date.now()}`): EngineSnapshot {
    this.sessionId = newSessionId;
    this.dempsterShafer = createInitialMass();
    this.cusum = createInitialCusumState();
    this.signalHistory = [];
    this.firedInvariantsMap = new Map();
    this.safeWordProtocolActive = false;
    this.evidenceChain = [];
    this.turns = [];
    this.firstTurnTimestampMs = null;
    this.interveneTimestampMs = null;
    this.lastEngine = 'fallback';
    this.lastLatencyMs = 0;
    this.lastFallbackReason = undefined;
    return this.getSnapshot();
  }

  public async processTurn(input: ProcessTurnInput): Promise<EngineSnapshot> {
    const {
      text,
      signals,
      timestampMs,
      source,
      engine,
      latencyMs,
      fallbackReason,
    } = input;

    if (this.firstTurnTimestampMs === null) {
      this.firstTurnTimestampMs = timestampMs;
    }

    // 1. Append new signals to bounded temporal history
    for (const signal of signals) {
      this.signalHistory.push({ ...signal, timestampMs });
    }

    // 2. Layer 1: Dempster-Shafer belief/plausibility/ignorance/conflict update
    this.dempsterShafer = updateDempsterShafer(this.dempsterShafer, signals);

    // 3. Layer 3: Evaluate ptMTL 120s bounded sliding-window invariants
    const currentTriggers = evaluatePtmtlShield(this.signalHistory, timestampMs);
    for (const trigger of currentTriggers) {
      this.firedInvariantsMap.set(trigger.id, trigger);
      if (trigger.activateSafeWord) {
        this.safeWordProtocolActive = true;
      }
    }

    const ptmtlTriggered =
      currentTriggers.length > 0 || this.interveneTimestampMs !== null;

    // 4. Layer 2: Page's One-Sided CUSUM with temporal decay & hysteresis
    const nextCusum = updateCusum(
      this.cusum,
      signals,
      timestampMs,
      ptmtlTriggered
    );

    // Latch INTERVENE once tripped in an active call session until explicit reset()
    const resolvedState: RiskState =
      this.interveneTimestampMs !== null || nextCusum.state === 'INTERVENE'
        ? 'INTERVENE'
        : nextCusum.state;

    this.cusum = {
      ...nextCusum,
      state: resolvedState,
    };

    if (resolvedState === 'INTERVENE' && this.interveneTimestampMs === null) {
      this.interveneTimestampMs = timestampMs;
    }

    const turnNumber = this.turns.length + 1;
    const turnId = `turn-${turnNumber}`;

    this.lastEngine = engine;
    this.lastLatencyMs = latencyMs;
    this.lastFallbackReason = fallbackReason;

    const turnRecord: TurnRecord = {
      turnId,
      timestampMs,
      text,
      source,
      engine,
      latencyMs,
      fallbackReason,
      signals: [...signals],
      turnScore: this.cusum.lastTurnScore,
      riskState: resolvedState,
    };
    this.turns.push(turnRecord);

    // 5. Layer 5: Append tamper-evident Haber-Stornetta SHA-256 block
    const firedInvariants = Array.from(this.firedInvariantsMap.values()).map(
      (t) => t.id
    );
    this.evidenceChain = await appendEvidenceBlock(
      this.evidenceChain,
      {
        turnId,
        text,
        source,
        engine,
        riskState: resolvedState,
        signals: [...signals],
        firedInvariants,
        cusumSt: Number(this.cusum.sT.toFixed(6)),
        belC: Number(this.dempsterShafer.belC.toFixed(6)),
        plC: Number(this.dempsterShafer.plC.toFixed(6)),
      },
      timestampMs
    );

    return this.getSnapshot();
  }

  public getSnapshot(): EngineSnapshot {
    const firedInvariants = Array.from(this.firedInvariantsMap.values());
    const realityAnchors = firedInvariants.map((t) => t.realityAnchor);

    // Active request signals in the recent 120s window for entropy & tactic display
    const latestTs =
      this.cusum.lastTimestampMs ??
      (this.signalHistory.length > 0
        ? this.signalHistory[this.signalHistory.length - 1].timestampMs
        : 0);
    const activeWindowSignals = this.signalHistory.filter(
      (s) =>
        s.polarity === 'request' &&
        s.tactic !== 'BENIGN_ADVISORY' &&
        latestTs - s.timestampMs <= 120_000
    );

    const activeTacticsSet = new Set<TacticType>();
    for (const s of activeWindowSignals) {
      activeTacticsSet.add(s.tactic);
    }

    const entropyBits = computeCialdiniEntropy(activeWindowSignals);
    const timeToInterveneMs =
      this.firstTurnTimestampMs !== null && this.interveneTimestampMs !== null
        ? Math.max(0, this.interveneTimestampMs - this.firstTurnTimestampMs)
        : null;

    return {
      sessionId: this.sessionId,
      turnCount: this.turns.length,
      riskState: this.cusum.state,
      dempsterShafer: { ...this.dempsterShafer },
      cusum: { ...this.cusum },
      firedInvariants: firedInvariants.map((t) => ({ ...t })),
      safeWordProtocolActive: this.safeWordProtocolActive,
      realityAnchors,
      entropyBits,
      activeTactics: Array.from(activeTacticsSet),
      lastEngine: this.lastEngine,
      lastLatencyMs: this.lastLatencyMs,
      lastFallbackReason: this.lastFallbackReason,
      firstTurnTimestampMs: this.firstTurnTimestampMs,
      interveneTimestampMs: this.interveneTimestampMs,
      timeToInterveneMs,
      evidenceChain: [...this.evidenceChain],
      latestHash:
        this.evidenceChain.length > 0
          ? this.evidenceChain[this.evidenceChain.length - 1].hash
          : GENESIS_HASH,
      turns: [...this.turns],
    };
  }
}
