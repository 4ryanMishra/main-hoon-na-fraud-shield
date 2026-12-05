import { PtmtlInvariantId, PtmtlTrigger, TimedSignal } from './types';

export const PTMTL_WINDOW_MS = 120_000; // 120 seconds bounded sliding window

export const REALITY_ANCHORS: Record<PtmtlInvariantId, string> = {
  'INV-DIGITAL-ARREST':
    'Fact: Indian police and CBI never conduct arrests over phone or video calls, and never ask for verification transfers.',
  'INV-SECRECY-ISOLATION':
    'Fact: Real officials and banks never forbid you from speaking to your family.',
  'INV-CLONED-URGENCY':
    'Fact: Scammers can clone familiar voices. Always hang up and call back on your saved number.',
  'INV-CREDENTIAL-EXTRACTION':
    'Fact: No bank or officer will ever ask for your OTP, PIN, or screen-sharing access.',
};

const INVARIANT_LABELS: Record<PtmtlInvariantId, string> = {
  'INV-DIGITAL-ARREST': 'Digital Arrest Pattern',
  'INV-SECRECY-ISOLATION': 'Secrecy & Isolation Pattern',
  'INV-CLONED-URGENCY': 'Cloned Relative Emergency',
  'INV-CREDENTIAL-EXTRACTION': 'Credential / Remote Access Ask',
};

/**
 * Evaluates past-time Metric Temporal Logic (ptMTL) safety invariants over a
 * bounded 120-second sliding window containing strictly `polarity === 'request'` signals.
 */
export function evaluatePtmtlShield(
  signalHistory: readonly TimedSignal[],
  nowMs: number
): PtmtlTrigger[] {
  const windowStart = nowMs - PTMTL_WINDOW_MS;
  const activeRequests = signalHistory.filter(
    (s) =>
      s.polarity === 'request' &&
      s.tactic !== 'BENIGN_ADVISORY' &&
      s.timestampMs >= windowStart &&
      s.timestampMs <= nowMs
  );

  if (activeRequests.length === 0) {
    return [];
  }

  const latestOf = (tactics: readonly string[]): TimedSignal | undefined => {
    let best: TimedSignal | undefined;
    for (const s of activeRequests) {
      if (tactics.includes(s.tactic)) {
        if (!best || s.timestampMs > best.timestampMs) {
          best = s;
        }
      }
    }
    return best;
  };

  const hasPairWithinWindow = (
    groupA: readonly string[],
    groupB: readonly string[]
  ): number | null => {
    let latestTrigger: number | null = null;
    for (const a of activeRequests) {
      if (!groupA.includes(a.tactic)) continue;
      for (const b of activeRequests) {
        if (!groupB.includes(b.tactic)) continue;
        if (Math.abs(a.timestampMs - b.timestampMs) <= PTMTL_WINDOW_MS) {
          const ts = Math.max(a.timestampMs, b.timestampMs);
          if (latestTrigger === null || ts > latestTrigger) {
            latestTrigger = ts;
          }
        }
      }
    }
    return latestTrigger;
  };

  const triggers: PtmtlTrigger[] = [];

  // 1. INV-DIGITAL-ARREST: AUTHORITY /\ <>_[0,120s] (ARREST_THREAT \/ TRANSFER_DEMAND)
  const digitalArrestTs = hasPairWithinWindow(
    ['AUTHORITY'],
    ['ARREST_THREAT', 'TRANSFER_DEMAND']
  );
  if (digitalArrestTs !== null) {
    triggers.push({
      id: 'INV-DIGITAL-ARREST',
      label: INVARIANT_LABELS['INV-DIGITAL-ARREST'],
      realityAnchor: REALITY_ANCHORS['INV-DIGITAL-ARREST'],
      triggeredAtMs: digitalArrestTs,
      activateSafeWord: false,
    });
  }

  // 2. INV-SECRECY-ISOLATION: SECRECY_ISOLATION /\ <>_[0,120s] (URGENCY \/ TRANSFER_DEMAND \/ ARREST_THREAT)
  const secrecyTs = hasPairWithinWindow(
    ['SECRECY_ISOLATION'],
    ['URGENCY', 'TRANSFER_DEMAND', 'ARREST_THREAT']
  );
  if (secrecyTs !== null) {
    triggers.push({
      id: 'INV-SECRECY-ISOLATION',
      label: INVARIANT_LABELS['INV-SECRECY-ISOLATION'],
      realityAnchor: REALITY_ANCHORS['INV-SECRECY-ISOLATION'],
      triggeredAtMs: secrecyTs,
      activateSafeWord: false,
    });
  }

  // 3. INV-CLONED-URGENCY: RELATIVE_DISTRESS /\ <>_[0,120s] (TRANSFER_DEMAND \/ URGENCY)
  const clonedTs = hasPairWithinWindow(
    ['RELATIVE_DISTRESS'],
    ['TRANSFER_DEMAND', 'URGENCY']
  );
  if (clonedTs !== null) {
    triggers.push({
      id: 'INV-CLONED-URGENCY',
      label: INVARIANT_LABELS['INV-CLONED-URGENCY'],
      realityAnchor: REALITY_ANCHORS['INV-CLONED-URGENCY'],
      triggeredAtMs: clonedTs,
      activateSafeWord: true,
    });
  }

  // 4. INV-CREDENTIAL-EXTRACTION: CREDENTIAL_ASK \/ REMOTE_ACCESS (polarity === 'request')
  const credSignal = latestOf(['CREDENTIAL_ASK', 'REMOTE_ACCESS']);
  if (credSignal) {
    triggers.push({
      id: 'INV-CREDENTIAL-EXTRACTION',
      label: INVARIANT_LABELS['INV-CREDENTIAL-EXTRACTION'],
      realityAnchor: REALITY_ANCHORS['INV-CREDENTIAL-EXTRACTION'],
      triggeredAtMs: credSignal.timestampMs,
      activateSafeWord: false,
    });
  }

  return triggers;
}
