import { useEffect, useRef, useState } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  Mic,
  PauseCircle,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  ExtractedSignal,
  ShieldState,
  TacticType,
  TriggeredInvariant,
} from '../engine/types';
import type { GuardianVoiceStatus } from '../lib/voiceVault';

interface AryanWitnessViewProps {
  shieldState: ShieldState;
  activeSignals: ExtractedSignal[];
  firedInvariants: TriggeredInvariant[];
  timeToInterveneMs: number | null;
  voiceStatus: GuardianVoiceStatus;
  voicePlayedOnMummaPhone: boolean;
  safeWordQuestion: string;
  safeWordSent: boolean;
  customPresenceMessage: string;
  hasSteppedIn: boolean;
  calmPauseActive: boolean;
  onSaveSafeWord: (question: string) => void;
  onChangeCustomPresenceMessage: (message: string) => void;
  onPauseLiveMic: () => void;
  onSaveCustomVoice: (blob: Blob) => Promise<void>;
  onTestPlayCustomVoice: () => void;
  onClearCustomVoice: () => Promise<void>;
  onStepIntoRoom: () => void;
  onSendSafeWord: () => void;
  onTriggerCalmPause: () => void;
}

const SIGNAL_PILL_LABELS: Record<TacticType, string> = {
  AUTHORITY: 'AUTHORITY CLAIM',
  ARREST_THREAT: 'ARREST THREAT',
  SECRECY_ISOLATION: 'SECRECY PRESSURE',
  URGENCY: 'ARTIFICIAL URGENCY',
  TRANSFER_DEMAND: 'TRANSFER DEMAND',
  CREDENTIAL_ASK: 'CREDENTIAL ASK',
  REMOTE_ACCESS: 'REMOTE SCREEN ACCESS',
  RELATIVE_DISTRESS: 'RELATIVE DISTRESS',
  BENIGN_ADVISORY: 'SAFE ADVISORY',
};

function formatRecTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AryanWitnessView({
  shieldState,
  activeSignals,
  firedInvariants,
  timeToInterveneMs,
  voiceStatus,
  voicePlayedOnMummaPhone,
  safeWordQuestion,
  safeWordSent,
  customPresenceMessage,
  hasSteppedIn,
  calmPauseActive,
  onSaveSafeWord,
  onChangeCustomPresenceMessage,
  onPauseLiveMic,
  onSaveCustomVoice,
  onTestPlayCustomVoice,
  onClearCustomVoice,
  onStepIntoRoom,
  onSendSafeWord,
  onTriggerCalmPause,
}: AryanWitnessViewProps) {
  const [clockStr, setClockStr] = useState(() =>
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
  );
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockStr(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      );
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setRecordingSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  async function handleStartRecording() {
    setRecError(null);
    // Pause Live Mic so Chrome releases the microphone cleanly for MediaRecorder
    onPauseLiveMic();

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        // Immediately release microphone tracks so Live Mic can re-acquire cleanly
        stream.getTracks().forEach((t) => t.stop());
        if (blob.size > 0) {
          await onSaveCustomVoice(blob);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setRecError('Microphone permission denied for voice recording.');
    }
  }

  function handleStopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  const requestPills = Array.from(
    new Set(
      activeSignals
        .filter(
          (s) => s.polarity === 'request' && s.tactic !== 'BENIGN_ADVISORY',
        )
        .map((s) => SIGNAL_PILL_LABELS[s.tactic]),
    ),
  );

  const primaryPatternLabel =
    firedInvariants.length > 0
      ? firedInvariants[firedInvariants.length - 1].label
      : 'High-Pressure Coercion Pattern';

  return (
    <section
      aria-label="Aryan's Witness Room for Mumma"
      className="relative flex h-[calc(100vh-148px)] min-h-[540px] max-h-[680px] w-full max-w-[390px] xl:max-w-[360px] flex-col overflow-hidden rounded-[36px] border border-[#2E3338] bg-[#16181A] text-[#F3F4F6] shadow-[0_20px_50px_rgba(22,24,26,0.28)]"
    >
      {/* Top Modular Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#2E3338] px-5 pt-4 pb-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#9CA3AF]">
            WITNESS ROOM · {clockStr}
          </p>
          <p className="text-xs text-[#9CA3AF]">Aryan&apos;s Guardian Console</p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2E3338] bg-[#202326] px-2.5 py-1 font-mono text-[11px] font-medium">
          <span
            className={`h-2 w-2 rounded-full ${
              shieldState === 'INTERVENE'
                ? 'bg-[#E05A47]'
                : shieldState === 'WATCH' || shieldState === 'ALERT'
                  ? 'bg-[#D97706]'
                  : 'bg-[#4E9F80]'
            }`}
          />
          <span>
            {shieldState === 'INTERVENE'
              ? 'MUMMA: INTERVENE'
              : shieldState === 'WATCH' || shieldState === 'ALERT'
                ? 'MUMMA: CAUTION'
                : 'MUMMA: SAFE'}
          </span>
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex flex-1 flex-col justify-between overflow-y-auto px-5 py-3.5 space-y-3">
        {/* CALM MODE */}
        {shieldState === 'CALM' && (
          <>
            <div className="space-y-3">
              {/* High-Contrast Focal Card */}
              <div className="rounded-2xl bg-[#F4F3EF] p-4 text-[#16181A]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#244F40]">
                    <ShieldCheck className="h-4 w-4" />
                    Quiet Oversight
                  </span>
                  <Lock className="h-3.5 w-3.5 text-[#5C5952]" />
                </div>
                <h2 className="mt-2 text-xl font-bold tracking-tight">
                  Mumma is safe.
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#5C5952]">
                  Oversight without overreach — zero routine call audio or
                  transcripts are shared with you.
                </p>
              </div>

              {/* Judge / Guardian Live Voice Recorder Module */}
              <div className="rounded-2xl border border-[#2E3338] bg-[#202326] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                    Voice Assurance for Mumma
                  </span>
                  <span className="rounded bg-[#16181A] px-2 py-0.5 font-mono text-[10px] text-[#4E9F80]">
                    {voiceStatus === 'custom'
                      ? 'Custom Saved'
                      : voiceStatus === 'default'
                        ? 'Default 2-Tier'
                        : 'Visual Caption'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={() => void handleStartRecording()}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#2E3338] bg-[#16181A] px-3 py-2 text-xs font-medium text-[#F3F4F6] transition-colors hover:border-[#4E9F80]"
                    >
                      <Mic className="h-3.5 w-3.5 text-[#4E9F80]" />
                      <span>Record Custom Voice</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E05A47] bg-[#E05A47]/20 px-3 py-2 text-xs font-semibold text-[#F3F4F6]"
                    >
                      <Square className="h-3.5 w-3.5 fill-current text-[#E05A47]" />
                      <span>
                        Stop &amp; Save to Vault ({formatRecTimer(recordingSec)})
                      </span>
                    </button>
                  )}

                  {voiceStatus === 'custom' && !isRecording && (
                    <>
                      <button
                        type="button"
                        onClick={onTestPlayCustomVoice}
                        title="Test Play saved voice clip"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#2E3338] bg-[#16181A] px-2.5 py-2 text-[11px] font-medium text-[#4E9F80] hover:border-[#4E9F80]"
                      >
                        <Play className="h-3 w-3" />
                        <span>Test Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onClearCustomVoice()}
                        title="Reset to default voice"
                        className="rounded-xl border border-[#2E3338] bg-[#16181A] p-2 text-[#9CA3AF] hover:text-[#E05A47]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>

                {recError && (
                  <p className="text-[11px] text-[#E05A47]">{recError}</p>
                )}
              </div>

              {/* Local-Only Family Safe-Word Setup */}
              <div className="rounded-2xl border border-[#2E3338] bg-[#202326] p-3.5 space-y-1.5">
                <label
                  htmlFor="safe-word-input"
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>Family Safe-Word Question</span>
                </label>
                <input
                  id="safe-word-input"
                  type="text"
                  value={safeWordQuestion}
                  onChange={(e) => onSaveSafeWord(e.target.value)}
                  className="w-full rounded-xl border border-[#2E3338] bg-[#16181A] px-3 py-1.5 text-xs text-[#F3F4F6] focus:border-[#4E9F80] focus:outline-none"
                />
                <p className="font-mono text-[10px] text-[#9CA3AF]">
                  Stored locally · Never sent to AI
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#2E3338] bg-[#202326]/60 px-3 py-2 text-center font-mono text-[10px] text-[#9CA3AF]">
              Standing by · Mumma&apos;s call privacy preserved
            </div>
          </>
        )}

        {/* WATCH / ALERT MODE */}
        {(shieldState === 'WATCH' || shieldState === 'ALERT') && (
          <div className="flex flex-1 flex-col justify-between space-y-3">
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#D97706]/60 bg-[#202326] p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D97706]">
                  <Radio className="h-4 w-4" />
                  <span>Early Pressure Signal</span>
                </div>
                <h2 className="mt-2 text-lg font-bold leading-snug text-[#F3F4F6]">
                  Possible pressure detected on Mumma&apos;s call.
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  Transcripts stay private on Mumma&apos;s phone. Only abstract
                  pressure indicators are surfaced here.
                </p>
              </div>

              {/* Modular Signal Pills */}
              <div className="rounded-2xl border border-[#2E3338] bg-[#202326] p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                  Observed Pressure Indicators
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {requestPills.length > 0 ? (
                    requestPills.map((label) => (
                      <span
                        key={label}
                        className="rounded-lg border border-[#D97706]/40 bg-[#D97706]/10 px-2 py-1 font-mono text-[10px] font-medium text-[#FBBF24]"
                      >
                        {label}
                      </span>
                    ))
                  ) : (
                    <span className="font-mono text-xs text-[#9CA3AF]">
                      Monitoring call cadence...
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#2E3338] bg-[#202326] px-3.5 py-2.5 text-center text-xs text-[#9CA3AF]">
              Ready to step in for Mumma if escalation crosses threshold.
            </div>
          </div>
        )}

        {/* INTERVENE MODE (Active Guardian Takeover) */}
        {shieldState === 'INTERVENE' && (
          <div className="flex flex-1 flex-col justify-between space-y-2.5">
            <div className="space-y-2.5">
              {/* High-Contrast Top Alert Module */}
              <div className="rounded-2xl bg-[#F4F3EF] p-3.5 text-[#16181A]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E05A47]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Active Takeover
                  </span>
                  {timeToInterveneMs !== null && (
                    <span className="rounded bg-[#16181A] px-2 py-0.5 font-mono text-[10px] font-medium text-[#F4F3EF]">
                      TTI {(timeToInterveneMs / 1000).toFixed(1)}s
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 text-lg font-bold leading-tight">
                  Mumma needs your reassurance now.
                </h2>
                <p className="mt-0.5 font-mono text-[10px] font-medium text-[#5C5952]">
                  {primaryPatternLabel}
                </p>
              </div>

              {/* Editable Custom Reassurance Message + Step Into the Room */}
              <div className="rounded-2xl border border-[#2E3338] bg-[#202326] p-3 space-y-2">
                <label
                  htmlFor="custom-reassurance-msg"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]"
                >
                  Custom Reassurance Message for Mumma
                </label>
                <input
                  id="custom-reassurance-msg"
                  type="text"
                  value={customPresenceMessage}
                  onChange={(e) => onChangeCustomPresenceMessage(e.target.value)}
                  className="w-full rounded-xl border border-[#2E3338] bg-[#16181A] px-2.5 py-1.5 text-xs text-[#F3F4F6] focus:border-[#4E9F80] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={onStepIntoRoom}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    hasSteppedIn
                      ? 'border border-[#4E9F80] bg-[#4E9F80]/15 text-[#4E9F80]'
                      : 'bg-[#F4F3EF] text-[#16181A] hover:bg-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="h-4 w-4" />
                    <span>
                      {hasSteppedIn
                        ? 'In the room with Mumma ✓'
                        : 'Step Into the Room'}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider opacity-75">
                    {hasSteppedIn ? 'Signed' : 'Push Live'}
                  </span>
                </button>
              </div>

              {/* Remaining Takeover Controls */}
              <button
                type="button"
                onClick={onSendSafeWord}
                className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                  safeWordSent
                    ? 'border-[#D97706] bg-[#D97706]/15 text-[#FBBF24]'
                    : 'border-[#2E3338] bg-[#202326] text-[#F3F4F6] hover:border-[#D97706]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <KeyRound className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>
                    {safeWordSent
                      ? 'Safe-Word Challenge Active'
                      : 'Send Safe-Word Challenge'}
                  </span>
                </span>
                {safeWordSent && <Check className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={onTriggerCalmPause}
                className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                  calmPauseActive
                    ? 'border-[#4E9F80] bg-[#4E9F80]/15 text-[#4E9F80]'
                    : 'border-[#2E3338] bg-[#202326] text-[#F3F4F6] hover:border-[#4E9F80]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <PauseCircle className="h-3.5 w-3.5 text-[#4E9F80]" />
                  <span>
                    {calmPauseActive
                      ? '2-Min Calm Pause Active'
                      : 'Trigger 2-Min Calm Pause'}
                  </span>
                </span>
                {calmPauseActive && <Check className="h-3.5 w-3.5" />}
              </button>
            </div>

            {/* Live Status Readout */}
            <div className="rounded-xl border border-[#2E3338] bg-[#202326] px-3 py-2 font-mono text-[10px] text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1.5 text-[#4E9F80]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4E9F80]" />
                {voicePlayedOnMummaPhone
                  ? "Aryan's voice note played on Mumma's phone"
                  : "Visual reassurance & reality anchor active on Mumma's phone"}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
