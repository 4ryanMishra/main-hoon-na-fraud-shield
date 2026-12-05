/**
 * Core domain types for Main Hoon Na's 5-layer formal coercion verification engine.
 * Strict Stage 02 (The Hook) pre-loss intervention model.
 */

export type TacticType =
  | 'AUTHORITY'
  | 'ARREST_THREAT'
  | 'SECRECY_ISOLATION'
  | 'URGENCY'
  | 'TRANSFER_DEMAND'
  | 'CREDENTIAL_ASK'
  | 'REMOTE_ACCESS'
  | 'RELATIVE_DISTRESS'
  | 'BENIGN_ADVISORY';

export type Polarity = 'request' | 'warning';

export type SpeakerRole = 'caller' | 'victim' | 'unknown';

export type InputSource = 'scenario' | 'mic' | 'manual';

export interface ExtractedSignal {
  tactic: TacticType;
  speakerRole: SpeakerRole;
  polarity: Polarity;
  /** Heuristic signal clarity in [0, 1], NOT a calibrated probability. */
  confidence: number;
  evidenceSpan: string;
}

export interface TimedSignal extends ExtractedSignal {
  timestampMs: number;
}

export interface AnalyzeRequest {
  text: string;
  timestampMs?: number;
}

export interface AnalyzeResponse {
  signals: ExtractedSignal[];
  engine: 'gemini' | 'fallback';
  latencyMs: number;
  fallbackReason?: string;
}

export type RiskState = 'CALM' | 'WATCH' | 'ALERT' | 'INTERVENE';

export type PtmtlInvariantId =
  | 'INV-DIGITAL-ARREST'
  | 'INV-SECRECY-ISOLATION'
  | 'INV-CLONED-URGENCY'
  | 'INV-CREDENTIAL-EXTRACTION';

export interface PtmtlTrigger {
  id: PtmtlInvariantId;
  label: string;
  realityAnchor: string;
  triggeredAtMs: number;
  activateSafeWord: boolean;
}

export interface DempsterShaferMass {
  /** Mass assigned to Coercive hypothesis C. */
  mC: number;
  /** Mass assigned to Benign hypothesis B. */
  mB: number;
  /** Epistemic ignorance mass m(Theta). */
  mTheta: number;
  /** Belief in coercion Bel(C) = m(C). */
  belC: number;
  /** Plausibility of coercion Pl(C) = 1 - m(B). */
  plC: number;
  /** Dempster conflict mass K in [0, 1]. */
  conflictK: number;
  /** True when K >= 0.99 and normalization denominator was safely clamped. */
  highConflict: boolean;
}

export interface CusumState {
  sT: number;
  lastTurnScore: number;
  lastTimestampMs: number | null;
  state: RiskState;
}

export interface EvidencePayload {
  turnId: string;
  text: string;
  source: InputSource;
  engine: 'gemini' | 'fallback';
  riskState: RiskState;
  signals: ExtractedSignal[];
  firedInvariants: PtmtlInvariantId[];
  cusumSt: number;
  belC: number;
  plC: number;
}

export interface EvidenceBlock {
  index: number;
  timestampMs: number;
  prevHash: string;
  hash: string;
  payload: EvidencePayload;
}

export interface ChainVerificationResult {
  valid: boolean;
  checkedBlocks: number;
  brokenIndex?: number;
}

export interface GuardianPresenceToken {
  token: string;
  shortTag: string;
  sessionId: string;
  timestampMs: number;
  message: string;
}

export interface TurnRecord {
  turnId: string;
  timestampMs: number;
  text: string;
  source: InputSource;
  engine: 'gemini' | 'fallback';
  latencyMs: number;
  fallbackReason?: string;
  signals: ExtractedSignal[];
  turnScore: number;
  riskState: RiskState;
}

export interface EngineSnapshot {
  sessionId: string;
  turnCount: number;
  riskState: RiskState;
  dempsterShafer: DempsterShaferMass;
  cusum: CusumState;
  firedInvariants: PtmtlTrigger[];
  safeWordProtocolActive: boolean;
  realityAnchors: string[];
  entropyBits: number;
  activeTactics: TacticType[];
  lastEngine: 'gemini' | 'fallback';
  lastLatencyMs: number;
  lastFallbackReason?: string;
  firstTurnTimestampMs: number | null;
  interveneTimestampMs: number | null;
  timeToInterveneMs: number | null;
  evidenceChain: readonly EvidenceBlock[];
  latestHash: string;
  turns: readonly TurnRecord[];
}

export const TACTIC_WEIGHTS: Record<TacticType, number> = {
  AUTHORITY: 0.70,
  ARREST_THREAT: 0.85,
  SECRECY_ISOLATION: 0.78,
  URGENCY: 0.76,
  TRANSFER_DEMAND: 0.88,
  CREDENTIAL_ASK: 0.90,
  REMOTE_ACCESS: 0.90,
  RELATIVE_DISTRESS: 0.72,
  BENIGN_ADVISORY: 0.45,
};
