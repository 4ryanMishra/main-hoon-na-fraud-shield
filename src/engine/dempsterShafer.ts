import type { DempsterShaferMass, ExtractedSignal, TacticType } from './types';

const TACTIC_WEIGHTS: Record<TacticType, number> = {
  CREDENTIAL_ASK: 0.9,
  REMOTE_ACCESS: 0.9,
  ARREST_THREAT: 0.88,
  TRANSFER_DEMAND: 0.85,
  SECRECY_ISOLATION: 0.78,
  RELATIVE_DISTRESS: 0.75,
  AUTHORITY: 0.62,
  URGENCY: 0.55,
  BENIGN_ADVISORY: 0.15,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function createInitialDempsterShafer(): DempsterShaferMass {
  return {
    mCoercive: 0,
    mBenign: 0,
    mIgnorance: 1.0,
    beliefCoercive: 0,
    plausibilityCoercive: 1.0,
    conflictK: 0,
    highConflictFlag: false,
  };
}

/**
 * Maps a single extracted perception signal onto a Dempster-Shafer Basic Probability Assignment
 * over frame Theta = {C (Coercive), B (Benign)}.
 */
export function signalToMass(signal: ExtractedSignal): DempsterShaferMass {
  const confidence = clamp(signal.confidence, 0, 1);

  if (signal.polarity === 'warning' || signal.tactic === 'BENIGN_ADVISORY') {
    const mBenign = clamp(0.45 * confidence, 0, 0.7);
    const mIgnorance = clamp(1 - mBenign, 0, 1);
    return {
      mCoercive: 0,
      mBenign,
      mIgnorance,
      beliefCoercive: 0,
      plausibilityCoercive: 1 - mBenign,
      conflictK: 0,
      highConflictFlag: false,
    };
  }

  const weight = TACTIC_WEIGHTS[signal.tactic] ?? 0.5;
  const mCoercive = clamp(weight * confidence, 0, 0.85);
  const mIgnorance = clamp(1 - mCoercive, 0, 1);

  return {
    mCoercive,
    mBenign: 0,
    mIgnorance,
    beliefCoercive: mCoercive,
    plausibilityCoercive: 1.0,
    conflictK: 0,
    highConflictFlag: false,
  };
}

/**
 * Combines two Basic Probability Assignments using Dempster's Rule of Combination.
 * Clamps normalization denominator at 0.01 when conflict K >= 0.99 to prevent division blowup.
 */
export function combineMasses(
  m1: DempsterShaferMass,
  m2: DempsterShaferMass,
): DempsterShaferMass {
  const conflictK = clamp(
    m1.mCoercive * m2.mBenign + m1.mBenign * m2.mCoercive,
    0,
    1,
  );
  const highConflictFlag = conflictK >= 0.99 || m1.highConflictFlag || m2.highConflictFlag;
  const denom = conflictK >= 0.99 ? 0.01 : 1 - conflictK;

  const rawCoercive =
    (m1.mCoercive * m2.mCoercive +
      m1.mCoercive * m2.mIgnorance +
      m1.mIgnorance * m2.mCoercive) /
    denom;

  const rawBenign =
    (m1.mBenign * m2.mBenign +
      m1.mBenign * m2.mIgnorance +
      m1.mIgnorance * m2.mBenign) /
    denom;

  const rawIgnorance = (m1.mIgnorance * m2.mIgnorance) / denom;

  // Normalize if denominator clamping caused total > 1 while preserving ratios
  const sum = rawCoercive + rawBenign + rawIgnorance;
  const scale = sum > 1.000001 ? 1 / sum : 1;

  const mCoercive = clamp(rawCoercive * scale, 0, 1);
  const mBenign = clamp(rawBenign * scale, 0, 1);
  const mIgnorance = clamp(rawIgnorance * scale, 0, 1);

  return {
    mCoercive,
    mBenign,
    mIgnorance,
    beliefCoercive: mCoercive,
    plausibilityCoercive: clamp(1 - mBenign, 0, 1),
    conflictK,
    highConflictFlag,
  };
}

/**
 * Sequentially combines a turn's extracted signals into the cumulative DS state.
 * Tracks cumulative conflict via 1 - prod(1 - K_step) so conflict remains visible in telemetry.
 */
export function updateDempsterShafer(
  current: DempsterShaferMass,
  signals: ExtractedSignal[],
): DempsterShaferMass {
  if (signals.length === 0) {
    return current;
  }

  let state = { ...current };
  let cumulativeConflict = current.conflictK;

  for (const signal of signals) {
    const turnMass = signalToMass(signal);
    const combined = combineMasses(state, turnMass);
    cumulativeConflict = 1 - (1 - cumulativeConflict) * (1 - combined.conflictK);
    state = {
      ...combined,
      conflictK: clamp(cumulativeConflict, 0, 1),
      highConflictFlag: state.highConflictFlag || combined.highConflictFlag,
    };
  }

  return state;
}
