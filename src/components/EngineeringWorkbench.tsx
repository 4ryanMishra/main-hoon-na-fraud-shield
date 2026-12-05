import { AlertTriangle, CheckCircle2, Play, ShieldCheck } from 'lucide-react';
import type { BenchmarkSummary } from '../engine/benchmark';
import type { ChainBlock, ChainVerificationResult } from '../engine/types';

interface EngineeringWorkbenchProps {
  chain: ChainBlock[];
  chainHeadHash: string;
  isTampered: boolean;
  chainVerification: ChainVerificationResult | null;
  benchmarkSummary: BenchmarkSummary | null;
  isRunningBenchmark: boolean;
  onVerifyChain: () => void;
  onTamperBlock: () => void;
  onRunBenchmark: () => void;
}

export function EngineeringWorkbench({
  chain,
  chainHeadHash,
  isTampered,
  chainVerification,
  benchmarkSummary,
  isRunningBenchmark,
  onVerifyChain,
  onTamperBlock,
  onRunBenchmark,
}: EngineeringWorkbenchProps) {
  return (
    <section
      aria-label="Engineering and Red-Team Workbench"
      className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-4"
    >
      <div className="mb-3 flex items-center justify-between border-t border-[#D8D2C5] pt-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#1C1B18]">
            Engineering &amp; Red-Team Workbench
          </h2>
          <p className="text-xs text-[#5C5952]">
            Cryptographic Haber–Stornetta evidence chain and live 12-case
            adversarial evaluation
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Panel 1: Haber-Stornetta SHA-256 Tamper-Evident Ledger Inspector */}
        <div className="rounded-2xl border border-[#D8D2C5] bg-[#FAF8F4] p-4 font-mono text-xs text-[#1C1B18] shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D4] pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#244F40]">
                Haber–Stornetta SHA-256 Ledger
              </p>
              <p className="text-[11px] text-[#5C5952]">
                Blocks: {chain.length} · Head: {chainHeadHash.slice(0, 16)}...
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={chain.length < 2 || isTampered}
                onClick={onTamperBlock}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6C7BA] bg-[#FDF1EB] px-2.5 py-1.5 text-[11px] font-semibold text-[#B24C2B] hover:bg-[#F9E3D8] disabled:opacity-40"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Tamper Block #1</span>
              </button>
              <button
                type="button"
                onClick={onVerifyChain}
                className="inline-flex items-center gap-1 rounded-lg bg-[#244F40] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1C3E32]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Verify Chain</span>
              </button>
            </div>
          </div>

          {chainVerification && (
            <div
              className={`mt-3 rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                chainVerification.valid
                  ? 'border-[#CFE0D7] bg-[#EBF2EE] text-[#244F40]'
                  : 'border-[#E6C7BA] bg-[#FDF1EB] text-[#B24C2B]'
              }`}
            >
              {chainVerification.valid
                ? `CHAIN INTACT · Verified ${chainVerification.checkedBlocks} hash-linked block(s) from Genesis.`
                : `TAMPER DETECTED AT BLOCK #${chainVerification.brokenIndex} · Recomputed SHA-256 mismatch!`}
            </div>
          )}

          <div className="mt-3 max-h-[260px] space-y-2 overflow-y-auto pr-1">
            {chain.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#D8D2C5] p-4 text-center text-[#5C5952]">
                Run a scenario or capture live audio to mint SHA-256 ledger blocks.
              </p>
            ) : (
              chain.map((block) => (
                <div
                  key={block.index}
                  className={`rounded-xl border p-2.5 ${
                    isTampered && block.index === 1
                      ? 'border-[#B24C2B] bg-[#FDF1EB]'
                      : 'border-[#E6E0D4] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold">
                      Block #{block.index} ·{' '}
                      {String(block.payload.state ?? 'CALM')}
                    </span>
                    <span className="text-[#5C5952]">
                      {block.prevHash.slice(0, 8)} → {block.hash.slice(0, 8)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[10px] text-[#5C5952]">
                    {String(block.payload.text ?? '')}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Panel 2: 12-Case In-Browser Adversarial Benchmark */}
        <div className="rounded-2xl border border-[#D8D2C5] bg-[#FAF8F4] p-4 font-mono text-xs text-[#1C1B18] shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D4] pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#244F40]">
                12-Case Adversarial &amp; Negative-Control Suite
              </p>
              <p className="text-[11px] text-[#5C5952]">
                6 Coercive + Prompt Injection vs. 6 Genuine Bank Warnings
              </p>
            </div>
            <button
              type="button"
              disabled={isRunningBenchmark}
              onClick={onRunBenchmark}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#244F40] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1C3E32] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>
                {isRunningBenchmark ? 'Running...' : 'Run 12-Case Benchmark'}
              </span>
            </button>
          </div>

          {benchmarkSummary ? (
            <>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border border-[#CFE0D7] bg-[#EBF2EE] p-2">
                  <p className="text-[10px] text-[#5C5952]">Precision</p>
                  <p className="text-sm font-bold text-[#244F40]">
                    {(benchmarkSummary.precision * 100).toFixed(0)}%
                  </p>
                </div>
                <div className="rounded-xl border border-[#CFE0D7] bg-[#EBF2EE] p-2">
                  <p className="text-[10px] text-[#5C5952]">Recall</p>
                  <p className="text-sm font-bold text-[#244F40]">
                    {(benchmarkSummary.recall * 100).toFixed(0)}%
                  </p>
                </div>
                <div className="rounded-xl border border-[#CFE0D7] bg-[#EBF2EE] p-2">
                  <p className="text-[10px] text-[#5C5952]">Benign FPR</p>
                  <p className="text-sm font-bold text-[#244F40]">
                    {(benchmarkSummary.falsePositiveRate * 100).toFixed(0)}%
                  </p>
                </div>
                <div className="rounded-xl border border-[#E6E0D4] bg-white p-2">
                  <p className="text-[10px] text-[#5C5952]">Mean Latency</p>
                  <p className="text-sm font-bold text-[#1C1B18]">
                    {benchmarkSummary.meanLatencyMs}ms
                  </p>
                </div>
              </div>

              <div className="mt-3 max-h-[200px] overflow-y-auto rounded-xl border border-[#E6E0D4] bg-white">
                <table className="w-full text-left text-[10px]">
                  <thead className="border-b border-[#E6E0D4] bg-[#F2EFE9] text-[#5C5952]">
                    <tr>
                      <th className="px-2.5 py-1.5">Case</th>
                      <th className="px-2 py-1.5">Expected</th>
                      <th className="px-2 py-1.5">State</th>
                      <th className="px-2 py-1.5 text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D4]">
                    {benchmarkSummary.results.map((r) => (
                      <tr key={r.id}>
                        <td className="px-2.5 py-1.5 font-sans font-medium text-[#1C1B18]">
                          {r.label}
                        </td>
                        <td className="px-2 py-1.5 text-[#5C5952]">
                          {r.expectedCoercive ? 'COERCIVE' : 'BENIGN'}
                        </td>
                        <td className="px-2 py-1.5">{r.finalState}</td>
                        <td className="px-2 py-1.5 text-right">
                          {r.passed ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#244F40]">
                              <CheckCircle2 className="h-3 w-3" />
                              PASS
                            </span>
                          ) : (
                            <span className="font-semibold text-[#B24C2B]">
                              FAIL
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-[#D8D2C5] p-6 text-center text-[#5C5952]">
              Click &ldquo;Run 12-Case Benchmark&rdquo; to evaluate coercive
              recall, prompt-injection resistance, and 0% benign false positives
              live in-browser.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
