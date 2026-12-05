import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseAcousticMeterResult {
  level: number; // 0..100 smoothed RMS level
  stream: MediaStream | null;
  error: string | null;
  startMeter: () => Promise<MediaStream | null>;
  stopMeter: () => void;
}

/**
 * Lightweight Web Audio AnalyserNode meter that provides a live moving acoustic
 * level bar while sharing/owning the mic stream cleanly and releasing all tracks on stop.
 */
export function useAcousticMeter(): UseAcousticMeterResult {
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLevel(0);
  }, []);

  const startMeter = useCallback(async (): Promise<MediaStream | null> => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone access is unavailable in this browser.');
      return null;
    }

    if (streamRef.current) {
      return streamRef.current;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        let smoothed = 0;

        const tick = () => {
          if (!audioCtxRef.current) return;
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i += 1) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          const instant = Math.min(100, Math.round(rms * 380));
          smoothed = smoothed * 0.65 + instant * 0.35;
          setLevel(Math.round(smoothed));
          rafRef.current = window.requestAnimationFrame(tick);
        };

        rafRef.current = window.requestAnimationFrame(tick);
      }

      return stream;
    } catch {
      setError('Microphone permission denied.');
      stopMeter();
      return null;
    }
  }, [stopMeter]);

  useEffect(() => {
    return () => {
      stopMeter();
    };
  }, [stopMeter]);

  return {
    level,
    stream: streamRef.current,
    error,
    startMeter,
    stopMeter,
  };
}
