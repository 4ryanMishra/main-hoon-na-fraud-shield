import {
  CusumState,
  ExtractedSignal,
  RiskState,
  TACTIC_WEIGHTS,
} from './types';

export const CUSUM_SLACK_K = 0.18;
export const CUSUM_DECAY_LAMBDA = 0.008; // per second

export const CUSUM_THRESHOLDS = {
  CALM_TO_WATCH: 0.45,
  WATCH_TO_CALM: 0.25,
  WATCH_TO_ALERT: 1.05,
  ALERT_TO_WATCH: 0.80,
  ALERT_TO_INTERVENE: 1.75,
  INTERVENE_TO_ALERT: 1.35,
} as const;

export function createInitialCusumState(): CusumState {
  return {
    sT: 0,
    lastTurnScore: 0,
    lastTimestampMs: null,
    state: 'CALM',
  };
}

/**
 * Computes the polarity-signed turn score x_t.
 * Request signals contribute positively; warning/advisory signals contribute negatively.
 * Pure warning turns yield x_t <= 0, clamping S_t to 0 mathematically.
 */
export function computeTurnScore(signals: readonly ExtractedSignal[]): number {
  let score = 0;
  for (const signal of signals) {
    const conf = Math.min(1, Math.max(0, signal.confidence));
    if (signal.polarity === 'warning' || signal.tactic === 'BENIGN_ADVISORY') {
      score -= 0.45 * conf;
    } else {
      const weight = TACTIC_WEIGHTS[signal.tactic] ?? 0.5;
      score += weight * conf;
    }
  }
  return score;
}

/**
 * Applies hysteresis thresholds to transition the FSM risk state cleanly without flicker.
 * Hard ptMTL invariants force INTERVENE regardless of S_t magnitude.
 */
export function resolveHysteresisState(
  prevState: RiskState,
  sT: number,
  ptmtlTriggered: boolean
): RiskState {
  if (ptmtlTriggered || sT >= CUSUM_THRESHOLDS.ALERT_TO_INTERVENE) {
    return 'INTERVENE';
  }

  switch (prevState) {
    case 'CALM': {
      if (sT >= CUSUM_THRESHOLDS.WATCH_TO_ALERT) return 'ALERT';
      if (sT >= CUSUM_THRESHOLDS.CALM_TO_WATCH) return 'WATCH';
      return 'CALM';
    }
    case 'WATCH': {
      if (sT >= CUSUM_THRESHOLDS.WATCH_TO_ALERT) return 'ALERT';
      if (sT < CUSUM_THRESHOLDS.WATCH_TO_CALM) return 'CALM';
      return 'WATCH';
    }
    case 'ALERT': {
      if (sT < CUSUM_THRESHOLDS.WATCH_TO_CALM) return 'CALM';
      if (sT < CUSUM_THRESHOLDS.ALERT_TO_WATCH) return 'WATCH';
      return 'ALERT';
    }
    case 'INTERVENE': {
      if (sT < CUSUM_THRESHOLDS.WATCH_TO_CALM) return 'CALM';
      if (sT < CUSUM_THRESHOLDS.ALERT_TO_WATCH) return 'WATCH';
      if (sT < CUSUM_THRESHOLDS.INTERVENE_TO_ALERT) return 'ALERT';
      return 'INTERVENE';
    }
  }
}

/**
 * Page's One-Sided CUSUM update with exponential temporal decay and hysteresis.
 */
export function updateCusum(
  prev: CusumState,
  signals: readonly ExtractedSignal[],
  timestampMs: number,
  ptmtlTriggered: boolean
): CusumState {
  const dtSeconds =
    prev.lastTimestampMs !== null
      ? Math.max(0, (timestampMs - prev.lastTimestampMs) / 1000)
      : 0;

  const decayedPrev = prev.sT * Math.exp(-CUSUM_DECAY_LAMBDA * dtSeconds);
  const turnScore = computeTurnScore(signals);
  const sT = Math.max(0, decayedPrev + turnScore - CUSUM_SLACK_K);
  const state = resolveHysteresisState(prev.state, sT, ptmtlTriggered);

  return {
    sT,
    lastTurnScore: turnScore,
    lastTimestampMs: timestampMs,
    state,
  };
}
