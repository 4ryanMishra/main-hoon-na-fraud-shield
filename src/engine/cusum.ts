import type { CusumState, ExtractedSignal, ShieldState, TacticType } from './types';

export const CUSUM_SLACK_K = 0.18;
export const CUSUM_DECAY_LAMBDA = 0.008; // per second

export const THRESHOLD_WATCH_UP = 0.45;
export const THRESHOLD_WATCH_DOWN = 0.25;
export const THRESHOLD_ALERT_UP = 1.05;
export const THRESHOLD_ALERT_DOWN = 0.8;
export const THRESHOLD_INTERVENE_UP = 1.75;

const REQUEST_WEIGHTS: Record<TacticType, number> = {
  CREDENTIAL_ASK: 1.0,
  REMOTE_ACCESS: 1.0,
  ARREST_THREAT: 0.95,
  TRANSFER_DEMAND: 0.9,
  SECRECY_ISOLATION: 0.9,
  RELATIVE_DISTRESS: 0.85,
  AUTHORITY: 0.75,
  URGENCY: 0.6,
  BENIGN_ADVISORY: 0,
};

const WARNING_SUPPRESSION_WEIGHT = 0.6;

export function createInitialCusumState(): CusumState {
  return {
    score: 0,
    thresholdWatch: THRESHOLD_WATCH_UP,
    thresholdAlert: THRESHOLD_ALERT_UP,
    thresholdIntervene: THRESHOLD_INTERVENE_UP,
    lastTurnScore: 0,
    lastTimestampMs: null,
    state: 'CALM',
  };
}

/**
 * Computes the polarity-signed turn impulse x_t.
 * Aggregates per distinct (tactic, polarity) using max confidence per turn so
 * multiple phrasings of the same tactic in one sentence do not artificially inflate CUSUM.
 * Request signals contribute positive mass; warning/benign advisories contribute negative mass.
 */
export function computeTurnImpulse(signals: ExtractedSignal[]): number {
  const bestByKey = new Map<string, { signal: ExtractedSignal; conf: number }>();

  for (const signal of signals) {
    const conf = Math.min(1, Math.max(0, signal.confidence));
    const effectivePolarity =
      signal.polarity === 'warning' || signal.tactic === 'BENIGN_ADVISORY'
        ? 'warning'
        : 'request';
    const key = `${signal.tactic}:${effectivePolarity}`;
    const existing = bestByKey.get(key);
    if (!existing || conf > existing.conf) {
      bestByKey.set(key, { signal, conf });
    }
  }

  let impulse = 0;
  for (const { signal, conf } of bestByKey.values()) {
    if (signal.polarity === 'warning' || signal.tactic === 'BENIGN_ADVISORY') {
      impulse -= WARNING_SUPPRESSION_WEIGHT * conf;
    } else {
      const weight = REQUEST_WEIGHTS[signal.tactic] ?? 0.5;
      impulse += weight * conf;
    }
  }
  return impulse;
}

/**
 * Resolves the FSM state with upward/downward hysteresis to prevent boundary flicker.
 * Once INTERVENE is reached, it remains latched for the active call session until reset.
 */
export function resolveHysteresisState(
  prevState: ShieldState,
  score: number,
  hasFiredInvariant: boolean,
): ShieldState {
  if (prevState === 'INTERVENE' || hasFiredInvariant || score >= THRESHOLD_INTERVENE_UP) {
    return 'INTERVENE';
  }

  if (prevState === 'ALERT') {
    if (score >= THRESHOLD_ALERT_DOWN) return 'ALERT';
    if (score >= THRESHOLD_WATCH_DOWN) return 'WATCH';
    return 'CALM';
  }

  if (prevState === 'WATCH') {
    if (score >= THRESHOLD_ALERT_UP) return 'ALERT';
    if (score >= THRESHOLD_WATCH_DOWN) return 'WATCH';
    return 'CALM';
  }

  // prevState === 'CALM'
  if (score >= THRESHOLD_ALERT_UP) return 'ALERT';
  if (score >= THRESHOLD_WATCH_UP) return 'WATCH';
  return 'CALM';
}

/**
 * Applies Page's one-sided CUSUM with exponential temporal decay between turns.
 */
export function updateCusum(
  current: CusumState,
  signals: ExtractedSignal[],
  timestampMs: number,
  hasFiredInvariant: boolean,
): CusumState {
  const deltaSeconds =
    current.lastTimestampMs !== null && timestampMs > current.lastTimestampMs
      ? (timestampMs - current.lastTimestampMs) / 1000
      : 0;

  const decayedPrev =
    deltaSeconds > 0
      ? current.score * Math.exp(-CUSUM_DECAY_LAMBDA * deltaSeconds)
      : current.score;

  const turnImpulse = computeTurnImpulse(signals);
  const nextScore = Math.max(0, decayedPrev + turnImpulse - CUSUM_SLACK_K);
  const nextState = resolveHysteresisState(
    current.state,
    nextScore,
    hasFiredInvariant,
  );

  return {
    ...current,
    score: nextScore,
    lastTurnScore: turnImpulse,
    lastTimestampMs: timestampMs,
    state: nextState,
  };
}
