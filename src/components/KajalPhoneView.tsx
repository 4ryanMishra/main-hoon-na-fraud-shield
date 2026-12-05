import {
  CheckCircle2,
  Download,
  KeyRound,
  Mic,
  PauseCircle,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import type { ShieldState, SignedPresenceToken } from '../engine/types';
import {
  EMERGENCY_ENGLISH_VOICE_CAPTION,
  WATCH_ENGLISH_VOICE_CAPTION,
  type GuardianVoiceStatus,
} from '../lib/voiceVault';

interface KajalPhoneViewProps {
  shieldState: ShieldState;
  callActive: boolean;
  callDurationSec: number;
  isListeningMic: boolean;
  callerLabel: string;
  callerSubtitle: string;
  liveCaption: string;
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

export function KajalPhoneView({
  shieldState,
  callActive,
  callDurationSec,
  isListeningMic,
  callerLabel,
  callerSubtitle,
  liveCaption,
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

  const displayCaption = interimCaption || liveCaption;

  return (
    <section
      aria-label="Kajal's Phone"
      className={`relative flex h-[calc(100vh-148px)] min-h-[520px] max-h-[680px] w-full max-w-[390px] flex-col overflow-hidden rounded-[36px] border border-[#E6E0D4] ${bgClass} text-[#1C1B18] shadow-[0_20px_50px_rgba(28,27,24,0.08)] transition-colors duration-400`}
    >
      {/* Top Phone Notch / Status Header */}
      <div className="flex shrink-0 items-center justify-between px-6 pt-4 pb-2.5">
        <span className="text-xs font-medium tracking-wide text-[#5C5952]">
          Kajal&apos;s Phone
        </span>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            shieldState === 'INTERVENE'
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
            {shieldState === 'INTERVENE'
              ? 'Aryan & Shield Active'
              : shieldState === 'WATCH' || shieldState === 'ALERT'
                ? 'Stay Calm · Checking'
                : 'Protected · Listening quietly'}
          </span>
        </div>
      </div>

      {/* Main Scrollable Content Area */}
      <div className="flex flex-1 flex-col justify-between overflow-y-auto px-5 pb-5 pt-1.5">
        {/* CALM / WATCH / ALERT VIEW */}
        {shieldState !== 'INTERVENE' && (
          <>
            <div className="space-y-3">
              {/* Live Speaker-Call Acoustic Banner */}
              {isListeningMic && (
                <div className="rounded-2xl border border-[#CFE0D7] bg-[#EBF2EE]/80 px-3.5 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#244F40]">
                      <Mic className="h-3.5 w-3.5 animate-pulse" />
                      Listening to Speaker Call · en-IN
                    </span>
                    <span className="font-mono text-[10px] text-[#5C5952]">
                      LIVE AUDIO
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#1C1B18]">
                    {interimCaption ||
                      liveCaption ||
                      'Put your phone on speaker near the mic. Speech is streamed safely...'}
                  </p>
                </div>
              )}

              {/* Incoming Call Card with Spoofed Caller ID + Ticking Timer */}
              {callActive && (
                <div className="rounded-2xl border border-[#E6E0D4] bg-white/85 p-3.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EBF2EE] text-[#244F40]">
                        <PhoneCall className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1C1B18]">
                          {callerLabel}
                        </p>
                        <p className="truncate text-[11px] text-[#5C5952]">
                          {callerSubtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#F2EFE9] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1C1B18]">
                      {formatTimer(callDurationSec)}
                    </span>
                  </div>
                  {displayCaption && !isListeningMic && (
                    <p className="mt-2.5 line-clamp-2 border-t border-[#E6E0D4] pt-2 text-xs leading-relaxed text-[#5C5952]">
                      &ldquo;{displayCaption}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Editorial Greeting / Grounding */}
              <div className="flex flex-col items-center py-5 text-center">
                <div
                  className={`mb-4 flex h-24 w-24 items-center justify-center rounded-full border ${
                    shieldState === 'WATCH' || shieldState === 'ALERT'
                      ? 'animate-breathe-slow border-[#E5C5A3] bg-[#FDF1DF]/80'
                      : 'animate-breathe-slow border-[#CFE0D7] bg-[#EBF2EE]/70'
                  }`}
                >
                  <ShieldCheck
                    className={`h-9 w-9 ${
                      shieldState === 'WATCH' || shieldState === 'ALERT'
                        ? 'text-[#B24C2B]'
                        : 'text-[#244F40]'
                    }`}
                  />
                </div>

                {shieldState === 'CALM' ? (
                  <>
                    <h2 className="font-serif text-[26px] font-medium leading-tight text-[#1C1B18]">
                      You are safe, Kajal.
                    </h2>
                    <p className="mt-2 max-w-[270px] text-xs leading-relaxed text-[#5C5952]">
                      Your shield is quietly listening in the background. Take
                      your time on every call.
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="font-serif text-[24px] font-medium leading-tight text-[#1C1B18]">
                      Take a breath. Do not rush.
                    </h2>
                    <p className="mt-1.5 max-w-[270px] text-xs leading-relaxed text-[#5C5952]">
                      No genuine official or family matter requires an instant
                      decision on the phone.
                    </p>
                  </>
                )}
              </div>

              {/* WATCH / ALERT Tier Voice Check-In Card */}
              {(shieldState === 'WATCH' || shieldState === 'ALERT') && (
                <div className="rounded-2xl border border-[#E5C5A3] bg-white/90 p-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Volume2 className="h-4 w-4 text-[#B24C2B]" />
                      <span className="text-xs font-semibold text-[#1C1B18]">
                        Aryan&apos;s Calm Check-In
                      </span>
                    </div>
                    {voiceStatus !== 'missing' && (
                      <button
                        type="button"
                        onClick={() => onReplayVoice('watch')}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D8D2C5] bg-[#FAF8F4] px-2 py-0.5 text-[10px] font-medium text-[#244F40] hover:bg-[#EBF2EE]"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        <span>Play</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5C5952]">
                    &ldquo;{WATCH_ENGLISH_VOICE_CAPTION}&rdquo;
                  </p>
                </div>
              )}
            </div>

            {/* Quiet Footer */}
            <div className="mt-3 rounded-2xl border border-[#E6E0D4] bg-white/60 px-4 py-2.5 text-center">
              <p className="text-xs font-medium text-[#244F40]">
                {voiceStatus === 'missing'
                  ? 'Visual reassurance ready · Tap any scenario above to test'
                  : voiceStatus === 'custom'
                    ? "Aryan's custom voice note ready"
                    : "Aryan's 2-tier voice assurance ready"}
              </p>
            </div>
          </>
        )}

        {/* INTERVENE VIEW (Hero Moment — Zero Clutter) */}
        {shieldState === 'INTERVENE' && (
          <div className="flex flex-1 flex-col justify-between space-y-2.5">
            <div className="space-y-2.5">
              {/* Slow 4-second CSS Breathing Circle */}
              <div className="flex items-center gap-3 rounded-2xl border border-[#CFE0D7] bg-[#EBF2EE]/75 px-3.5 py-2.5">
                <div className="animate-breathe-slow flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#244F40] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-serif text-base font-medium leading-snug text-[#1C1B18]">
                    Take a slow breath · You are safe
                  </p>
                  <p className="text-[11px] text-[#5C5952]">
                    Do not share codes or send any money right now.
                  </p>
                </div>
              </div>

              {/* Aryan Stepped In Verified Live Banner */}
              {presenceToken && (
                <div className="rounded-2xl border border-[#244F40]/30 bg-[#244F40] px-3.5 py-2.5 text-[#FAF8F4]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <CheckCircle2 className="h-4 w-4 text-[#A7DFC5]" />
                      Aryan is right here with you · Verified live
                    </span>
                    <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-[#EBF2EE]">
                      ID {presenceToken.shortTag.slice(0, 8)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#EBF2EE]">
                    &ldquo;{presenceToken.message}&rdquo;
                  </p>
                </div>
              )}

              {/* Aryan's Real Voice Card */}
              <div className="rounded-2xl border border-[#E6E0D4] bg-white p-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full ${
                        isVoicePlaying
                          ? 'bg-[#244F40] text-white'
                          : 'bg-[#EBF2EE] text-[#244F40]'
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#1C1B18]">
                        {voiceStatus === 'custom'
                          ? "Aryan's Custom Voice Note"
                          : "Aryan's Real Voice"}
                      </p>
                      <p className="text-[10px] text-[#5C5952]">
                        {voiceStatus === 'missing'
                          ? 'Visual reassurance mode'
                          : isVoicePlaying
                            ? 'Playing reassuring note...'
                            : 'Tap replay anytime'}
                      </p>
                    </div>
                  </div>
                  {voiceStatus !== 'missing' && (
                    <button
                      type="button"
                      onClick={() => onReplayVoice('intervene')}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D8D2C5] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-medium text-[#244F40] hover:bg-[#EBF2EE]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Replay</span>
                    </button>
                  )}
                </div>
                <p className="mt-2 border-t border-[#E6E0D4] pt-2 text-xs leading-relaxed text-[#1C1B18]">
                  &ldquo;{EMERGENCY_ENGLISH_VOICE_CAPTION}&rdquo;
                </p>
              </div>

              {/* Hardcoded Verified Reality Anchor Card */}
              {realityAnchor && (
                <div className="rounded-2xl border border-[#244F40]/30 bg-[#EBF2EE]/65 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#244F40]">
                    Verified Truth
                  </p>
                  <p className="mt-0.5 text-xs font-medium leading-snug text-[#1C1B18]">
                    {realityAnchor}
                  </p>
                </div>
              )}

              {/* Conditional Family Safe-Word Card */}
              {safeWordActive && (
                <div className="rounded-2xl border border-[#D4A373] bg-[#FEF8EE] p-3">
                  <div className="flex items-center gap-1.5 text-[#B24C2B]">
                    <KeyRound className="h-3.5 w-3.5" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      Family Code-Word Check
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-snug text-[#1C1B18]">
                    Ask the caller right now: &ldquo;{safeWordQuestion}&rdquo;
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5C5952]">
                    If they hesitate or make excuses, hang up immediately.
                  </p>
                </div>
              )}

              {/* Conditional 2-Minute Calm Pause Timer */}
              {calmPauseRemainingSec !== null && calmPauseRemainingSec > 0 && (
                <div className="flex items-center justify-between rounded-2xl border border-[#CFE0D7] bg-white px-3.5 py-2">
                  <div className="flex items-center gap-2">
                    <PauseCircle className="h-4 w-4 text-[#244F40]" />
                    <div>
                      <p className="text-xs font-semibold text-[#1C1B18]">
                        2-Minute Calm Pause
                      </p>
                      <p className="text-[10px] text-[#5C5952]">
                        Breathe slowly · Put the phone down
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-base font-semibold text-[#244F40]">
                    {formatTimer(calmPauseRemainingSec)}
                  </span>
                </div>
              )}
            </div>

            {/* Single Primary 58px CTA Button + Signed Record Download after Hang Up */}
            <div className="space-y-2 pt-1.5">
              {callEndedByUser ? (
                <>
                  <div className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-[#244F40] bg-[#EBF2EE] text-sm font-semibold text-[#244F40]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>Call Ended · Calling Aryan Directly</span>
                  </div>
                  {hasInterceptionRecord && (
                    <button
                      type="button"
                      onClick={onDownloadInterceptionRecord}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8D2C5] bg-white py-2 text-xs font-medium text-[#1C1B18] hover:bg-[#EBF2EE]"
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
                  className="flex h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#244F40] text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#1C3E32]"
                >
                  <PhoneOff className="h-5 w-5" />
                  <span>Hang Up &amp; Call Aryan</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
