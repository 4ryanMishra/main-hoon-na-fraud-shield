/**
 * Browser SpeechSynthesis wrapper for synthetic caller theater.
 * Allows scenario turns to be spoken aloud and immediately interrupted
 * via window.speechSynthesis.cancel() when INTERVENE triggers.
 */
export function speakCallerLine(
  text: string,
  enabled: boolean,
  onEnd?: () => void,
): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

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
    if (onEnd) {
      utterance.onend = () => onEnd();
      utterance.onerror = () => onEnd();
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

export function cancelCallerSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors
  }
}
