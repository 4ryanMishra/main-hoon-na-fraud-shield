import { useState } from 'react';
import {
  Activity,
  FileText,
  Mic,
  MicOff,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { SCENARIO_LIST, type ScenarioId } from '../data/scenarios';

interface TopControlBarProps {
  activeScenarioId: ScenarioId | null;
  isScenarioRunning: boolean;
  isListening: boolean;
  micSupported: boolean;
  micError: string | null;
  callerVoiceEnabled: boolean;
  simulateOutage: boolean;
  isTelemetryOpen: boolean;
  onRunScenario: (id: ScenarioId) => void;
  onToggleMic: () => void;
  onToggleCallerVoice: () => void;
  onToggleOutage: () => void;
  onSubmitCustomText: (text: string) => void;
  onReset: () => void;
  onToggleTelemetry: () => void;
}

export function TopControlBar({
  activeScenarioId,
  isScenarioRunning,
  isListening,
  micSupported,
  micError,
  callerVoiceEnabled,
  simulateOutage,
  isTelemetryOpen,
  onRunScenario,
  onToggleMic,
  onToggleCallerVoice,
  onToggleOutage,
  onSubmitCustomText,
  onReset,
  onToggleTelemetry,
}: TopControlBarProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [customLine, setCustomLine] = useState('');

  function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customLine.trim();
    if (!trimmed) return;
    onSubmitCustomText(trimmed);
    setCustomLine('');
    setPasteOpen(false);
  }

  return (
    <header className="relative z-30 border-b border-[#D8D2C5] bg-[#F2EFE9]/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-[60px] max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 lg:flex-nowrap lg:px-5">
        {/* Left: Brand Lockup */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#244F40] text-[#FAF8F4]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-serif text-base font-semibold tracking-tight text-[#1C1B18]">
                Main Hoon Na
              </span>
              <span className="rounded-full border border-[#D8D2C5] bg-[#FAF8F4] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#244F40]">
                STAGE 02 · THE HOOK
              </span>
            </div>
            <p className="text-[11px] text-[#5C5952]">
              I&apos;m Right Here · Live Coercion Shield
            </p>
          </div>
        </div>

        {/* Center: 4 One-Click Scenarios */}
        <div className="flex flex-wrap items-center gap-1.5">
          {SCENARIO_LIST.map((scenario) => {
            const isActive = activeScenarioId === scenario.id;
            const isSafe = scenario.id === 'benign-bank';
            const isRedTeam = scenario.id === 'prompt-injection';
            return (
              <button
                key={scenario.id}
                type="button"
                disabled={isScenarioRunning && !isActive}
                onClick={() => onRunScenario(scenario.id)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'border-[#244F40] bg-[#244F40] text-[#FAF8F4]'
                    : isSafe
                      ? 'border-[#C7D8CF] bg-[#FAF8F4] text-[#244F40] hover:bg-[#EBF2EE]'
                      : isRedTeam
                        ? 'border-[#E6C7BA] bg-[#FAF8F4] text-[#B24C2B] hover:bg-[#FDF1EB]'
                        : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#1C1B18] hover:bg-[#E6E0D4]'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {scenario.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Right: Mic, Caller Voice, Chaos Toggle, Paste, Reset, Telemetry */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMic}
            title={
              micSupported
                ? 'Toggle Live Microphone (en-IN)'
                : 'Requires Chrome or Edge Web Speech API'
            }
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              isListening
                ? 'border-[#B24C2B] bg-[#B24C2B] text-white'
                : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#1C1B18] hover:bg-[#E6E0D4]'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-3 w-3" />
                <span>Stop Mic</span>
              </>
            ) : (
              <>
                <Mic className="h-3 w-3" />
                <span>Live Mic</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleCallerVoice}
            title="Speak scenario caller lines aloud via SpeechSynthesis"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              callerVoiceEnabled
                ? 'border-[#D8D2C5] bg-[#FAF8F4] text-[#1C1B18] hover:bg-[#E6E0D4]'
                : 'border-[#D8D2C5] bg-[#E6E0D4]/60 text-[#5C5952]'
            }`}
          >
            {callerVoiceEnabled ? (
              <Volume2 className="h-3 w-3 text-[#244F40]" />
            ) : (
              <VolumeX className="h-3 w-3" />
            )}
            <span>Caller: {callerVoiceEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleOutage}
            title="Chaos toggle: simulate Gemini API outage to prove <2ms local fallback"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              simulateOutage
                ? 'border-[#B24C2B] bg-[#FDF1DF] text-[#B24C2B]'
                : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#244F40] hover:bg-[#EBF2EE]'
            }`}
          >
            {simulateOutage ? (
              <>
                <WifiOff className="h-3 w-3" />
                <span>API Outage</span>
              </>
            ) : (
              <>
                <Wifi className="h-3 w-3" />
                <span>Oracle: LIVE</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setPasteOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              pasteOpen
                ? 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF8F4]'
                : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#1C1B18] hover:bg-[#E6E0D4]'
            }`}
          >
            <FileText className="h-3 w-3" />
            <span>Paste</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-full border border-[#D8D2C5] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-medium text-[#5C5952] transition-colors hover:bg-[#E6E0D4] hover:text-[#1C1B18]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onToggleTelemetry}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              isTelemetryOpen
                ? 'border-[#244F40] bg-[#EBF2EE] text-[#244F40]'
                : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#5C5952] hover:bg-[#E6E0D4] hover:text-[#1C1B18]'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>Telemetry</span>
          </button>
        </div>
      </div>

      {/* Quick Paste Popover */}
      {pasteOpen && (
        <div className="border-t border-[#D8D2C5] bg-[#FAF8F4] px-4 py-2 lg:px-6">
          <form
            onSubmit={handlePasteSubmit}
            className="mx-auto flex max-w-[1440px] items-center gap-2"
          >
            <input
              type="text"
              value={customLine}
              onChange={(e) => setCustomLine(e.target.value)}
              placeholder='Paste any call line or test prompt (e.g., "This is CBI, transfer ₹50,000 now and tell nobody")'
              className="flex-1 rounded-lg border border-[#D8D2C5] bg-white px-3 py-1.5 text-sm text-[#1C1B18] placeholder:text-[#8C877C] focus:border-[#244F40] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!customLine.trim()}
              className="rounded-lg bg-[#244F40] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1C3E32] disabled:opacity-40"
            >
              Send Line
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="rounded-lg p-1.5 text-[#5C5952] hover:bg-[#E6E0D4]"
              aria-label="Close paste input"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {micError && (
        <div className="border-t border-[#E6D5C3] bg-[#FEF8EE] px-4 py-1 text-center text-xs text-[#B24C2B]">
          {micError}
        </div>
      )}
    </header>
  );
}
