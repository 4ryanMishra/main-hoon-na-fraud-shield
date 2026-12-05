export type GuardianVoiceStatus = 'custom' | 'default' | 'missing';
export type VoiceTier = 'watch' | 'intervene';

export const WATCH_VOICE_URL = '/aryan-watch.mp3';
export const EMERGENCY_VOICE_URL = '/aryan-emergency.mp3';
export const FALLBACK_VOICE_URL = '/aryan-reassure.mp3';

export const WATCH_ENGLISH_VOICE_CAPTION =
  "Mom, it's Aryan. Take a slow breath and don't rush anything on this call. I'm right here.";

export const EMERGENCY_ENGLISH_VOICE_CAPTION =
  "Mom, it's Aryan. Don't be scared, I'm completely safe. No police, CBI, or bank ever arrests on a call or asks for money. Hang up right now and call me.";

// Backwards-compatible alias
export const DEFAULT_ENGLISH_VOICE_CAPTION = EMERGENCY_ENGLISH_VOICE_CAPTION;

const DB_NAME = 'main-hoon-na-voice-vault';
const STORE_NAME = 'recordings';
const CUSTOM_VOICE_KEY = 'aryan-custom';

let audioUnlocked = false;
let sharedAudioContext: AudioContext | null = null;

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open voice vault'));
  });
}

export async function getCustomVoiceBlob(): Promise<Blob | null> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CUSTOM_VOICE_KEY);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveCustomVoiceBlob(blob: Blob): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(blob, CUSTOM_VOICE_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearCustomVoiceBlob(): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(CUSTOM_VOICE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore cleanup errors
  }
}

async function checkFileAvailable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const contentType = res.headers.get('content-type') ?? '';
    return res.ok && !contentType.includes('text/html');
  } catch {
    return false;
  }
}

export async function resolveGuardianVoiceStatus(): Promise<GuardianVoiceStatus> {
  const custom = await getCustomVoiceBlob();
  if (custom && custom.size > 0) {
    return 'custom';
  }
  if (
    (await checkFileAvailable(EMERGENCY_VOICE_URL)) ||
    (await checkFileAvailable(WATCH_VOICE_URL)) ||
    (await checkFileAvailable(FALLBACK_VOICE_URL))
  ) {
    return 'default';
  }
  return 'missing';
}

/**
 * Unlocks WebAudio / HTMLAudio playback inside a user click gesture
 * so auto-playing Aryan's reassurance clip on WATCH/INTERVENE never fails with NotAllowedError.
 */
export function unlockAudio(audioEl?: HTMLAudioElement | null): void {
  if (audioUnlocked) return;
  audioUnlocked = true;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      if (!sharedAudioContext) {
        sharedAudioContext = new AudioCtx();
      }
      if (sharedAudioContext.state === 'suspended') {
        void sharedAudioContext.resume();
      }
      const buffer = sharedAudioContext.createBuffer(1, 1, 22050);
      const source = sharedAudioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(sharedAudioContext.destination);
      source.start(0);
    }
  } catch {
    // Non-fatal if AudioContext is restricted
  }

  if (audioEl) {
    try {
      audioEl.muted = true;
      const p = audioEl.play();
      if (p) {
        void p
          .then(() => {
            audioEl.pause();
            audioEl.currentTime = 0;
            audioEl.muted = false;
          })
          .catch(() => {
            audioEl.muted = false;
          });
      }
    } catch {
      audioEl.muted = false;
    }
  }
}

export interface VoicePlaybackResult {
  played: boolean;
  status: GuardianVoiceStatus;
  tier: VoiceTier;
  objectUrlToRevoke?: string;
}

async function resolveDefaultUrlForTier(tier: VoiceTier): Promise<string | null> {
  const primary = tier === 'watch' ? WATCH_VOICE_URL : EMERGENCY_VOICE_URL;
  if (await checkFileAvailable(primary)) {
    return primary;
  }
  if (await checkFileAvailable(FALLBACK_VOICE_URL)) {
    return FALLBACK_VOICE_URL;
  }
  return null;
}

export function stopGuardianVoice(audioEl: HTMLAudioElement | null): void {
  if (!audioEl) return;
  try {
    audioEl.pause();
    audioEl.currentTime = 0;
  } catch {
    // Ignore pause errors
  }
}

export async function playGuardianVoice(
  audioEl: HTMLAudioElement | null,
  tier: VoiceTier = 'intervene',
): Promise<VoicePlaybackResult> {
  const customBlob = await getCustomVoiceBlob();
  let srcUrl: string | null = null;
  let objectUrlToRevoke: string | undefined;
  let status: GuardianVoiceStatus = 'missing';

  if (tier === 'intervene' && customBlob && customBlob.size > 0) {
    srcUrl = URL.createObjectURL(customBlob);
    objectUrlToRevoke = srcUrl;
    status = 'custom';
  } else {
    const defaultUrl = await resolveDefaultUrlForTier(tier);
    if (defaultUrl) {
      srcUrl = defaultUrl;
      status = customBlob && customBlob.size > 0 ? 'custom' : 'default';
    } else if (customBlob && customBlob.size > 0) {
      srcUrl = URL.createObjectURL(customBlob);
      objectUrlToRevoke = srcUrl;
      status = 'custom';
    }
  }

  if (!srcUrl || !audioEl) {
    return { played: false, status, tier };
  }

  try {
    audioEl.pause();
    audioEl.src = srcUrl;
    audioEl.currentTime = 0;
    audioEl.muted = false;
    await audioEl.play();
    return { played: true, status, tier, objectUrlToRevoke };
  } catch {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
    return { played: false, status, tier };
  }
}

export async function testPlayCustomVoice(
  audioEl: HTMLAudioElement | null,
): Promise<boolean> {
  const customBlob = await getCustomVoiceBlob();
  if (!customBlob || customBlob.size === 0 || !audioEl) {
    return false;
  }
  const url = URL.createObjectURL(customBlob);
  try {
    audioEl.pause();
    audioEl.src = url;
    audioEl.currentTime = 0;
    audioEl.muted = false;
    await audioEl.play();
    audioEl.onended = () => URL.revokeObjectURL(url);
    return true;
  } catch {
    URL.revokeObjectURL(url);
    return false;
  }
}
