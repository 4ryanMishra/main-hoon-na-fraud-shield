import {
  CheckCircle2,
  Download,
  KeyRound,
  Lock,
  Mic,
  PauseCircle,
  PhoneCall,
  PhoneOff,
  Radio,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ShieldState, SignedPresenceToken } from '../engine/types';
import {
  EMERGENCY_ENGLISH_VOICE_CAPTION,
  WATCH_ENGLISH_VOICE_CAPTION,
  type GuardianVoiceStatus,
} from '../lib/voiceVault';

export interface TranscriptLineItem {
  id: string;
  text: string;
  highlightedSpans: string[];
  isWarningOnly: boolean;
}

interface KajalPhoneViewProps {
  shieldState: ShieldState;
  callActive: boolean;
  callDurationSec: number;
  isLiveMicActive: boolean;
  isAudioFallbackActive: boolean;
  isUploadingAudio: boolean;
  isAnalyzingSpeech: boolean;
  audioCountdownSec: number;
  acousticLevel: number;
  micOrAudioError: string | null;
  callerLabel: string;
  callerSubtitle: string;
  transcriptLines: TranscriptLineItem[];
  interimCaption: string;
  realityAnchor: string | null;
  safeWordActive: boolean;
  safeWordQuestion: string;
  presenceToken: SignedPresenceToken | null;
  calmPauseRemainingSec: number | null;
  voiceStatus: GuardianVoiceStatus;
  isVoicePlaying: boolean;
  callEndedByUser: boolean;
  hasInterceptionRecord: boolean;
  onReplayVoice: (tier: 'watch' | 'intervene') => void;
  onHangUpAndCallAryan: () => void;
  onDownloadInterceptionRecord: () => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderHighlightedLine(
  text: string,
  spans: string[],
  isWarningOnly: boolean,
) {
  if (spans.length === 0) return text;
  const escaped = spans
    .filter((s) => s.trim().length > 1)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return text;

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const isMatch = escaped.some((e) => new RegExp(`^${e}$`, 'i').test(part));
    if (!isMatch) return <span key={idx}>{part}</span>;
    return (
      <mark
        key={idx}
        className={`rounded px-1 py-0.5 ${
          isWarningOnly
            ? 'bg-[#EBF2EE] text-[#244F40]'
            : 'bg-[#FDF1DF] text-[#9A3F20] underline decoration-[#D97706]/60'
        }`}
      >
        {part}
      </mark>
    );
  });
}

/**
 * Minimal organic lotus/shield SVG icon for Kajal's soothing Breathing Halo.
 */
function CalmLotusShieldIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 4C18.8 8.2 20.5 11.8 20.5 15.2C20.5 18.8 18.5 21.5 16 23C13.5 21.5 11.5 18.8 11.5 15.2C11.5 11.8 13.2 8.2 16 4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 17.5C8.4 16.5 6.3 14.3 5.5 11.2C8.6 11.4 11.1 12.9 12.6 15.3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20.4 17.5C23.6 16.5 25.7 14.3 26.5 11.2C23.4 11.4 20.9 12.9 19.4 15.3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 24.5C11.2 26 13.6 26.8 16 26.8C18.4 26.8 20.8 26 23 24.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Tasteful, organic animated Breathing Halo for WATCH, ALERT, and INTERVENE.
 */
function BreathingHaloCard({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex flex-col items-center rounded-2xl border border-[#CFE0D7] bg-[#EBF2EE]/70 text-center ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3.5'
      }`}
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span className="animate-breathe-halo-outer absolute inset-0 rounded-full bg-[#244F40]/15" />
        <span className="animate-breathe-halo-mid absolute inset-2 rounded-full border border-[#244F40]/25 bg-[#FAF8F4]/70" />
        <div className="animate-breathe-slow relative flex h-12 w-12 items-center justify-center rounded-full bg-[#244F40] text-[#FAF8F4] shadow-sm">
          <CalmLotusShieldIcon className="h-6 w-6" />
        </div>
      </div>

      <p className="mt-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-[#244F40]">
        Inhale · Hold · Exhale
      </p>
      <p className="mt-1 font-serif text-[17px] font-medium leading-snug text-[#1C1B18]">
        Take one slow breath.
      </p>
      <p className="mt-0.5 max-w-[260px] text-[11px] leading-relaxed text-[#5C5952]">
        You don&apos;t have to decide anything on this call.
      </p>
    </div>
  );
}

export function KajalPhoneView({
  shieldState,
  callActive,
  callDurationSec,
  isLiveMicActive,
  isAudioFallbackActive,
  isUploadingAudio,
  isAnalyzingSpeech,
  audioCountdownSec,
  acousticLevel,
  micOrAudioError,
  callerLabel,
  callerSubtitle,
  transcriptLines,
  interimCaption,
  realityAnchor,
  safeWordActive,
  safeWordQuestion,
  presenceToken,
  calmPauseRemainingSec,
  voiceStatus,
  isVoicePlaying,
  callEndedByUser,
  hasInterceptionRecord,
  onReplayVoice,
  onHangUpAndCallAryan,
  onDownloadInterceptionRecord,
}: KajalPhoneViewProps) {
  const bgClass =
    shieldState === 'INTERVENE'
      ? 'bg-[#F6F2EA]'
      : shieldState === 'WATCH' || shieldState === 'ALERT'
        ? 'bg-[#FEF8EE]'
        : 'bg-[#FAF8F4]';

  const isIntervening = shieldState === 'INTERVENE';

  return (
    <section
      aria-label="Kajal's Phone"
      className={`relative flex h-[calc(100vh-148px)] min-h-[540px] max-h-[680px] w-full max-w-[390px] xl:max-w-[360px] flex-col overflow-hidden rounded-[36px] border border-[#E6E0D4] ${bgClass} text-[#1C1B18] shadow-[0_20px_50px_rgba(28,27,24,0.08)] transition-colors duration-500`}
    >
      {/* Top Phone Status Header */}
      <div className="flex shrink-0 items-center justify-between px-5 pt-4 pb-2">
        <span className="text-xs font-medium tracking-wide text-[#5C5952]">
          Kajal&apos;s Phone
        </span>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
            isIntervening
              ? 'border-[#D5E2DC] bg-[#EBF2EE] text-[#244F40]'
              : shieldState === 'WATCH' || shieldState === 'ALERT'
                ? 'border-[#EBD9C3] bg-[#FDF1DF] text-[#B24C2B]'
                : 'border-[#D5E2DC] bg-[#EBF2EE] text-[#244F40]'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              shieldState === 'WATCH' || shieldState === 'ALERT'
                ? 'bg-[#B24C2B]'
                : 'bg-[#244F40]'
            }`}
          />
          <span>
            {isIntervening
              ? 'Aryan & Shield Active'
              : shieldState === 'WATCH' || shieldState === 'ALERT'
                ? 'Stay Calm · Checking'
                : 'Protected · Listening quietly'}
          </span>
        </div>
      </div>

      {/* Main Scrollable Phone Body */}
      <div className="flex flex-1 flex-col justify-between overflow-y-auto px-4 pb-4 pt-1 space-y-2.5">
        <div className="space-y-2.5">
          {/* Unified Live Call Mic Banner with Real-Time Acoustic Level Meter */}
          {isLiveMicActive && (
            <div className="rounded-2xl border border-[#CFE0D7] bg-[#EBF2EE]/85 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#244F40]">
                  {isAudioFallbackActive ? (
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                  ) : (
                    <Mic className="h-3.5 w-3.5 animate-pulse" />
                  )}
                  {isAudioFallbackActive
                    ? isUploadingAudio
                      ? 'Transcribing with Gemini...'
                      : `Capturing ${audioCountdownSec}s · Audio Fallback`
                    : 'Listening to Speaker Call · en-IN'}
                </span>
                <span className="font-mono text-[10px] text-[#244F40]">
                  LIVE
                </span>
              </div>

              {/* Acoustic Level Bar */}
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-medium uppercase tracking-wider text-[#5C5952]">
                  Audio
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#D5E2DC]">
                  <div
                    className="h-full rounded-full bg-[#244F40] transition-all duration-100"
                    style={{ width: `${Math.max(6, acousticLevel)}%` }}
                  />
                </div>
              </div>

              {interimCaption && (
                <p className="line-clamp-2 text-[11px] italic text-[#1C1B18]">
                  &ldquo;{interimCaption}&rdquo;
                </p>
              )}

              {micOrAudioError && (
                <p className="rounded-lg bg-[#FDF1DF] px-2 py-1 text-[10px] font-medium text-[#B24C2B]">
                  {micOrAudioError}
                </p>
              )}
            </div>
          )}

          {isAnalyzingSpeech && !isLiveMicActive && (
            <div className="flex items-center justify-between rounded-2xl border border-[#CFE0D7] bg-[#EBF2EE] px-3 py-2 text-[11px] font-medium text-[#244F40]">
              <span>Analyzing captured speech...</span>
              <span className="font-mono text-[10px] uppercase">Checking</span>
            </div>
          )}

          {/* Incoming Call Header + Ticking Timer */}
          {(callActive || transcriptLines.length > 0) && (
            <div className="rounded-2xl border border-[#E6E0D4] bg-white/85 px-3 py-2 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      isIntervening
                        ? 'bg-[#FDF1DF] text-[#B24C2B]'
                        : 'bg-[#EBF2EE] text-[#244F40]'
                    }`}
                  >
                    {isIntervening ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <PhoneCall className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C1B18]">
                      {callerLabel}
                    </p>
                    <p className="truncate text-[10px] text-[#5C5952]">
                      {isIntervening
                        ? 'Caller audio muted by shield'
                        : callerSubtitle}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#F2EFE9] px-2 py-0.5 font-mono text-[10px] font-medium text-[#1C1B18]">
                  {formatTimer(callDurationSec)}
                </span>
              </div>
            </div>
          )}

          {/* CALM State */}
          {shieldState === 'CALM' && (
            <div className="flex flex-col items-center py-3 text-center">
              <div className="animate-breathe-slow mb-2.5 flex h-16 w-16 items-center justify-center rounded-full border border-[#CFE0D7] bg-[#EBF2EE]/75">
                <ShieldCheck className="h-7 w-7 text-[#244F40]" />
              </div>
              <h2 className="font-serif text-[22px] font-medium leading-tight text-[#1C1B18]">
                You are safe, Kajal.
              </h2>
              <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-[#5C5952]">
                Your shield is quietly listening in the background. Take your
                time on every call.
              </p>
            </div>
          )}

          {/* WATCH / ALERT State: Organic Breathing Halo + Tap-to-Play Check-In */}
          {(shieldState === 'WATCH' || shieldState === 'ALERT') && (
            <>
              <BreathingHaloCard />

              <div className="rounded-2xl border border-[#E5C5A3] bg-white/90 p-2.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1C1B18]">
                    <Volume2 className="h-3.5 w-3.5 text-[#244F40]" />
                    Aryan&apos;s Calm Check-In
                  </span>
                  {voiceStatus !== 'missing' && (
                    <button
                      type="button"
                      onClick={() => onReplayVoice('watch')}
                      className="inline-flex items-center gap-1 rounded-full border border-[#244F40]/30 bg-[#EBF2EE] px-2.5 py-0.5 text-[10px] font-semibold text-[#244F40] hover:bg-[#DCE9E2]"
                    >
                      <Volume2 className="h-2.5 w-2.5" />
                      <span>Hear Aryan&apos;s calm check-in</span>
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#5C5952]">
                  &ldquo;{WATCH_ENGLISH_VOICE_CAPTION}&rdquo;
                </p>
              </div>
            </>
          )}

          {/* INTERVENE State: Organic Breathing Halo + Solo Emergency Voice + Reality Anchor */}
          {isIntervening && (
            <>
              <BreathingHaloCard compact />

              {presenceToken && (
                <div className="rounded-2xl border border-[#244F40]/30 bg-[#244F40] px-3 py-2 text-[#FAF8F4]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#A7DFC5]" />
                      Aryan is right here · Verified live
                    </span>
                    <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[9px] text-[#EBF2EE]">
                      {presenceToken.shortTag.slice(0, 8)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#EBF2EE]">
                    &ldquo;{presenceToken.message}&rdquo;
                  </p>
                </div>
              )}

              {/* Aryan's Solo Emergency Voice Card */}
              <div className="rounded-2xl border border-[#E6E0D4] bg-white p-2.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        isVoicePlaying
                          ? 'bg-[#244F40] text-white'
                          : 'bg-[#EBF2EE] text-[#244F40]'
                      }`}
                    >
                      <Volume2 className="h-3 w-3" />
                    </div>
                    <span className="text-[11px] font-semibold text-[#1C1B18]">
                      {voiceStatus === 'custom'
                        ? "Aryan's Custom Voice Note"
                        : "Aryan's Real Voice"}
                    </span>
                  </div>
                  {voiceStatus !== 'missing' && (
                    <button
                      type="button"
                      onClick={() => onReplayVoice('intervene')}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D8D2C5] bg-[#FAF8F4] px-2 py-0.5 text-[10px] font-medium text-[#244F40] hover:bg-[#EBF2EE]"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>Replay</span>
                    </button>
                  )}
                </div>
                <p className="mt-1.5 border-t border-[#E6E0D4] pt-1.5 text-[11px] leading-relaxed text-[#1C1B18]">
                  &ldquo;{EMERGENCY_ENGLISH_VOICE_CAPTION}&rdquo;
                </p>
              </div>

              {realityAnchor && (
                <div className="rounded-2xl border border-[#244F40]/30 bg-[#EBF2EE]/70 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#244F40]">
                    Verified Truth
                  </p>
                  <p className="mt-0.5 text-xs font-medium leading-snug text-[#1C1B18]">
                    {realityAnchor}
                  </p>
                </div>
              )}

              {safeWordActive && (
                <div className="rounded-2xl border border-[#D4A373] bg-[#FEF8EE] p-2.5">
                  <div className="flex items-center gap-1.5 text-[#B24C2B]">
                    <KeyRound className="h-3.5 w-3.5" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      Family Code-Word Check
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-semibold leading-snug text-[#1C1B18]">
                    Ask right now: &ldquo;{safeWordQuestion}&rdquo;
                  </p>
                </div>
              )}

              {calmPauseRemainingSec !== null && calmPauseRemainingSec > 0 && (
                <div className="flex items-center justify-between rounded-2xl border border-[#CFE0D7] bg-white px-3 py-2">
                  <div className="flex items-center gap-2">
                    <PauseCircle className="h-4 w-4 text-[#244F40]" />
                    <span className="text-xs font-semibold text-[#1C1B18]">
                      2-Min Calm Pause
                    </span>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#244F40]">
                    {formatTimer(calmPauseRemainingSec)}
                  </span>
                </div>
              )}
            </>
          )}

          {/* Compact Scannable Live Call Transcript Strip */}
          {transcriptLines.length > 0 && (
            <div className="rounded-2xl border border-[#E6E0D4] bg-white/80 p-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5952]">
                Live Call Transcript
              </p>
              <div className="mt-1.5 max-h-[76px] space-y-1.5 overflow-y-auto pr-1 text-[11px] leading-snug text-[#1C1B18]">
                {transcriptLines.map((line) => (
                  <p key={line.id} className="border-l-2 border-[#D8D2C5] pl-2">
                    {renderHighlightedLine(
                      line.text,
                      line.highlightedSpans,
                      line.isWarningOnly,
                    )}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Pre-Loss Protection Interlocks (2x2 Grid) */}
          <div className="rounded-2xl border border-[#E6E0D4] bg-white/75 p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5952]">
                Pre-Loss Protection Interlocks
              </span>
              <Lock
                className={`h-3 w-3 ${
                  isIntervening ? 'text-[#244F40]' : 'text-[#8C877C]'
                }`}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div
                className={`rounded-xl border px-2 py-1.5 transition-colors duration-300 ${
                  isIntervening
                    ? 'border-[#244F40]/30 bg-[#EBF2EE] text-[#244F40]'
                    : 'border-[#E6E0D4] bg-[#FAF8F4] text-[#5C5952]'
                }`}
              >
                <p className="font-medium">Caller Audio</p>
                <p className="font-semibold text-[#1C1B18]">
                  {isIntervening ? 'HARD-MUTED' : 'Monitoring'}
                </p>
              </div>
              <div
                className={`rounded-xl border px-2 py-1.5 transition-colors duration-300 ${
                  isIntervening
                    ? 'border-[#244F40]/30 bg-[#EBF2EE] text-[#244F40]'
                    : 'border-[#E6E0D4] bg-[#FAF8F4] text-[#5C5952]'
                }`}
              >
                <p className="font-medium">UPI &amp; Banking Apps</p>
                <p className="font-semibold text-[#1C1B18]">
                  {isIntervening ? '2-MIN COOLING-OFF LOCK' : 'Standby'}
                </p>
              </div>
              <div
                className={`rounded-xl border px-2 py-1.5 transition-colors duration-300 ${
                  isIntervening
                    ? 'border-[#244F40]/30 bg-[#EBF2EE] text-[#244F40]'
                    : 'border-[#E6E0D4] bg-[#FAF8F4] text-[#5C5952]'
                }`}
              >
                <p className="font-medium">Screen-Share / AnyDesk</p>
                <p className="font-semibold text-[#1C1B18]">
                  {isIntervening ? 'BLOCKED' : 'Guarded'}
                </p>
              </div>
              <div
                className={`rounded-xl border px-2 py-1.5 transition-colors duration-300 ${
                  isIntervening
                    ? 'border-[#244F40]/30 bg-[#EBF2EE] text-[#244F40]'
                    : 'border-[#E6E0D4] bg-[#FAF8F4] text-[#5C5952]'
                }`}
              >
                <p className="font-medium">Voice Assurance</p>
                <p className="font-semibold text-[#1C1B18]">
                  {isIntervening ? 'VERIFIED REAL ARYAN' : 'Ready'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer / Primary 58px Action Button */}
        {isIntervening ? (
          <div className="space-y-1.5 pt-1">
            {callEndedByUser ? (
              <>
                <div className="flex h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#244F40] bg-[#EBF2EE] text-xs font-semibold text-[#244F40]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Call Ended · Calling Aryan Directly</span>
                </div>
                {hasInterceptionRecord && (
                  <button
                    type="button"
                    onClick={onDownloadInterceptionRecord}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8D2C5] bg-white py-2 text-[11px] font-medium text-[#1C1B18] hover:bg-[#EBF2EE]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#244F40]" />
                    <span>Download Signed Interception Record (.json)</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onHangUpAndCallAryan}
                className="flex h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-[#244F40] text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1C3E32]"
              >
                <PhoneOff className="h-4 w-4" />
                <span>Hang Up &amp; Call Aryan</span>
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E6E0D4] bg-white/65 px-3 py-2 text-center">
            <p className="text-[11px] font-medium text-[#244F40]">
              {voiceStatus === 'missing'
                ? 'Visual reassurance ready · Tap any scenario above to test'
                : "Aryan's 2-tier voice assurance ready"}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
