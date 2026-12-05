import {
  DempsterShaferMass,
  ExtractedSignal,
  TACTIC_WEIGHTS,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Initial vacuous mass assignment representing total epistemic ignorance:
 * m(C) = 0, m(B) = 0, m(Theta) = 1.0.
 */
export function createInitialMass(): DempsterShaferMass {
  return {
    mC: 0,
    mB: 0,
    mTheta: 1.0,
    belC: 0,
    plC: 1.0,
    conflictK: 0,
    highConflict: false,
  };
}

/**
 * Maps a single extracted perception signal to a basic probability assignment (BPA)
 * over the frame of discernment Theta = {C, B}.
 */
export function signalToMass(signal: ExtractedSignal): DempsterShaferMass {
  const confidence = clamp(signal.confidence, 0, 1);

  if (signal.polarity === 'warning' || signal.tactic === 'BENIGN_ADVISORY') {
    const mB = clamp(0.45 * confidence, 0, 0.70);
    const mTheta = 1 - mB;
    return {
      mC: 0,
      mB,
      mTheta,
      belC: 0,
      plC: 1 - mB,
      conflictK: 0,
      highConflict: false,
    };
  }

  const weight = clamp(TACTIC_WEIGHTS[signal.tactic] ?? 0.5, 0.15, 0.90);
  const mC = clamp(weight * confidence, 0, 0.85);
  const mTheta = 1 - mC;

  return {
    mC,
    mB: 0,
    mTheta,
    belC: mC,
    plC: 1.0,
    conflictK: 0,
    highConflict: false,
  };
}

/**
 * Combines two Basic Probability Assignments using Dempster's Rule of Combination.
 * Clamps the normalization denominator to 0.01 if conflict mass K >= 0.99
 * to prevent division blowup while preserving high-conflict telemetry.
 */
export function combineMasses(
  m1: DempsterShaferMass,
  m2: DempsterShaferMass
): DempsterShaferMass {
  const conflictK = clamp(m1.mC * m2.mB + m1.mB * m2.mC, 0, 1);
  const highConflict = conflictK >= 0.99;
  const denom = highConflict ? 0.01 : 1 - conflictK;

  const rawMC =
    (m1.mC * m2.mC + m1.mC * m2.mTheta + m1.mTheta * m2.mC) / denom;
  const rawMB =
    (m1.mB * m2.mB + m1.mB * m2.mTheta + m1.mTheta * m2.mB) / denom;
  const rawMTheta = (m1.mTheta * m2.mTheta) / denom;

  const mC = clamp(rawMC, 0, 1);
  const mB = clamp(rawMB, 0, 1);
  const mTheta = clamp(rawMTheta, 0, 1);

  return {
    mC,
    mB,
    mTheta,
    belC: mC,
    plC: clamp(1 - mB, mC, 1),
    conflictK,
    highConflict: highConflict || m1.highConflict || m2.highConflict,
  };
}

/**
 * Sequentially folds a batch of extracted signals into the cumulative DS mass state.
 * Tracks the highest conflict mass observed in this update step (or retains prior
 * non-zero conflict telemetry if no new conflict occurred? No — returns the step's
 * observed conflictK when signals conflict, or retains previous conflictK if > 0
 * when no conflicting mass is introduced? Wait: let's track step conflict cleanly:
 * each combineMasses returns the exact K for that pairwise combination, and we report
 * the max K encountered across the turn's combinations or the cumulative state).
 */
export function updateDempsterShafer(
  current: DempsterShaferMass,
  signals: readonly ExtractedSignal[]
): DempsterShaferMass {
  if (signals.length === 0) {
    return current;
  }

  let acc = current;
  let maxStepConflict = 0;

  for (const signal of signals) {
    const nextMass = signalToMass(signal);
    acc = combineMasses(acc, nextMass);
    if (acc.conflictK > maxStepConflict) {
      maxStepConflict = acc.conflictK;
    }
  }

  return {
    ...acc,
    conflictK: maxStepConflict > 0 ? maxStepConflict : acc.conflictK,
  };
}
