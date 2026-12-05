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

export interface ExtractedSignal {
  tactic: TacticType;
  speakerRole: SpeakerRole;
  polarity: Polarity;
  confidence: number; // heuristic signal clarity in [0, 1], NOT calibrated probability
  evidenceSpan: string;
}

export interface AnalyzeResponse {
  signals: ExtractedSignal[];
  transcript?: string;
  engine: 'gemini' | 'fallback';
  latencyMs: number;
  fallbackReason?: string;
}

export type ShieldState = 'CALM' | 'WATCH' | 'ALERT' | 'INTERVENE';

export interface DempsterShaferMass {
  mCoercive: number;
  mBenign: number;
  mIgnorance: number;
  beliefCoercive: number;
  plausibilityCoercive: number;
  conflictK: number;
  highConflictFlag: boolean;
}

export interface CusumState {
  score: number;
  thresholdWatch: number;
  thresholdAlert: number;
  thresholdIntervene: number;
  lastTurnScore: number;
  lastTimestampMs: number | null;
  state: ShieldState;
}

export type InvariantId =
  | 'INV-DIGITAL-ARREST'
  | 'INV-SECRECY-ISOLATION'
  | 'INV-CLONED-URGENCY'
  | 'INV-CREDENTIAL-EXTRACTION';

export interface TriggeredInvariant {
  id: InvariantId;
  label: string;
  realityAnchor: string;
  triggeredAtMs: number;
  activatesSafeWord: boolean;
}

export interface TemporalSignalEvent {
  tactic: TacticType;
  polarity: Polarity;
  timestampMs: number;
  evidenceSpan: string;
}

export type CialdiniBucket =
  | 'AUTHORITY'
  | 'URGENCY'
  | 'ISOLATION'
  | 'FEAR'
  | 'CREDENTIAL'
  | 'DISTRESS';

export interface EntropyMetrics {
  shannonBits: number;
  activeBuckets: CialdiniBucket[];
  bucketCounts: Record<CialdiniBucket, number>;
}

export interface ChainBlock {
  index: number;
  timestampMs: number;
  prevHash: string;
  hash: string;
  payload: Record<string, unknown>;
}

export interface ChainVerificationResult {
  valid: boolean;
  checkedBlocks: number;
  brokenIndex?: number;
}

export interface SignedPresenceToken {
  sessionId: string;
  timestampMs: number;
  message: string;
  signatureHex: string;
  shortTag: string;
}

export interface EngineSnapshot {
  sessionId: string;
  state: ShieldState;
  dempsterShafer: DempsterShaferMass;
  cusum: CusumState;
  firedInvariants: TriggeredInvariant[];
  realityAnchor: string | null;
  safeWordActivated: boolean;
  entropy: EntropyMetrics;
  lastEngineUsed: 'gemini' | 'fallback';
  lastLatencyMs: number;
  lastFallbackReason?: string;
  evidenceChain: ChainBlock[];
  chainHeadHash: string;
  turnCount: number;
  firstSignalAtMs: number | null;
  intervenedAtMs: number | null;
  timeToInterveneMs: number | null;
  activeSignals: ExtractedSignal[];
}
