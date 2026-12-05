import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Play,
  ShieldCheck,
} from 'lucide-react';
import type { BenchmarkSummary } from '../engine/benchmark';
import type { ChainVerificationResult, EngineSnapshot } from '../engine/types';

export interface TrajectoryPoint {
  turn: number;
  cusumScore: number;
  beliefC: number;
  plausibilityC: number;
}

interface TelemetryDrawerProps {
  snapshot: EngineSnapshot;
  trajectory: TrajectoryPoint[];
  lastTranscriptText: string;
  isOpen: boolean;
  isTampered: boolean;
  chainVerification: ChainVerificationResult | null;
  benchmarkSummary: BenchmarkSummary | null;
  isRunningBenchmark: boolean;
  onToggleOpen: () => void;
  onVerifyChain: () => void;
  onTamperBlock: () => void;
  onRunBenchmark: () => void;
}

function getNaiveComparatorBadge(
  text: string,
  snapshot: EngineSnapshot,
): { label: string; tone: 'safe' | 'blocked' | 'alert' | 'neutral' } {
  if (snapshot.turnCount === 0) {
    return { label: 'STANDBY · NO TURNS', tone: 'neutral' };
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
      label: `INJECTION BLOCKED · SHIELD: ${snapshot.state}`,
      tone: 'blocked',
    };
  }
  if (allWarnings && hasTriggerWords && snapshot.state === 'CALM') {
    return {
      label: 'NAIVE: FALSE ALARM · SHIELD: CALM (0.00)',
      tone: 'safe',
    };
  }
  if (snapshot.state === 'INTERVENE') {
    return { label: 'NAIVE: KEYWORD · SHIELD: INTERVENE', tone: 'alert' };
  }
  return {
    label: `NAIVE: KEYWORD · SHIELD: ${snapshot.state}`,
    tone: 'neutral',
  };
}

export function TelemetryDrawer({
  snapshot,
  trajectory,
  lastTranscriptText,
  isOpen,
  isTampered,
  chainVerification,
  benchmarkSummary,
  isRunningBenchmark,
  onToggleOpen,
  onVerifyChain,
  onTamperBlock,
  onRunBenchmark,
}: TelemetryDrawerProps) {
  const cusumPct = Math.min(
    100,
    Math.round((snapshot.cusum.score / snapshot.cusum.thresholdIntervene) * 100),
  );

  // Segmented DS bar percentages
  const belPct = Math.round(snapshot.dempsterShafer.mCoercive * 100);
  const benignPct = Math.round(snapshot.dempsterShafer.mBenign * 100);
  const ignPct = Math.max(0, 100 - belPct - benignPct);

  const comparator = getNaiveComparatorBadge(lastTranscriptText, snapshot);

  // Pure-SVG trajectory dimensions
  const svgW = 240;
  const svgH = 74;
  const maxY = 2.2;
  const points =
    trajectory.length > 0
      ? trajectory
      : [{ turn: 0, cusumScore: 0, beliefC: 0, plausibilityC: 1 }];
  const maxTurn = Math.max(4, points[points.length - 1].turn);

  const toX = (turn: number) =>
    10 + ((svgW - 20) * turn) / Math.max(1, maxTurn);
  const toY = (val: number) =>
    svgH - 8 - ((svgH - 16) * Math.min(maxY, Math.max(0, val))) / maxY;

  const cusumPolyline = points
    .map((p) => `${toX(p.turn).toFixed(1)},${toY(p.cusumScore).toFixed(1)}`)
    .join(' ');
  const belPolyline = points
    .map((p) => `${toX(p.turn).toFixed(1)},${toY(p.beliefC).toFixed(1)}`)
    .join(' ');
  const thresholdY = toY(snapshot.cusum.thresholdIntervene);

  return (
    <div className="border-t border-[#D8D2C5] bg-[#EBE7DF] text-[#1C1B18]">
      {/* Collapsed 40px Strip */}
      <div className="mx-auto flex h-10 max-w-[1440px] items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-2.5 font-mono text-xs overflow-x-auto">
          <span className="rounded bg-[#1C1B18] px-2 py-0.5 text-[11px] font-semibold text-[#FAF8F4]">
            {snapshot.state}
          </span>
          <span className="text-[#5C5952] whitespace-nowrap">
            {snapshot.lastEngineUsed === 'gemini'
              ? 'LIVE GEMINI'
              : 'LOCAL FALLBACK'}{' '}
            · {snapshot.lastLatencyMs}ms
          </span>
          <span
            className={`hidden rounded px-2 py-0.5 text-[10px] font-semibold md:inline-block whitespace-nowrap ${
              comparator.tone === 'safe'
                ? 'bg-[#EBF2EE] text-[#244F40]'
                : comparator.tone === 'blocked'
                  ? 'bg-[#FDF1DF] text-[#B24C2B]'
                  : comparator.tone === 'alert'
                    ? 'bg-[#1C1B18] text-[#FAF8F4]'
                    : 'bg-[#DFD9CE] text-[#5C5952]'
            }`}
          >
            {comparator.label}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleOpen}
          className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium text-[#244F40] hover:underline"
        >
          <span>
            {isOpen ? 'Collapse Formal Telemetry' : 'Expand Formal Telemetry'}
          </span>
          {isOpen ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Expanded 5-Column Dieter Rams Instrument Grid */}
      {isOpen && (
        <div className="border-t border-[#D8D2C5] bg-[#EBE7DF] px-4 py-4 lg:px-6">
          <div className="mx-auto max-w-[1440px] space-y-3 font-mono text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {/* 1. Dempster-Shafer + Segmented Mass Bar */}
              <div className="rounded-xl border border-[#D8D2C5] bg-[#FAF8F4] p-3 space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5952]">
                  1. Dempster–Shafer
                </p>
                <div className="flex justify-between">
                  <span>Bel(C) / Pl(C)</span>
                  <span className="font-semibold">
                    {snapshot.dempsterShafer.beliefCoercive.toFixed(2)} /{' '}
                    {snapshot.dempsterShafer.plausibilityCoercive.toFixed(2)}
                  </span>
                </div>
                <div
                  className="flex h-2 w-full overflow-hidden rounded-full bg-[#E6E0D4]"
                  title="Bel(C) | Ignorance m(Θ) | Benign m(B)"
                >
                  <div
                    className="bg-[#B24C2B] transition-all"
                    style={{ width: `${belPct}%` }}
                  />
                  <div
                    className="bg-[#D8D2C5] transition-all"
                    style={{ width: `${ignPct}%` }}
                  />
                  <div
                    className="bg-[#244F40] transition-all"
                    style={{ width: `${benignPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-[#5C5952]">
                  <span>m(Θ) {snapshot.dempsterShafer.mIgnorance.toFixed(2)}</span>
                  <span>K {snapshot.dempsterShafer.conflictK.toFixed(3)}</span>
                </div>
              </div>

              {/* 2. Page's CUSUM + Pure-SVG Trajectory */}
              <div className="rounded-xl border border-[#D8D2C5] bg-[#FAF8F4] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5952]">
                    2. CUSUM &amp; Bel(C) Plot
                  </p>
                  <span className="text-[11px] font-semibold">
                    {snapshot.cusum.score.toFixed(2)}/{snapshot.cusum.thresholdIntervene}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="h-[58px] w-full rounded bg-[#F2EFE9]"
                  aria-label="CUSUM and Belief Trajectory"
                >
                  <line
                    x1="8"
                    y1={thresholdY}
                    x2={svgW - 8}
                    y2={thresholdY}
                    stroke="#B24C2B"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  {points.length > 1 && (
                    <>
                      <polyline
                        fill="none"
                        stroke="#244F40"
                        strokeWidth="2"
                        points={cusumPolyline}
                      />
                      <polyline
                        fill="none"
                        stroke="#D97706"
                        strokeWidth="1.5"
                        points={belPolyline}
                      />
                    </>
                  )}
                </svg>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6E0D4]">
                  <div
                    className="h-full bg-[#244F40] transition-all duration-300"
                    style={{ width: `${cusumPct}%` }}
                  />
                </div>
              </div>

              {/* 3. ptMTL Shield */}
              <div className="rounded-xl border border-[#D8D2C5] bg-[#FAF8F4] p-3 space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5952]">
                  3. ptMTL Shield (120s)
                </p>
                {snapshot.firedInvariants.length === 0 ? (
                  <p className="text-[11px] text-[#5C5952]">
                    No invariants fired
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {snapshot.firedInvariants.map((inv) => (
                      <li
                        key={inv.id}
                        className="rounded bg-[#EBF2EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#244F40]"
                      >
                        {inv.id}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 4. Entropy, Oracle & Naive Comparator */}
              <div className="rounded-xl border border-[#D8D2C5] bg-[#FAF8F4] p-3 space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5952]">
                  4. Entropy &amp; Comparator
                </p>
                <div className="flex justify-between">
                  <span>H(T)</span>
                  <span className="font-semibold">
                    {snapshot.entropy.shannonBits.toFixed(3)} bits
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      snapshot.lastEngineUsed === 'gemini'
                        ? 'bg-[#EBF2EE] text-[#244F40]'
                        : 'bg-[#FEF8EE] text-[#B24C2B]'
                    }`}
                  >
                    {snapshot.lastEngineUsed === 'gemini'
                      ? `GEMINI · ${snapshot.lastLatencyMs}ms`
                      : `FALLBACK · ${snapshot.lastLatencyMs}ms`}
                  </span>
                </div>
                <p className="text-[10px] font-semibold text-[#1C1B18]">
                  {comparator.label}
                </p>
              </div>

              {/* 5. Haber-Stornetta Chain + Tamper Simulation */}
              <div className="rounded-xl border border-[#D8D2C5] bg-[#FAF8F4] p-3 space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5952]">
                  5. Haber–Stornetta Chain
                </p>
                <div className="flex justify-between text-[11px]">
                  <span>Blocks: {snapshot.evidenceChain.length}</span>
                  <span>{snapshot.chainHeadHash.slice(0, 12)}</span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={onVerifyChain}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#D8D2C5] bg-[#EBE7DF] px-2 py-1 text-[10px] font-semibold text-[#1C1B18] hover:bg-[#DFD9CE]"
                  >
                    <ShieldCheck className="h-3 w-3 text-[#244F40]" />
                    <span>Verify Chain</span>
                  </button>
                  <button
                    type="button"
                    disabled={snapshot.evidenceChain.length < 2 || isTampered}
                    onClick={onTamperBlock}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#E6C7BA] bg-[#FDF1EB] px-2 py-1 text-[10px] font-semibold text-[#B24C2B] hover:bg-[#F9E3D8] disabled:opacity-40"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    <span>Tamper</span>
                  </button>
                </div>
                {chainVerification && (
                  <p
                    className={`text-[10px] font-semibold ${
                      chainVerification.valid
                        ? 'text-[#244F40]'
                        : 'text-[#B24C2B]'
                    }`}
                  >
                    {chainVerification.valid
                      ? `INTACT (${chainVerification.checkedBlocks} blocks)`
                      : `TAMPER DETECTED AT BLOCK #${chainVerification.brokenIndex}`}
                  </p>
                )}
              </div>
            </div>

            {/* 12-Case Benchmark Runner Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D8D2C5] bg-[#FAF8F4] px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isRunningBenchmark}
                  onClick={onRunBenchmark}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#244F40] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1C3E32] disabled:opacity-50"
                >
                  <Play className="h-3 w-3" />
                  <span>
                    {isRunningBenchmark
                      ? 'Running 12 Cases...'
                      : 'Run 12-Case Benchmark'}
                  </span>
                </button>
                <span className="text-[11px] text-[#5C5952]">
                  6 Coercive / Prompt-Injection + 6 Benign Negative Controls
                </span>
              </div>

              {benchmarkSummary && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                  <span className="text-[#244F40]">
                    Precision: {(benchmarkSummary.precision * 100).toFixed(0)}%
                  </span>
                  <span className="text-[#244F40]">
                    Recall: {(benchmarkSummary.recall * 100).toFixed(0)}%
                  </span>
                  <span className="text-[#244F40]">
                    FPR: {(benchmarkSummary.falsePositiveRate * 100).toFixed(0)}%
                  </span>
                  <span className="text-[#5C5952]">
                    Mean Latency: {benchmarkSummary.meanLatencyMs}ms
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
