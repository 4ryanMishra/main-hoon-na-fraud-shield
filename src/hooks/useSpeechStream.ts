import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseSpeechStreamOptions {
  onFinalChunk: (text: string) => void | Promise<void>;
  flushIntervalMs?: number;
}

export interface UseSpeechStreamResult {
  supported: boolean;
  isListening: boolean;
  interimText: string;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
}

export function useSpeechStream({
  onFinalChunk,
  flushIntervalMs = 3500,
}: UseSpeechStreamOptions): UseSpeechStreamResult {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isListeningRef = useRef(false);
  const pendingBufferRef = useRef<string>('');
  const lastFlushedRef = useRef<string>('');
  const restartTimerRef = useRef<number | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const onFinalChunkRef = useRef(onFinalChunk);

  onFinalChunkRef.current = onFinalChunk;

  const supported = getSpeechRecognitionConstructor() !== null;

  const flushBuffer = useCallback(() => {
    const chunk = pendingBufferRef.current.trim();
    pendingBufferRef.current = '';
    if (!chunk || chunk === lastFlushedRef.current) {
      return;
    }
    lastFlushedRef.current = chunk;
    void onFinalChunkRef.current(chunk);
  }, []);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (flushTimerRef.current !== null) {
      window.clearInterval(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setInterimText('');
    clearTimers();
    flushBuffer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      recognitionRef.current = null;
    }
  }, [clearTimers, flushBuffer]);

  const startRecognitionInstance = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setError('Live speech recognition requires Chrome or Edge.');
      isListeningRef.current = false;
      setIsListening(false);
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalizedNow = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript?.trim() ?? '';
        if (!transcript) continue;

        if (result.isFinal) {
          finalizedNow = finalizedNow ? `${finalizedNow} ${transcript}` : transcript;
        } else {
          interim = interim ? `${interim} ${transcript}` : transcript;
        }
      }

      setInterimText(interim);

      if (finalizedNow) {
        pendingBufferRef.current = pendingBufferRef.current
          ? `${pendingBufferRef.current} ${finalizedNow}`
          : finalizedNow;

        if (/[.!?]$/.test(finalizedNow) && pendingBufferRef.current.length >= 24) {
          flushBuffer();
        }
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'not-allowed') {
        setError('Microphone permission denied. Please allow mic access.');
        stopListening();
      } else if (event.error === 'audio-capture') {
        setError('No microphone detected on this device.');
        stopListening();
      } else if (event.error === 'network') {
        setError('Speech service network error. Check connection.');
      }
      // 'no-speech' and 'aborted' are handled gracefully by auto-restart
    };

    recognition.onend = () => {
      if (isListeningRef.current) {
        restartTimerRef.current = window.setTimeout(() => {
          if (isListeningRef.current) {
            startRecognitionInstance();
          }
        }, 250);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      // Ignore duplicate start race
    }
  }, [flushBuffer, stopListening]);

  const startListening = useCallback(() => {
    if (!supported) {
      setError('Live speech recognition requires Chrome or Edge.');
      return;
    }
    if (isListeningRef.current) return;

    setError(null);
    lastFlushedRef.current = '';
    pendingBufferRef.current = '';
    isListeningRef.current = true;
    setIsListening(true);

    flushTimerRef.current = window.setInterval(() => {
      flushBuffer();
    }, flushIntervalMs);

    startRecognitionInstance();
  }, [flushBuffer, flushIntervalMs, startRecognitionInstance, supported]);

  const toggleListening = useCallback(() => {
    if (isListeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  useEffect(() => {
    return () => {
      isListeningRef.current = false;
      clearTimers();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore unmount cleanup errors
        }
      }
    };
  }, [clearTimers]);

  return {
    supported,
    isListening,
    interimText,
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}
