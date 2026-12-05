/**
 * Speech-synchronized synthetic caller wrapper.
 * Returns a Promise that resolves cleanly on utterance.onend (with a word-count
 * safety timeout) or immediately if cancelled via cancelCallerSpeech().
 */

let activeCancelResolver: (() => void) | null = null;
let activeTimer: number | null = null;

function clearPendingSpeech() {
  if (activeTimer !== null) {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (activeCancelResolver) {
    const resolve = activeCancelResolver;
    activeCancelResolver = null;
    resolve();
  }
}

export function speakCallerLine(
  text: string,
  enabled: boolean,
): Promise<void> {
  clearPendingSpeech();

  if (
    !enabled ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window)
  ) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (activeTimer !== null) {
        window.clearTimeout(activeTimer);
        activeTimer = null;
      }
      if (activeCancelResolver === finish) {
        activeCancelResolver = null;
      }
      resolve();
    };

    activeCancelResolver = finish;

    const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
    const safetyTimeoutMs = Math.max(2500, wordCount * 460 + 1400);
    activeTimer = window.setTimeout(finish, safetyTimeoutMs);

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang === 'en-IN') ??
        voices.find((v) => v.lang.startsWith('en-')) ??
        null;
      if (preferred) {
        utterance.voice = preferred;
        utterance.lang = preferred.lang;
      } else {
        utterance.lang = 'en-IN';
      }
      utterance.rate = 1.02;
      utterance.pitch = 0.95;
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    } catch {
      finish();
    }
  });
}

export function cancelCallerSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
  clearPendingSpeech();
}
