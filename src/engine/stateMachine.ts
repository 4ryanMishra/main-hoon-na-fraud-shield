import { createInitialCusumState, updateCusum } from './cusum';
import { createInitialDempsterShafer, updateDempsterShafer } from './dempsterShafer';
import { computeCialdiniEntropy, createInitialEntropy } from './entropy';
import { appendChainBlock, GENESIS_HASH } from './evidenceChain';
import { extractFallbackSignals } from './fallbackExtractor';
import { createInitialPtmtlState, updatePtmtlShield, type PtmtlShieldState } from './ptmtlShield';
import type {
  AnalyzeResponse,
  ChainBlock,
  CusumState,
  DempsterShaferMass,
  EngineSnapshot,
  ExtractedSignal,
} from './types';

function makeDefaultSessionId(): string {
  return `mhn-${Date.now().toString(36)}`;
}

/**
 * Unified 5-layer coercion verification orchestrator.
 * Owns state transitions across DS Evidence, Page's CUSUM, ptMTL Shield,
 * Cialdini Shannon Entropy, and the Haber-Stornetta SHA-256 chain.
 */
export class CoercionEngine {
  private sessionId: string;
  private ds: DempsterShaferMass;
  private cusum: CusumState;
  private ptmtl: PtmtlShieldState;
  private cumulativeRequestSignals: ExtractedSignal[];
  private lastTurnSignals: ExtractedSignal[];
  private chain: ChainBlock[];
  private turnCount: number;
  private lastEngineUsed: 'gemini' | 'fallback';
  private lastLatencyMs: number;
  private lastFallbackReason?: string;
  private firstSignalAtMs: number | null;
  private intervenedAtMs: number | null;

  constructor(sessionId: string = makeDefaultSessionId()) {
    this.sessionId = sessionId;
    this.ds = createInitialDempsterShafer();
    this.cusum = createInitialCusumState();
    this.ptmtl = createInitialPtmtlState();
    this.cumulativeRequestSignals = [];
    this.lastTurnSignals = [];
    this.chain = [];
    this.turnCount = 0;
    this.lastEngineUsed = 'fallback';
    this.lastLatencyMs = 0;
    this.firstSignalAtMs = null;
    this.intervenedAtMs = null;
  }

  public reset(newSessionId: string = makeDefaultSessionId()): EngineSnapshot {
    this.sessionId = newSessionId;
    this.ds = createInitialDempsterShafer();
    this.cusum = createInitialCusumState();
    this.ptmtl = createInitialPtmtlState();
    this.cumulativeRequestSignals = [];
    this.lastTurnSignals = [];
    this.chain = [];
    this.turnCount = 0;
    this.lastEngineUsed = 'fallback';
    this.lastLatencyMs = 0;
    this.lastFallbackReason = undefined;
    this.firstSignalAtMs = null;
    this.intervenedAtMs = null;
    return this.getSnapshot();
  }

  public getSnapshot(): EngineSnapshot {
    const fired = [...this.ptmtl.firedInvariants];
    const primaryAnchor =
      fired.length > 0 ? fired[fired.length - 1].realityAnchor : null;
    const safeWordActivated = fired.some((inv) => inv.activatesSafeWord);
    const entropy = computeCialdiniEntropy(this.cumulativeRequestSignals);
    const chainHeadHash =
      this.chain.length > 0
        ? this.chain[this.chain.length - 1].hash
        : GENESIS_HASH;
    const timeToInterveneMs =
      this.firstSignalAtMs !== null && this.intervenedAtMs !== null
        ? Math.max(0, this.intervenedAtMs - this.firstSignalAtMs)
        : null;

    return {
      sessionId: this.sessionId,
      state: this.cusum.state,
      dempsterShafer: { ...this.ds },
      cusum: { ...this.cusum },
      firedInvariants: fired,
      realityAnchor: primaryAnchor,
      safeWordActivated,
      entropy:
        this.cumulativeRequestSignals.length > 0
          ? entropy
          : createInitialEntropy(),
      lastEngineUsed: this.lastEngineUsed,
      lastLatencyMs: this.lastLatencyMs,
      lastFallbackReason: this.lastFallbackReason,
      evidenceChain: this.chain.map((b) => ({ ...b, payload: { ...b.payload } })),
      chainHeadHash,
      turnCount: this.turnCount,
      firstSignalAtMs: this.firstSignalAtMs,
      intervenedAtMs: this.intervenedAtMs,
      timeToInterveneMs,
      activeSignals: [...this.lastTurnSignals],
    };
  }

  /**
   * Ingests an untrusted perception response (from Gemini or local fallback)
   * through all 5 formal verification layers and returns an immutable snapshot.
   */
  public async ingestAnalyzeResult(
    transcriptText: string,
    response: AnalyzeResponse,
    timestampMs: number = Date.now(),
  ): Promise<EngineSnapshot> {
    const signals = response.signals;
    this.turnCount += 1;
    this.lastEngineUsed = response.engine;
    this.lastLatencyMs = response.latencyMs;
    this.lastFallbackReason = response.fallbackReason;
    this.lastTurnSignals = [...signals];

    if (
      this.firstSignalAtMs === null &&
      signals.some((s) => s.polarity === 'request' && s.tactic !== 'BENIGN_ADVISORY')
    ) {
      this.firstSignalAtMs = timestampMs;
    }

    // Layer 1: Dempster-Shafer Evidence Theory
    this.ds = updateDempsterShafer(this.ds, signals);

    // Layer 3: ptMTL Shield (120s bounded sliding window)
    this.ptmtl = updatePtmtlShield(this.ptmtl, signals, timestampMs);
    const hasFiredInvariant = this.ptmtl.firedInvariants.length > 0;

    // Layer 2: Page's One-Sided CUSUM + Hysteresis FSM
    this.cusum = updateCusum(
      this.cusum,
      signals,
      timestampMs,
      hasFiredInvariant,
    );

    if (this.cusum.state === 'INTERVENE' && this.intervenedAtMs === null) {
      this.intervenedAtMs = timestampMs;
    }

    // Layer 4: Accumulate request signals for Cialdini Diversity Entropy
    for (const s of signals) {
      if (s.polarity === 'request' && s.tactic !== 'BENIGN_ADVISORY') {
        this.cumulativeRequestSignals.push(s);
      }
    }

    // Layer 5: Append tamper-evident Haber-Stornetta SHA-256 chain block
    const block = await appendChainBlock(
      this.chain,
      {
        turn: this.turnCount,
        text: transcriptText.slice(0, 300),
        engine: response.engine,
        state: this.cusum.state,
        cusumScore: Number(this.cusum.score.toFixed(4)),
        belCoercive: Number(this.ds.beliefCoercive.toFixed(4)),
        plCoercive: Number(this.ds.plausibilityCoercive.toFixed(4)),
        conflictK: Number(this.ds.conflictK.toFixed(4)),
        firedInvariants: this.ptmtl.firedInvariants.map((inv) => inv.id),
        signalCount: signals.length,
      },
      timestampMs,
    );
    this.chain.push(block);

    return this.getSnapshot();
  }

  /**
   * Convenience method for offline/fallback evaluation and deterministic tests.
   */
  public async ingestLocalText(
    transcriptText: string,
    timestampMs: number = Date.now(),
  ): Promise<EngineSnapshot> {
    const start = performance.now();
    const signals = extractFallbackSignals(transcriptText);
    const latencyMs = Math.max(0, Math.round(performance.now() - start));
    return this.ingestAnalyzeResult(
      transcriptText,
      {
        signals,
        engine: 'fallback',
        latencyMs,
      },
      timestampMs,
    );
  }
}
