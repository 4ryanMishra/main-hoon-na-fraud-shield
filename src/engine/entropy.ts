import { ExtractedSignal, TacticType } from './types';

type CialdiniBucket =
  | 'AUTHORITY'
  | 'URGENCY'
  | 'ISOLATION'
  | 'FEAR'
  | 'CREDENTIAL'
  | 'DISTRESS';

function mapToCialdiniBucket(tactic: TacticType): CialdiniBucket | null {
  switch (tactic) {
    case 'AUTHORITY':
      return 'AUTHORITY';
    case 'URGENCY':
    case 'TRANSFER_DEMAND':
      return 'URGENCY';
    case 'SECRECY_ISOLATION':
      return 'ISOLATION';
    case 'ARREST_THREAT':
      return 'FEAR';
    case 'CREDENTIAL_ASK':
    case 'REMOTE_ACCESS':
      return 'CREDENTIAL';
    case 'RELATIVE_DISTRESS':
      return 'DISTRESS';
    case 'BENIGN_ADVISORY':
      return null;
  }
}

/**
 * Computes Cialdini Tactic Diversity Shannon Entropy H(T) in bits
 * across active `polarity === 'request'` coercion signals.
 * Single-topic or benign calls remain at 0.00 bits; multi-vector coercion spikes H(T).
 */
export function computeCialdiniEntropy(
  signals: readonly ExtractedSignal[]
): number {
  const counts = new Map<CialdiniBucket, number>();
  let total = 0;

  for (const signal of signals) {
    if (signal.polarity !== 'request' || signal.tactic === 'BENIGN_ADVISORY') {
      continue;
    }
    const bucket = mapToCialdiniBucket(signal.tactic);
    if (!bucket) continue;
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    total += 1;
  }

  if (total === 0 || counts.size <= 1) {
    return 0;
  }

  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / total;
    entropy -= p * Math.log2(p);
  }

  return Number(entropy.toFixed(4));
}
