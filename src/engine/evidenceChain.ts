import {
  ChainVerificationResult,
  EvidenceBlock,
  EvidencePayload,
  GuardianPresenceToken,
} from './types';

export const GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Deterministic canonical JSON serialization with sorted object keys
 * so hash verification never varies with property insertion order.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const entries = keys
    .filter((k) => record[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`);
  return `{${entries.join(',')}}`;
}

/**
 * Computes lowercase hex SHA-256 digest via WebCrypto (`crypto.subtle`).
 */
export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeBlockHash(
  prevHash: string,
  index: number,
  timestampMs: number,
  payload: EvidencePayload
): Promise<string> {
  const body = canonicalJson({ index, timestampMs, payload });
  return sha256Hex(`${prevHash}${body}`);
}

/**
 * Appends a tamper-evident Haber-Stornetta hash-chained block to the ledger.
 */
export async function appendEvidenceBlock(
  chain: readonly EvidenceBlock[],
  payload: EvidencePayload,
  timestampMs: number
): Promise<EvidenceBlock[]> {
  const index = chain.length;
  const prevHash = index === 0 ? GENESIS_HASH : chain[index - 1].hash;
  const hash = await computeBlockHash(prevHash, index, timestampMs, payload);

  const block: EvidenceBlock = {
    index,
    timestampMs,
    prevHash,
    hash,
    payload,
  };

  return [...chain, block];
}

/**
 * Recomputes every SHA-256 block digest from genesis to verify integrity.
 */
export async function verifyChain(
  chain: readonly EvidenceBlock[]
): Promise<ChainVerificationResult> {
  let expectedPrev = GENESIS_HASH;

  for (let i = 0; i < chain.length; i++) {
    const block = chain[i];
    if (block.index !== i || block.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedBlocks: i + 1,
        brokenIndex: i,
      };
    }

    const recomputed = await computeBlockHash(
      block.prevHash,
      block.index,
      block.timestampMs,
      block.payload
    );

    if (recomputed !== block.hash) {
      return {
        valid: false,
        checkedBlocks: i + 1,
        brokenIndex: i,
      };
    }

    expectedPrev = block.hash;
  }

  return {
    valid: true,
    checkedBlocks: chain.length,
  };
}

/**
 * Generates an ephemeral WebCrypto SHA-256 signed guardian presence token
 * when Aryan steps into Kajal's Witness Room.
 */
export async function signGuardianPresence(params: {
  sessionId: string;
  timestampMs: number;
  localFamilySalt: string;
  message: string;
}): Promise<GuardianPresenceToken> {
  const { sessionId, timestampMs, localFamilySalt, message } = params;
  const raw = `${sessionId}|${timestampMs}|${localFamilySalt}|${message}`;
  const token = await sha256Hex(raw);
  return {
    token,
    shortTag: token.slice(0, 12).toUpperCase(),
    sessionId,
    timestampMs,
    message,
  };
}
