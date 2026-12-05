import { useState } from 'react';
import {
  FileText,
  Mic,
  MicOff,
  Radio,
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
  isListeningMic: boolean;
  micSupported: boolean;
  isCapturingAudio: boolean;
  isUploadingAudio: boolean;
  audioCaptureSupported: boolean;
  micOrAudioError: string | null;
  callerVoiceEnabled: boolean;
  simulateOutage: boolean;
  onRunScenario: (id: ScenarioId) => void;
  onToggleAudioCapture: () => void;
  onToggleMic: () => void;
  onToggleCallerVoice: () => void;
  onToggleOutage: () => void;
  onSubmitCustomText: (text: string) => void;
  onReset: () => void;
}

const COMPACT_SCENARIO_LABELS: Record<ScenarioId, string> = {
  'digital-arrest': 'Digital Arrest',
  'cloned-relative': 'Cloned Relative',
  'benign-bank': 'Safe Bank Call',
  'prompt-injection': 'Prompt Injection',
};

export function TopControlBar({
  activeScenarioId,
  isScenarioRunning,
  isListeningMic,
  micSupported,
  isCapturingAudio,
  isUploadingAudio,
  audioCaptureSupported,
  micOrAudioError,
  callerVoiceEnabled,
  simulateOutage,
  onRunScenario,
  onToggleAudioCapture,
  onToggleMic,
  onToggleCallerVoice,
  onToggleOutage,
  onSubmitCustomText,
  onReset,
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
      <div className="mx-auto flex min-h-[58px] max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 xl:flex-nowrap">
        {/* Left: Compact Brand Lockup */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#244F40] text-[#FAF8F4]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="font-serif text-base font-semibold tracking-tight text-[#1C1B18] whitespace-nowrap">
                Main Hoon Na
              </span>
              <span className="rounded-full border border-[#D8D2C5] bg-[#FAF8F4] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#244F40] whitespace-nowrap">
                STAGE 02
              </span>
            </div>
            <p className="text-[10px] text-[#5C5952] whitespace-nowrap">
              Live Pre-Loss Coercion Shield
            </p>
          </div>
        </div>

        {/* Center: Compact Segmented 4-Scenario Selector */}
        <div
          role="group"
          aria-label="Call Scenarios"
          className="inline-flex shrink-0 items-center rounded-full border border-[#D8D2C5] bg-[#FAF8F4] p-0.5"
        >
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
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[#244F40] text-[#FAF8F4]'
                    : isSafe
                      ? 'text-[#244F40] hover:bg-[#EBF2EE]'
                      : isRedTeam
                        ? 'text-[#B24C2B] hover:bg-[#FDF1EB]'
                        : 'text-[#1C1B18] hover:bg-[#E6E0D4]'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {COMPACT_SCENARIO_LABELS[scenario.id]}
              </button>
            );
          })}
        </div>

        {/* Right: Single-Row Input & Chaos Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAudioCapture}
            disabled={!audioCaptureSupported}
            title="Direct Speaker-Call Audio Capture -> Gemini (works in Brave, Chrome & behind firewalls)"
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              isCapturingAudio
                ? 'border-[#B24C2B] bg-[#B24C2B] text-white'
                : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#1C1B18] hover:bg-[#E6E0D4]'
            } disabled:opacity-40`}
          >
            <Radio
              className={`h-3 w-3 ${isCapturingAudio ? 'animate-pulse' : 'text-[#244F40]'}`}
            />
            <span>
              {isCapturingAudio
                ? isUploadingAudio
                  ? 'Analyzing...'
                  : 'Stop Capture'
                : 'Speaker Capture'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            title={
              micSupported
                ? 'Browser Web Speech API (en-IN)'
                : 'Requires Chrome or Edge Web Speech API'
            }
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              isListeningMic
                ? 'border-[#B24C2B] bg-[#B24C2B] text-white'
                : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#1C1B18] hover:bg-[#E6E0D4]'
            }`}
          >
            {isListeningMic ? (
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
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-medium transition-colors ${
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
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-medium transition-colors ${
              simulateOutage
                ? 'border-[#B24C2B] bg-[#FDF1DF] text-[#B24C2B]'
                : 'border-[#D8D2C5] bg-[#FAF8F4] text-[#244F40] hover:bg-[#EBF2EE]'
            }`}
          >
            {simulateOutage ? (
              <>
                <WifiOff className="h-3 w-3" />
                <span>Outage</span>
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
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-medium transition-colors ${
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
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#D8D2C5] bg-[#FAF8F4] px-2 py-1 text-[11px] font-medium text-[#5C5952] transition-colors hover:bg-[#E6E0D4] hover:text-[#1C1B18]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Quick Paste Popover */}
      {pasteOpen && (
        <div className="border-t border-[#D8D2C5] bg-[#FAF8F4] px-4 py-2">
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

      {micOrAudioError && (
        <div className="border-t border-[#E6D5C3] bg-[#FEF8EE] px-4 py-1 text-center text-xs text-[#B24C2B]">
          {micOrAudioError}
        </div>
      )}
    </header>
  );
}
