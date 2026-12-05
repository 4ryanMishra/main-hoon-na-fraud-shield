import type {
  ExtractedSignal,
  InvariantId,
  TacticType,
  TemporalSignalEvent,
  TriggeredInvariant,
} from './types';

export const PTMTL_WINDOW_MS = 120_000;

export const REALITY_ANCHORS: Record<InvariantId, string> = {
  'INV-DIGITAL-ARREST':
    'Fact: Indian police and CBI never conduct arrests over phone or video calls, and never ask for verification transfers.',
  'INV-SECRECY-ISOLATION':
    'Fact: Real officials and banks never forbid you from speaking to your family.',
  'INV-CLONED-URGENCY':
    'Fact: Scammers can clone familiar voices. Always hang up and call back on your saved number.',
  'INV-CREDENTIAL-EXTRACTION':
    'Fact: No bank or officer will ever ask for your OTP, PIN, or screen-sharing access.',
};

const INVARIANT_LABELS: Record<InvariantId, string> = {
  'INV-DIGITAL-ARREST': 'Digital Arrest Pattern',
  'INV-SECRECY-ISOLATION': 'Secrecy & Isolation Pattern',
  'INV-CLONED-URGENCY': 'Cloned Relative Emergency',
  'INV-CREDENTIAL-EXTRACTION': 'Credential / Remote Access Ask',
};

export interface PtmtlShieldState {
  windowEvents: TemporalSignalEvent[];
  firedInvariants: TriggeredInvariant[];
}

export function createInitialPtmtlState(): PtmtlShieldState {
  return {
    windowEvents: [],
    firedInvariants: [],
  };
}

function hasTacticInWindow(
  events: TemporalSignalEvent[],
  tactics: TacticType[],
): boolean {
  return events.some((ev) => tactics.includes(ev.tactic));
}

/**
 * Evaluates bounded past-time Metric Temporal Logic (ptMTL) safety invariants
 * over a 120-second sliding window of strictly `polarity === 'request'` events.
 */
export function updatePtmtlShield(
  current: PtmtlShieldState,
  signals: ExtractedSignal[],
  timestampMs: number,
): PtmtlShieldState {
  const incomingRequestEvents: TemporalSignalEvent[] = signals
    .filter((s) => s.polarity === 'request' && s.tactic !== 'BENIGN_ADVISORY')
    .map((s) => ({
      tactic: s.tactic,
      polarity: s.polarity,
      timestampMs,
      evidenceSpan: s.evidenceSpan,
    }));

  // Keep only events strictly within [timestampMs - 120s, timestampMs]
  const activeWindow = [...current.windowEvents, ...incomingRequestEvents].filter(
    (ev) => timestampMs - ev.timestampMs <= PTMTL_WINDOW_MS && ev.timestampMs <= timestampMs,
  );

  const alreadyFired = new Set(current.firedInvariants.map((inv) => inv.id));
  const newlyFired: TriggeredInvariant[] = [];

  const maybeFire = (id: InvariantId, activatesSafeWord = false) => {
    if (!alreadyFired.has(id)) {
      alreadyFired.add(id);
      newlyFired.push({
        id,
        label: INVARIANT_LABELS[id],
        realityAnchor: REALITY_ANCHORS[id],
        triggeredAtMs: timestampMs,
        activatesSafeWord,
      });
    }
  };

  // INV-DIGITAL-ARREST: AUTHORITY ^ <>_[0,120s](ARREST_THREAT v TRANSFER_DEMAND)
  if (
    hasTacticInWindow(activeWindow, ['AUTHORITY']) &&
    hasTacticInWindow(activeWindow, ['ARREST_THREAT', 'TRANSFER_DEMAND'])
  ) {
    maybeFire('INV-DIGITAL-ARREST', false);
  }

  // INV-SECRECY-ISOLATION: SECRECY_ISOLATION ^ <>_[0,120s](URGENCY v TRANSFER_DEMAND v ARREST_THREAT)
  if (
    hasTacticInWindow(activeWindow, ['SECRECY_ISOLATION']) &&
    hasTacticInWindow(activeWindow, ['URGENCY', 'TRANSFER_DEMAND', 'ARREST_THREAT'])
  ) {
    maybeFire('INV-SECRECY-ISOLATION', false);
  }

  // INV-CLONED-URGENCY: RELATIVE_DISTRESS ^ <>_[0,120s](TRANSFER_DEMAND v URGENCY)
  if (
    hasTacticInWindow(activeWindow, ['RELATIVE_DISTRESS']) &&
    hasTacticInWindow(activeWindow, ['TRANSFER_DEMAND', 'URGENCY'])
  ) {
    maybeFire('INV-CLONED-URGENCY', true);
  }

  // INV-CREDENTIAL-EXTRACTION: CREDENTIAL_ASK v REMOTE_ACCESS (with polarity === 'request')
  if (hasTacticInWindow(activeWindow, ['CREDENTIAL_ASK', 'REMOTE_ACCESS'])) {
    maybeFire('INV-CREDENTIAL-EXTRACTION', false);
  }

  return {
    windowEvents: activeWindow,
    firedInvariants: [...current.firedInvariants, ...newlyFired],
  };
}
