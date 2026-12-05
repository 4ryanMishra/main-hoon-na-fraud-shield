import type {
  ChainBlock,
  ChainVerificationResult,
  SignedPresenceToken,
} from './types';

export const GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Produces deterministic canonical JSON with recursively sorted object keys
 * so hash verification is invariant to JS property insertion order.
 */
export function canonicalJSON(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJSON(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries = keys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalJSON(obj[k])}`);
  return `{${entries.join(',')}}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function createGenesisBlock(
  sessionId: string,
  timestampMs: number,
): Promise<ChainBlock> {
  return appendChainBlock(
    [],
    {
      type: 'SESSION_START',
      sessionId,
    },
    timestampMs,
  );
}

/**
 * Appends a Haber-Stornetta hash-linked block:
 * H_n = SHA-256(H_{n-1} || canonicalJSON(e_n))
 */
export async function appendChainBlock(
  chain: ChainBlock[],
  payload: Record<string, unknown>,
  timestampMs: number,
): Promise<ChainBlock> {
  const index = chain.length;
  const prevHash = index === 0 ? GENESIS_HASH : chain[index - 1].hash;
  const eventRecord = {
    index,
    timestampMs,
    payload,
  };
  const hash = await sha256Hex(`${prevHash}${canonicalJSON(eventRecord)}`);

  return {
    index,
    timestampMs,
    prevHash,
    hash,
    payload,
  };
}

/**
 * Recomputes every block hash from Genesis to tip.
 * Immediately flags the first block index where linkage or payload integrity breaks.
 */
export async function verifyChain(
  chain: ChainBlock[],
): Promise<ChainVerificationResult> {
  let expectedPrevHash = GENESIS_HASH;

  for (let i = 0; i < chain.length; i += 1) {
    const block = chain[i];
    if (block.index !== i || block.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        checkedBlocks: i + 1,
        brokenIndex: i,
      };
    }

    const eventRecord = {
      index: block.index,
      timestampMs: block.timestampMs,
      payload: block.payload,
    };
    const recomputed = await sha256Hex(
      `${block.prevHash}${canonicalJSON(eventRecord)}`,
    );

    if (recomputed !== block.hash) {
      return {
        valid: false,
        checkedBlocks: i + 1,
        brokenIndex: i,
      };
    }

    expectedPrevHash = block.hash;
  }

  return {
    valid: true,
    checkedBlocks: chain.length,
  };
}

/**
 * Generates a WebCrypto SHA-256 signed ephemeral presence token when Aryan
 * clicks "Step Into the Room" so Kajal's UI displays a verifiable attestation tag.
 */
export async function createSignedPresenceToken(
  sessionId: string,
  timestampMs: number,
  localFamilySalt: string,
  message: string,
): Promise<SignedPresenceToken> {
  const material = `${sessionId}|${timestampMs}|${localFamilySalt}|${message}`;
  const signatureHex = await sha256Hex(material);
  return {
    sessionId,
    timestampMs,
    message,
    signatureHex,
    shortTag: signatureHex.slice(0, 12).toUpperCase(),
  };
}
