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
  onFallbackToAudioCapture?: (reason: string) => void;
  flushIntervalMs?: number;
}

export interface UseSpeechStreamResult {
  supported: boolean;
  isListening: boolean;
  isProcessingFinal: boolean;
  interimText: string;
  error: string | null;
  startListening: () => void;
  stopListening: (flushRemaining?: boolean) => Promise<void>;
  forceFlush: () => Promise<void>;
}

export function useSpeechStream({
  onFinalChunk,
  onFallbackToAudioCapture,
  flushIntervalMs = 2000,
}: UseSpeechStreamOptions): UseSpeechStreamResult {
  const [isListening, setIsListening] = useState(false);
  const [isProcessingFinal, setIsProcessingFinal] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isListeningRef = useRef(false);
  const pendingBufferRef = useRef<string>('');
  const interimTextRef = useRef<string>('');
  const lastFlushedRef = useRef<string>('');
  const restartTimerRef = useRef<number | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const onFinalChunkRef = useRef(onFinalChunk);
  const onFallbackRef = useRef(onFallbackToAudioCapture);

  onFinalChunkRef.current = onFinalChunk;
  onFallbackRef.current = onFallbackToAudioCapture;

  const supported = getSpeechRecognitionConstructor() !== null;

  const flushBuffer = useCallback(async (includeInterim = false) => {
    const finalPart = pendingBufferRef.current.trim();
    pendingBufferRef.current = '';

    const interimPart = includeInterim ? interimTextRef.current.trim() : '';
    if (includeInterim) {
      interimTextRef.current = '';
      setInterimText('');
    }

    const combined = [finalPart, interimPart].filter(Boolean).join(' ').trim();
    if (!combined || combined === lastFlushedRef.current) {
      return;
    }

    lastFlushedRef.current = combined;
    await onFinalChunkRef.current(combined);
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

  const stopListening = useCallback(
    async (flushRemaining = true) => {
      isListeningRef.current = false;
      setIsListening(false);
      clearTimers();

      // Snapshot un-flushed finalized + interim speech BEFORE clearing state
      const remainingFinal = pendingBufferRef.current.trim();
      const remainingInterim = interimTextRef.current.trim();

      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors
        }
        recognitionRef.current = null;
      }

      if (flushRemaining && (remainingFinal || remainingInterim)) {
        setIsProcessingFinal(true);
        try {
          await flushBuffer(true);
        } finally {
          setIsProcessingFinal(false);
        }
      } else {
        pendingBufferRef.current = '';
        interimTextRef.current = '';
        setInterimText('');
      }
    },
    [clearTimers, flushBuffer],
  );

  const startRecognitionInstance = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      void stopListening(false);
      onFallbackRef.current?.('speech_api_unsupported');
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
          finalizedNow = finalizedNow
            ? `${finalizedNow} ${transcript}`
            : transcript;
        } else {
          interim = interim ? `${interim} ${transcript}` : transcript;
        }
      }

      interimTextRef.current = interim;
      setInterimText(interim);

      // Immediately flush any finalized segment without waiting for a long timer
      if (finalizedNow) {
        pendingBufferRef.current = pendingBufferRef.current
          ? `${pendingBufferRef.current} ${finalizedNow}`
          : finalizedNow;
        void flushBuffer(false);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'not-allowed') {
        setError('Microphone permission denied. Please allow mic access.');
        void stopListening(false);
      } else if (event.error === 'audio-capture') {
        setError('No microphone detected on this device.');
        void stopListening(false);
      } else if (
        event.error === 'network' ||
        event.error === 'service-not-allowed'
      ) {
        void stopListening(false);
        onFallbackRef.current?.(`speech_api_${event.error}`);
      }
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
      onFallbackRef.current?.('speech_api_unsupported');
      return;
    }
    if (isListeningRef.current) return;

    setError(null);
    lastFlushedRef.current = '';
    pendingBufferRef.current = '';
    interimTextRef.current = '';
    isListeningRef.current = true;
    setIsListening(true);

    flushTimerRef.current = window.setInterval(() => {
      void flushBuffer(false);
    }, flushIntervalMs);

    startRecognitionInstance();
  }, [flushBuffer, flushIntervalMs, startRecognitionInstance, supported]);

  const forceFlush = useCallback(async () => {
    setIsProcessingFinal(true);
    try {
      await flushBuffer(true);
    } finally {
      setIsProcessingFinal(false);
    }
  }, [flushBuffer]);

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
    isProcessingFinal,
    interimText,
    error,
    startListening,
    stopListening,
    forceFlush,
  };
}
