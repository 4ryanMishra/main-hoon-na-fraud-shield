import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnalyzeResponse } from '../engine/types';

export interface UseDirectAudioCaptureOptions {
  chunkDurationMs?: number;
  onAudioAnalyzed: (
    transcript: string,
    response: AnalyzeResponse,
  ) => void | Promise<void>;
}

export interface UseDirectAudioCaptureResult {
  supported: boolean;
  isCapturing: boolean;
  isUploading: boolean;
  isProcessingFinal: boolean;
  countdownSec: number;
  error: string | null;
  startCapture: (existingStream?: MediaStream | null) => Promise<void>;
  stopCapture: (flushFinal?: boolean) => Promise<void>;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Failed to encode audio blob'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function selectBestAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * Automatic fallback Speaker-Call Audio Capture (5s MediaRecorder chunks -> Gemini).
 * On stop(), preserves and uploads the active recording chunk before releasing MediaStream tracks.
 */
export function useDirectAudioCapture({
  chunkDurationMs = 5000,
  onAudioAnalyzed,
}: UseDirectAudioCaptureOptions): UseDirectAudioCaptureResult {
  const [isCapturing, setIsCapturing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessingFinal, setIsProcessingFinal] = useState(false);
  const [countdownSec, setCountdownSec] = useState(
    Math.round(chunkDurationMs / 1000),
  );
  const [error, setError] = useState<string | null>(null);

  const isCapturingRef = useRef(false);
  const flushFinalRef = useRef(true);
  const streamRef = useRef<MediaStream | null>(null);
  const ownsStreamRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunkTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const stopDoneResolveRef = useRef<(() => void) | null>(null);
  const onAnalyzedRef = useRef(onAudioAnalyzed);

  onAnalyzedRef.current = onAudioAnalyzed;

  const supported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const stopAllTracks = useCallback(() => {
    if (ownsStreamRef.current && streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
    streamRef.current = null;
    ownsStreamRef.current = false;
  }, []);

  const clearTimers = useCallback(() => {
    if (chunkTimerRef.current !== null) {
      window.clearTimeout(chunkTimerRef.current);
      chunkTimerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const uploadBlob = useCallback(async (blob: Blob, mimeType: string) => {
    if (blob.size < 400) return;
    setIsUploading(true);
    try {
      const audioBase64 = await blobToBase64(blob);
      const cleanMime = mimeType.split(';')[0].trim() || 'audio/webm';
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          audioMimeType: cleanMime,
          timestampMs: Date.now(),
        }),
      });

      if (!res.ok) {
        setError(`Audio transcription failed (HTTP ${res.status}).`);
        return;
      }

      const payload = (await res.json()) as AnalyzeResponse;
      if (payload.engine === 'fallback' && payload.fallbackReason) {
        setError(`Audio transcription fallback: ${payload.fallbackReason}`);
      } else {
        setError(null);
      }

      const transcript = (payload.transcript ?? '').trim();
      if (transcript || payload.signals.length > 0) {
        await onAnalyzedRef.current(
          transcript || '[Audio segment processed]',
          payload,
        );
      }
    } catch {
      setError('Could not upload speaker audio chunk to /api/analyze.');
    } finally {
      setIsUploading(false);
    }
  }, []);

  const recordNextSegment = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || !isCapturingRef.current) return;

    const totalSec = Math.max(1, Math.round(chunkDurationMs / 1000));
    setCountdownSec(totalSec);

    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
    }
    countdownTimerRef.current = window.setInterval(() => {
      setCountdownSec((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);

    const preferredMime = selectBestAudioMimeType();
    const recorder = preferredMime
      ? new MediaRecorder(stream, { mimeType: preferredMime })
      : new MediaRecorder(stream);

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = async () => {
      const resolvedMime = recorder.mimeType || preferredMime || 'audio/webm';
      const blob = new Blob(chunks, { type: resolvedMime });

      if (isCapturingRef.current && streamRef.current) {
        void uploadBlob(blob, resolvedMime);
        recordNextSegment();
        return;
      }

      // Stopping: flush the final chunk cleanly before releasing tracks
      try {
        if (flushFinalRef.current && blob.size >= 400) {
          setIsProcessingFinal(true);
          await uploadBlob(blob, resolvedMime);
        }
      } finally {
        setIsProcessingFinal(false);
        clearTimers();
        stopAllTracks();
        if (stopDoneResolveRef.current) {
          const resolve = stopDoneResolveRef.current;
          stopDoneResolveRef.current = null;
          resolve();
        }
      }
    };

    recorderRef.current = recorder;
    recorder.start();

    chunkTimerRef.current = window.setTimeout(() => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    }, chunkDurationMs);
  }, [chunkDurationMs, clearTimers, stopAllTracks, uploadBlob]);

  const stopCapture = useCallback(
    (flushFinal = true): Promise<void> => {
      flushFinalRef.current = flushFinal;
      isCapturingRef.current = false;
      setIsCapturing(false);
      clearTimers();

      const activeRecorder = recorderRef.current;
      recorderRef.current = null;

      if (activeRecorder && activeRecorder.state !== 'inactive') {
        return new Promise<void>((resolve) => {
          stopDoneResolveRef.current = resolve;
          try {
            activeRecorder.stop();
          } catch {
            stopAllTracks();
            stopDoneResolveRef.current = null;
            resolve();
          }
        });
      }

      stopAllTracks();
      return Promise.resolve();
    },
    [clearTimers, stopAllTracks],
  );

  const startCapture = useCallback(
    async (existingStream?: MediaStream | null) => {
      if (!supported) {
        setError('Direct audio capture is not supported in this browser.');
        return;
      }
      if (isCapturingRef.current) return;

      setError(null);
      flushFinalRef.current = true;
      try {
        if (existingStream) {
          streamRef.current = existingStream;
          ownsStreamRef.current = false;
        } else {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          streamRef.current = stream;
          ownsStreamRef.current = true;
        }
        isCapturingRef.current = true;
        setIsCapturing(true);
        recordNextSegment();
      } catch {
        setError('Microphone permission denied for speaker-call capture.');
        stopAllTracks();
      }
    },
    [recordNextSegment, stopAllTracks, supported],
  );

  useEffect(() => {
    return () => {
      isCapturingRef.current = false;
      flushFinalRef.current = false;
      clearTimers();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore unmount cleanup errors
        }
      }
      stopAllTracks();
    };
  }, [clearTimers, stopAllTracks]);

  return {
    supported,
    isCapturing,
    isUploading,
    isProcessingFinal,
    countdownSec,
    error,
    startCapture,
    stopCapture,
  };
}
