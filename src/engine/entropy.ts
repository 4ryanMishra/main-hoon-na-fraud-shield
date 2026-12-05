import type { CialdiniBucket, EntropyMetrics, ExtractedSignal, TacticType } from './types';

const ALL_BUCKETS: CialdiniBucket[] = [
  'AUTHORITY',
  'URGENCY',
  'ISOLATION',
  'FEAR',
  'CREDENTIAL',
  'DISTRESS',
];

const TACTIC_TO_BUCKET: Partial<Record<TacticType, CialdiniBucket>> = {
  AUTHORITY: 'AUTHORITY',
  URGENCY: 'URGENCY',
  TRANSFER_DEMAND: 'URGENCY',
  SECRECY_ISOLATION: 'ISOLATION',
  ARREST_THREAT: 'FEAR',
  CREDENTIAL_ASK: 'CREDENTIAL',
  REMOTE_ACCESS: 'CREDENTIAL',
  RELATIVE_DISTRESS: 'DISTRESS',
};

export function createInitialEntropy(): EntropyMetrics {
  return {
    shannonBits: 0,
    activeBuckets: [],
    bucketCounts: {
      AUTHORITY: 0,
      URGENCY: 0,
      ISOLATION: 0,
      FEAR: 0,
      CREDENTIAL: 0,
      DISTRESS: 0,
    },
  };
}

/**
 * Computes Shannon Entropy H(T) = -sum(p_i * log2(p_i)) over Cialdini coercion buckets
 * for active `polarity === 'request'` signals. Single-topic or benign calls remain near 0.00 bits.
 */
export function computeCialdiniEntropy(signals: ExtractedSignal[]): EntropyMetrics {
  const bucketCounts: Record<CialdiniBucket, number> = {
    AUTHORITY: 0,
    URGENCY: 0,
    ISOLATION: 0,
    FEAR: 0,
    CREDENTIAL: 0,
    DISTRESS: 0,
  };

  let total = 0;
  for (const signal of signals) {
    if (signal.polarity !== 'request' || signal.tactic === 'BENIGN_ADVISORY') {
      continue;
    }
    const bucket = TACTIC_TO_BUCKET[signal.tactic];
    if (bucket) {
      bucketCounts[bucket] += 1;
      total += 1;
    }
  }

  if (total === 0) {
    return createInitialEntropy();
  }

  const activeBuckets = ALL_BUCKETS.filter((b) => bucketCounts[b] > 0);
  let entropy = 0;

  for (const bucket of activeBuckets) {
    const p = bucketCounts[bucket] / total;
    if (p > 0) {
      entropy -= p * Math.log2(p);
    }
  }

  // Guard against -0
  const shannonBits = entropy <= 1e-12 ? 0 : Number(entropy.toFixed(4));

  return {
    shannonBits,
    activeBuckets,
    bucketCounts,
  };
}
