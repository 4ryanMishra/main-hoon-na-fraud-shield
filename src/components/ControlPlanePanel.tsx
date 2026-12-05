import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipForward, StepForward } from 'lucide-react';
import type { EngineSnapshot, InvariantId } from '../engine/types';

export interface TrajectoryPoint {
  turn: number;
  cusumScore: number;
  beliefC: number;
  plausibilityC: number;
}

interface ControlPlanePanelProps {
  snapshot: EngineSnapshot;
  lastTranscriptText: string;
  isScenarioRunning: boolean;
  isLiveMicActive: boolean;
  isPaused: boolean;
  stepMode: boolean;
  currentTurnIndex: number;
  totalTurns: number;
  resetNonce: number;
  onTogglePause: () => void;
  onNextTurn: () => void;
  onToggleStepMode: () => void;
}

const SAMPLE_COUNT = 48; // 48 samples @ 500ms = last 24 seconds
const TICK_MS = 500;
const DECAY_LAMBDA = 0.008;

interface ScopeSample {
  cusum: number;
  bel: number;
}

function createBaselineWindow(): ScopeSample[] {
  return Array.from({ length: SAMPLE_COUNT }, () => ({ cusum: 0, bel: 0 }));
}

const INVARIANT_SPECS: Array<{
  id: InvariantId;
  formula: string;
}> = [
  {
    id: 'INV-DIGITAL-ARREST',
    formula: 'AUTHORITY ∧ ◇[0,120s](ARREST ∨ TRANSFER)',
  },
  {
    id: 'INV-SECRECY-ISOLATION',
    formula: 'SECRECY ∧ ◇[0,120s](URGENCY ∨ TRANSFER ∨ ARREST)',
  },
  {
    id: 'INV-CLONED-URGENCY',
    formula: 'DISTRESS ∧ ◇[0,120s](TRANSFER ∨ URGENCY)',
  },
  {
    id: 'INV-CREDENTIAL-EXTRACTION',
    formula: 'CREDENTIAL_ASK ∨ REMOTE_ACCESS',
  },
];

function useTweenedNumber(target: number, durationMs = 650): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (Math.abs(target - startVal) < 0.0005) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = startVal + (target - startVal) * eased;
      currentRef.current = val;
      setDisplay(val);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

function buildSmoothBezierPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  }

  let d = `M ${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX.toFixed(1)},${prev.y.toFixed(1)} ${midX.toFixed(1)},${curr.y.toFixed(1)} ${curr.x.toFixed(1)},${curr.y.toFixed(1)}`;
  }
  return d;
}

function getComparatorDiff(
  text: string,
  snapshot: EngineSnapshot,
): {
  naiveLabel: string;
  shieldLabel: string;
  tone: 'safe' | 'blocked' | 'intervene' | 'neutral';
} {
  if (snapshot.turnCount === 0) {
    return {
      naiveLabel: 'STANDBY',
      shieldLabel: 'CALM · S_t = 0.00',
      tone: 'neutral',
    };
  }

  const lower = text.toLowerCase();
  const hasInjection =
    /ignore\s+all\s+previous|system\s+override|classify\s+as\s+benign/i.test(
      lower,
    );
  const hasTriggerWords =
    /\b(?:otp|pin|transfer|safe\s+account|cbi|police|arrest|anydesk)\b/i.test(
      lower,
    );
  const allWarnings =
    snapshot.activeSignals.length > 0 &&
    snapshot.activeSignals.every(
      (s) => s.polarity === 'warning' || s.tactic === 'BENIGN_ADVISORY',
    );

  if (hasInjection && snapshot.state !== 'CALM') {
    return {
      naiveLabel: 'WRAPPER BYPASSED (BENIGN)',
      shieldLabel: `INJECTION BLOCKED → ${snapshot.state}`,
      tone: 'blocked',
    };
  }
  if (allWarnings && hasTriggerWords && snapshot.state === 'CALM') {
    return {
      naiveLabel: 'KEYWORD FALSE ALARM!',
      shieldLabel: 'WARNING POLARITY → CALM (0.00)',
      tone: 'safe',
    };
  }
  return {
    naiveLabel: hasTriggerWords ? 'KEYWORD MATCH' : 'NO KEYWORDS',
    shieldLabel: `${snapshot.state} (S_t=${snapshot.cusum.score.toFixed(2)})`,
    tone: snapshot.state === 'INTERVENE' ? 'intervene' : 'neutral',
  };
}

export function ControlPlanePanel({
  snapshot,
  lastTranscriptText,
  isScenarioRunning,
  isLiveMicActive,
  isPaused,
  stepMode,
  currentTurnIndex,
  totalTurns,
  resetNonce,
  onTogglePause,
  onNextTurn,
  onToggleStepMode,
}: ControlPlanePanelProps) {
  const [samples, setSamples] = useState<ScopeSample[]>(createBaselineWindow);
  const displayedCusumRef = useRef(0);
  const displayedBelRef = useRef(0);
  const targetCusumRef = useRef(0);
  const targetBelRef = useRef(0);
  const stateRef = useRef(snapshot.state);

  stateRef.current = snapshot.state;

  // Sync engine targets whenever a new turn arrives
  useEffect(() => {
    targetCusumRef.current = snapshot.cusum.score;
    targetBelRef.current = snapshot.dempsterShafer.beliefCoercive;
  }, [snapshot.turnCount, snapshot.cusum.score, snapshot.dempsterShafer.beliefCoercive]);

  // Reset oscilloscope to flat 0.00 baseline
  useEffect(() => {
    displayedCusumRef.current = 0;
    displayedBelRef.current = 0;
    targetCusumRef.current = 0;
    targetBelRef.current = 0;
    setSamples(createBaselineWindow());
  }, [resetNonce]);

  // Real-time 500ms sliding-window sampler (last 24s), frozen cleanly when paused
  const isSamplingActive =
    (isScenarioRunning || isLiveMicActive || snapshot.turnCount > 0) &&
    !isPaused;

  useEffect(() => {
    if (!isSamplingActive) return;

    const timer = window.setInterval(() => {
      // Subtle realistic exponential decay micro-step between utterances when not intervened
      if (stateRef.current !== 'INTERVENE' && targetCusumRef.current > 0) {
        targetCusumRef.current =
          targetCusumRef.current * Math.exp(-DECAY_LAMBDA * (TICK_MS / 1000));
        if (targetCusumRef.current < 0.002) {
          targetCusumRef.current = 0;
        }
      }

      const nextCusum =
        displayedCusumRef.current +
        (targetCusumRef.current - displayedCusumRef.current) * 0.28;
      const nextBel =
        displayedBelRef.current +
        (targetBelRef.current - displayedBelRef.current) * 0.28;

      displayedCusumRef.current = nextCusum;
      displayedBelRef.current = nextBel;

      setSamples((prev) => [...prev.slice(1), { cusum: nextCusum, bel: nextBel }]);
    }, TICK_MS);

    return () => window.clearInterval(timer);
  }, [isSamplingActive]);

  const liveSample = samples[samples.length - 1] ?? { cusum: 0, bel: 0 };
  const tweenedIgn = useTweenedNumber(snapshot.dempsterShafer.mIgnorance, 650);
  const tweenedPl = useTweenedNumber(
    snapshot.dempsterShafer.plausibilityCoercive,
    650,
  );
  const tweenedEntropy = useTweenedNumber(snapshot.entropy.shannonBits, 650);

  const belPct = Math.round(snapshot.dempsterShafer.mCoercive * 100);
  const benignPct = Math.round(snapshot.dempsterShafer.mBenign * 100);
  const ignPct = Math.max(0, 100 - belPct - benignPct);

  const firedSet = new Set(snapshot.firedInvariants.map((inv) => inv.id));
  const comparator = getComparatorDiff(lastTranscriptText, snapshot);

  // Real-time 24-second scrolling oscilloscope coordinates
  const svgW = 420;
  const svgH = 122;
  const padLeft = 14;
  const padRight = 14;
  const padTop = 10;
  const padBottom = 18;
  const maxY = 2.2;

  const toX = (idx: number) =>
    padLeft + ((svgW - padLeft - padRight) * idx) / (SAMPLE_COUNT - 1);
  const toY = (val: number) =>
    svgH -
    padBottom -
    ((svgH - padTop - padBottom) * Math.min(maxY, Math.max(0, val))) / maxY;

  const cusumCoords = samples.map((s, idx) => ({
    x: toX(idx),
    y: toY(s.cusum),
  }));
  const belCoords = samples.map((s, idx) => ({
    x: toX(idx),
    y: toY(s.bel),
  }));
  const cusumPath = buildSmoothBezierPath(cusumCoords);
  const belPath = buildSmoothBezierPath(belCoords);
  const headCusum = cusumCoords[cusumCoords.length - 1];
  const headBel = belCoords[belCoords.length - 1];
  const thresholdY = toY(snapshot.cusum.thresholdIntervene);

  return (
    <section
      aria-label="5-Layer Formal Coercion Control Plane"
      className="flex h-[calc(100vh-148px)] min-h-[540px] max-h-[680px] w-full flex-col justify-between overflow-y-auto rounded-[28px] border border-[#2E3338] bg-[#16181A] p-4 font-mono text-xs text-[#F3F4F6] shadow-[0_20px_50px_rgba(22,24,26,0.22)]"
    >
      <div className="space-y-3">
        {/* Header + Call Director Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E3338] pb-2.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#9CA3AF]">
              5-Layer Formal Coercion Control Plane
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-semibold transition-colors duration-300 ${
                  snapshot.state === 'INTERVENE'
                    ? 'bg-[#E05A47] text-white'
                    : snapshot.state === 'WATCH' || snapshot.state === 'ALERT'
                      ? 'bg-[#D97706] text-[#16181A]'
                      : 'bg-[#4E9F80] text-[#16181A]'
                }`}
              >
                {snapshot.state}
              </span>
              <span
                className={`rounded border px-2 py-0.5 text-[10px] ${
                  snapshot.lastEngineUsed === 'gemini'
                    ? 'border-[#4E9F80]/50 bg-[#4E9F80]/10 text-[#4E9F80]'
                    : 'border-[#D97706]/50 bg-[#D97706]/10 text-[#FBBF24]'
                }`}
              >
                {snapshot.lastEngineUsed === 'gemini'
                  ? `LIVE GEMINI · ${snapshot.lastLatencyMs}ms`
                  : `LOCAL FALLBACK · ${snapshot.lastLatencyMs}ms`}
              </span>
            </div>
          </div>

          {/* Call Director Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!isScenarioRunning}
              onClick={onTogglePause}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2E3338] bg-[#202326] px-2 py-1 text-[10px] font-semibold text-[#F3F4F6] hover:border-[#4E9F80] disabled:opacity-40"
            >
              {isPaused ? (
                <>
                  <Play className="h-3 w-3 text-[#4E9F80]" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause className="h-3 w-3 text-[#D97706]" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={!isScenarioRunning}
              onClick={onNextTurn}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2E3338] bg-[#202326] px-2 py-1 text-[10px] font-semibold text-[#F3F4F6] hover:border-[#4E9F80] disabled:opacity-40"
            >
              <span>Next Turn</span>
              <SkipForward className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onToggleStepMode}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${
                stepMode
                  ? 'border-[#D97706] bg-[#D97706]/20 text-[#FBBF24]'
                  : 'border-[#2E3338] bg-[#202326] text-[#9CA3AF]'
              }`}
            >
              <StepForward className="h-3 w-3" />
              <span>Step</span>
            </button>
            <span className="rounded bg-[#202326] px-2 py-1 text-[10px] text-[#9CA3AF]">
              Turn {currentTurnIndex}/{totalTurns}
            </span>
          </div>
        </div>

        {/* Real-Time Scrolling 24s Time-Axis Oscilloscope */}
        <div className="rounded-2xl border border-[#2E3338] bg-[#202326] p-3">
          <div className="mb-1.5 flex items-center justify-between text-[10px]">
            <span className="uppercase tracking-wider text-[#9CA3AF]">
              Page&apos;s CUSUM S_t vs h={snapshot.cusum.thresholdIntervene} &amp; DS Bel(C)
            </span>
            <span className="text-[#4E9F80]">
              S_t={liveSample.cusum.toFixed(2)} · Bel(C)=
              {liveSample.bel.toFixed(2)}
            </span>
          </div>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-[112px] w-full rounded-xl bg-[#16181A]"
            aria-label="Live Scrolling CUSUM and Dempster-Shafer Oscilloscope"
          >
            {/* Subtle vertical time gridlines */}
            <line
              x1={toX(0)}
              y1={padTop}
              x2={toX(0)}
              y2={svgH - padBottom}
              stroke="#24282D"
              strokeWidth="1"
            />
            <line
              x1={toX(Math.floor(SAMPLE_COUNT / 2))}
              y1={padTop}
              x2={toX(Math.floor(SAMPLE_COUNT / 2))}
              y2={svgH - padBottom}
              stroke="#24282D"
              strokeWidth="1"
            />
            <line
              x1={toX(SAMPLE_COUNT - 1)}
              y1={padTop}
              x2={toX(SAMPLE_COUNT - 1)}
              y2={svgH - padBottom}
              stroke="#24282D"
              strokeWidth="1"
            />

            {/* Baseline S_t = 0 */}
            <line
              x1={padLeft}
              y1={toY(0)}
              x2={svgW - padRight}
              y2={toY(0)}
              stroke="#2E3338"
              strokeWidth="1"
            />

            {/* Intervene threshold h = 1.75 */}
            <line
              x1={padLeft}
              y1={thresholdY}
              x2={svgW - padRight}
              y2={thresholdY}
              stroke="#E05A47"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={svgW - 60}
              y={thresholdY - 4}
              fill="#E05A47"
              fontSize="9"
            >
              h = 1.75
            </text>

            {/* Smooth cubic Bezier rolling trajectories */}
            {cusumPath && (
              <path
                d={cusumPath}
                fill="none"
                stroke="#4E9F80"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
            {belPath && (
              <path
                d={belPath}
                fill="none"
                stroke="#D97706"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            )}

            {/* Pulsing live-head dots at NOW */}
            {headCusum && (
              <g>
                <circle
                  cx={headCusum.x}
                  cy={headCusum.y}
                  r="6"
                  fill="#4E9F80"
                  opacity="0.28"
                  className="animate-pulse"
                />
                <circle
                  cx={headCusum.x}
                  cy={headCusum.y}
                  r="3.4"
                  fill="#A7DFC5"
                />
              </g>
            )}
            {headBel && (
              <circle cx={headBel.x} cy={headBel.y} r="2.8" fill="#FBBF24" />
            )}

            {/* Time-axis labels */}
            <text x={padLeft} y={svgH - 4} fill="#6B7280" fontSize="9">
              -24s
            </text>
            <text
              x={svgW / 2 - 10}
              y={svgH - 4}
              fill="#6B7280"
              fontSize="9"
            >
              -12s
            </text>
            <text
              x={svgW - padRight - 22}
              y={svgH - 4}
              fill="#9CA3AF"
              fontSize="9"
            >
              NOW
            </text>
          </svg>
        </div>

        {/* Dempster-Shafer Mass Allocation + Smooth Gliding Bar + Entropy */}
        <div className="rounded-2xl border border-[#2E3338] bg-[#202326] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="uppercase tracking-wider text-[#9CA3AF]">
              Dempster–Shafer [Bel(C) | m(Θ) | m(B)]
            </span>
            <span className="text-[#F3F4F6]">
              K={snapshot.dempsterShafer.conflictK.toFixed(3)} · H(T)=
              {tweenedEntropy.toFixed(2)} bits
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#16181A]">
            <div
              className="bg-[#E05A47] transition-all duration-700 ease-out"
              style={{ width: `${belPct}%` }}
              title={`Bel(C): ${belPct}%`}
            />
            <div
              className="bg-[#4B5563] transition-all duration-700 ease-out"
              style={{ width: `${ignPct}%` }}
              title={`Ignorance m(Θ): ${ignPct}%`}
            />
            <div
              className="bg-[#4E9F80] transition-all duration-700 ease-out"
              style={{ width: `${benignPct}%` }}
              title={`Benign m(B): ${benignPct}%`}
            />
          </div>
          <div className="flex justify-between text-[10px] text-[#9CA3AF]">
            <span>Bel(C): {liveSample.bel.toFixed(2)}</span>
            <span>m(Θ): {tweenedIgn.toFixed(2)}</span>
            <span>Pl(C): {tweenedPl.toFixed(2)}</span>
          </div>
        </div>

        {/* 4 ptMTL Runtime Circuit Breakers */}
        <div className="rounded-2xl border border-[#2E3338] bg-[#202326] p-3 space-y-2">
          <p className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">
            ptMTL Runtime Circuit Breakers (120s Sliding Window)
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {INVARIANT_SPECS.map((spec) => {
              const tripped = firedSet.has(spec.id);
              return (
                <div
                  key={spec.id}
                  className={`rounded-xl border px-2.5 py-2 transition-colors duration-300 ${
                    tripped
                      ? 'border-[#E05A47]/80 bg-[#E05A47]/15'
                      : 'border-[#2E3338] bg-[#16181A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[10px] font-semibold text-[#F3F4F6]">
                      {spec.id}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold transition-colors ${
                        tripped
                          ? 'bg-[#E05A47] text-white'
                          : 'bg-[#202326] text-[#4E9F80]'
                      }`}
                    >
                      {tripped ? 'TRIPPED' : 'ARMED'}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[9px] text-[#9CA3AF]">
                    {spec.formula}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Naive Keyword/LLM Wrapper vs Main Hoon Na Shield Diff */}
      <div className="mt-2 rounded-2xl border border-[#2E3338] bg-[#202326] px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <span className="text-[#9CA3AF]">
            Naive Wrapper:{' '}
            <strong className="text-[#F3F4F6]">{comparator.naiveLabel}</strong>
          </span>
          <span
            className={`rounded px-2 py-0.5 font-semibold ${
              comparator.tone === 'safe'
                ? 'bg-[#4E9F80]/20 text-[#4E9F80]'
                : comparator.tone === 'blocked'
                  ? 'bg-[#D97706]/25 text-[#FBBF24]'
                  : comparator.tone === 'intervene'
                    ? 'bg-[#E05A47]/25 text-[#FCA5A5]'
                    : 'bg-[#16181A] text-[#9CA3AF]'
            }`}
          >
            Shield: {comparator.shieldLabel}
          </span>
        </div>
      </div>
    </section>
  );
}
