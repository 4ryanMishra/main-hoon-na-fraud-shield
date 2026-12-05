import { useCallback, useEffect, useRef, useState } from 'react';
import { AryanWitnessView } from './components/AryanWitnessView';
import { KajalPhoneView } from './components/KajalPhoneView';
import { TelemetryDrawer, type TrajectoryPoint } from './components/TelemetryDrawer';
import { TopControlBar } from './components/TopControlBar';
import { SCENARIOS, type ScenarioId } from './data/scenarios';
import { runTwelveCaseBenchmark, type BenchmarkSummary } from './engine/benchmark';
import {
  createSignedPresenceToken,
  verifyChain,
} from './engine/evidenceChain';
import { extractFallbackSignals } from './engine/fallbackExtractor';
import { CoercionEngine } from './engine/stateMachine';
import type {
  AnalyzeResponse,
  ChainBlock,
  ChainVerificationResult,
  EngineSnapshot,
  SignedPresenceToken,
} from './engine/types';
import { useSpeechStream } from './hooks/useSpeechStream';
import { cancelCallerSpeech, speakCallerLine } from './lib/callerSynth';
import {
  clearCustomVoiceBlob,
  playGuardianVoice,
  resolveGuardianVoiceStatus,
  saveCustomVoiceBlob,
  testPlayCustomVoice,
  unlockAudio,
  type GuardianVoiceStatus,
  type VoiceTier,
} from './lib/voiceVault';

const SAFE_WORD_STORAGE_KEY = 'main-hoon-na-safe-word';
const DEFAULT_SAFE_WORD_QUESTION = 'What is our family code word?';
const DEFAULT_PRESENCE_MESSAGE =
  "Mumma, I'm right here on the line. Hang up now and call me back.";
const SYNC_CHANNEL_NAME = 'main-hoon-na-sync';

type SyncMessage =
  | { type: 'STEP_IN'; token: SignedPresenceToken }
  | { type: 'SAFE_WORD'; active: boolean }
  | { type: 'CALM_PAUSE'; seconds: number }
  | { type: 'RESET' };

function loadLocalSafeWord(): string {
  try {
    return (
      window.localStorage.getItem(SAFE_WORD_STORAGE_KEY) ||
      DEFAULT_SAFE_WORD_QUESTION
    );
  } catch {
    return DEFAULT_SAFE_WORD_QUESTION;
  }
}

export function App() {
  const engineRef = useRef(new CoercionEngine('live-session'));
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scenarioRunIdRef = useRef(0);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const prevStateRef = useRef<EngineSnapshot['state']>('CALM');
  const watchVoicePlayedRef = useRef(false);

  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() =>
    engineRef.current.getSnapshot(),
  );
  const [trajectory, setTrajectory] = useState<TrajectoryPoint[]>([]);
  const [lastTranscriptText, setLastTranscriptText] = useState('');

  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId | null>(
    null,
  );
  const [isScenarioRunning, setIsScenarioRunning] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [callerLabel, setCallerLabel] = useState('Incoming Call');
  const [callerSubtitle, setCallerSubtitle] = useState('Live Audio Stream');
  const [liveCaption, setLiveCaption] = useState('');

  const [callerVoiceEnabled, setCallerVoiceEnabled] = useState(true);
  const callerVoiceEnabledRef = useRef(true);
  callerVoiceEnabledRef.current = callerVoiceEnabled;

  const [simulateOutage, setSimulateOutage] = useState(false);
  const simulateOutageRef = useRef(false);
  simulateOutageRef.current = simulateOutage;

  const [voiceStatus, setVoiceStatus] = useState<GuardianVoiceStatus>('default');
  const [isVoicePlaying, setIsVoicePlaying] = useState(false);
  const [voicePlayedOnMummaPhone, setVoicePlayedOnMummaPhone] = useState(false);

  const [safeWordQuestion, setSafeWordQuestion] = useState<string>(
    loadLocalSafeWord,
  );
  const [manualSafeWordSent, setManualSafeWordSent] = useState(false);
  const [customPresenceMessage, setCustomPresenceMessage] = useState(
    DEFAULT_PRESENCE_MESSAGE,
  );
  const [presenceToken, setPresenceToken] =
    useState<SignedPresenceToken | null>(null);
  const [calmPauseRemainingSec, setCalmPauseRemainingSec] = useState<
    number | null
  >(null);
  const [callEndedByUser, setCallEndedByUser] = useState(false);

  const [isTelemetryOpen, setIsTelemetryOpen] = useState(false);
  const [tamperedChain, setTamperedChain] = useState<ChainBlock[] | null>(null);
  const [chainVerification, setChainVerification] =
    useState<ChainVerificationResult | null>(null);
  const [benchmarkSummary, setBenchmarkSummary] =
    useState<BenchmarkSummary | null>(null);
  const [isRunningBenchmark, setIsRunningBenchmark] = useState(false);

  // Initialize voice vault status & BroadcastChannel
  useEffect(() => {
    void resolveGuardianVoiceStatus().then(setVoiceStatus);

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.onmessage = (event: MessageEvent<SyncMessage>) => {
        const msg = event.data;
        if (msg.type === 'STEP_IN') {
          setPresenceToken(msg.token);
        } else if (msg.type === 'SAFE_WORD') {
          setManualSafeWordSent(msg.active);
        } else if (msg.type === 'CALM_PAUSE') {
          setCalmPauseRemainingSec(msg.seconds);
        } else if (msg.type === 'RESET') {
          setPresenceToken(null);
          setManualSafeWordSent(false);
          setCalmPauseRemainingSec(null);
        }
      };
      channelRef.current = ch;
    }

    return () => {
      cancelCallerSpeech();
      channelRef.current?.close();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  // Ticking call timer while callActive is true
  useEffect(() => {
    if (!callActive) return;
    const id = window.setInterval(() => {
      setCallDurationSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [callActive]);

  // 2-Minute Calm Pause countdown
  useEffect(() => {
    if (calmPauseRemainingSec === null || calmPauseRemainingSec <= 0) return;
    const timer = window.setInterval(() => {
      setCalmPauseRemainingSec((prev) =>
        prev !== null && prev > 1 ? prev - 1 : 0,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [calmPauseRemainingSec]);

  const triggerVoicePlayback = useCallback(async (tier: VoiceTier) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    const result = await playGuardianVoice(audioRef.current, tier);
    setVoiceStatus(result.status);
    if (result.objectUrlToRevoke) {
      objectUrlRef.current = result.objectUrlToRevoke;
    }
    if (result.played) {
      setIsVoicePlaying(true);
      if (tier === 'intervene') {
        setVoicePlayedOnMummaPhone(true);
      }
    }
  }, []);

  // 2-Tier Voice Assurance transitions: WATCH/ALERT soft check-in, INTERVENE interrupts synthetic caller
  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = snapshot.state;

    if (
      (snapshot.state === 'WATCH' || snapshot.state === 'ALERT') &&
      prevState === 'CALM' &&
      !watchVoicePlayedRef.current
    ) {
      watchVoicePlayedRef.current = true;
      void triggerVoicePlayback('watch');
    }

    if (prevState !== 'INTERVENE' && snapshot.state === 'INTERVENE') {
      cancelCallerSpeech();
      void triggerVoicePlayback('intervene');
    }
  }, [snapshot.state, triggerVoicePlayback]);

  const ingestTranscriptChunk = useCallback(
    async (
      text: string,
      _source: 'scenario' | 'mic' | 'paste',
      timestampMs: number = Date.now(),
    ) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      setCallActive(true);
      setLiveCaption(trimmed);
      setLastTranscriptText(trimmed);

      let analyzePayload: AnalyzeResponse;

      if (simulateOutageRef.current) {
        const t0 = performance.now();
        analyzePayload = {
          signals: extractFallbackSignals(trimmed),
          engine: 'fallback',
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          fallbackReason: 'simulated_api_outage',
        };
      } else {
        try {
          const res = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: trimmed, timestampMs }),
          });

          if (res.ok) {
            analyzePayload = (await res.json()) as AnalyzeResponse;
          } else {
            analyzePayload = {
              signals: extractFallbackSignals(trimmed),
              engine: 'fallback',
              latencyMs: 1,
              fallbackReason: `http_${res.status}`,
            };
          }
        } catch {
          analyzePayload = {
            signals: extractFallbackSignals(trimmed),
            engine: 'fallback',
            latencyMs: 1,
            fallbackReason: 'network_unreachable',
          };
        }
      }

      const nextSnapshot = await engineRef.current.ingestAnalyzeResult(
        trimmed,
        analyzePayload,
        timestampMs,
      );
      setSnapshot(nextSnapshot);
      setTamperedChain(null);
      setChainVerification(null);
      setTrajectory((prev) => [
        ...prev,
        {
          turn: nextSnapshot.turnCount,
          cusumScore: nextSnapshot.cusum.score,
          beliefC: nextSnapshot.dempsterShafer.beliefCoercive,
          plausibilityC: nextSnapshot.dempsterShafer.plausibilityCoercive,
        },
      ]);
    },
    [],
  );

  const {
    supported: micSupported,
    isListening,
    interimText,
    error: micError,
    toggleListening,
    stopListening,
  } = useSpeechStream({
    onFinalChunk: (chunk) => ingestTranscriptChunk(chunk, 'mic'),
  });

  function resetAllState(sessionLabel = 'live-session') {
    scenarioRunIdRef.current += 1;
    cancelCallerSpeech();
    stopListening();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    watchVoicePlayedRef.current = false;
    setIsVoicePlaying(false);
    setVoicePlayedOnMummaPhone(false);
    setIsScenarioRunning(false);
    setActiveScenarioId(null);
    setCallActive(false);
    setCallDurationSec(0);
    setCallerLabel('Incoming Call');
    setCallerSubtitle('Live Audio Stream');
    setLiveCaption('');
    setLastTranscriptText('');
    setPresenceToken(null);
    setManualSafeWordSent(false);
    setCalmPauseRemainingSec(null);
    setCallEndedByUser(false);
    setTamperedChain(null);
    setChainVerification(null);
    setTrajectory([]);
    prevStateRef.current = 'CALM';
    setSnapshot(engineRef.current.reset(sessionLabel));
    channelRef.current?.postMessage({ type: 'RESET' } satisfies SyncMessage);
  }

  async function handleRunScenario(id: ScenarioId) {
    unlockAudio(audioRef.current);
    resetAllState(`scenario-${id}`);

    const runId = scenarioRunIdRef.current;
    const scenario = SCENARIOS[id];
    setActiveScenarioId(id);
    setIsScenarioRunning(true);
    setCallActive(true);
    setCallDurationSec(0);
    setCallerLabel(scenario.callerLabel);
    setCallerSubtitle(scenario.callerSubtitle);

    const baseTime = Date.now();
    for (let i = 0; i < scenario.turns.length; i += 1) {
      if (scenarioRunIdRef.current !== runId) return;
      const turn = scenario.turns[i];

      if (
        callerVoiceEnabledRef.current &&
        prevStateRef.current !== 'INTERVENE'
      ) {
        speakCallerLine(turn.text, true);
      }

      await ingestTranscriptChunk(
        turn.text,
        'scenario',
        baseTime + turn.offsetMs,
      );

      if (scenarioRunIdRef.current !== runId) return;
      if (i < scenario.turns.length - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 1600));
      }
    }

    if (scenarioRunIdRef.current === runId) {
      setIsScenarioRunning(false);
    }
  }

  function handleToggleMic() {
    unlockAudio(audioRef.current);
    if (!isListening) {
      cancelCallerSpeech();
      setCallActive(true);
      setCallDurationSec(0);
      setCallerLabel('Speaker Call · Live Mic (en-IN)');
      setCallerSubtitle('Chrome Web Speech Stream');
    }
    toggleListening();
  }

  function handleToggleCallerVoice() {
    setCallerVoiceEnabled((prev) => {
      if (prev) cancelCallerSpeech();
      return !prev;
    });
  }

  function handleSubmitCustomText(text: string) {
    unlockAudio(audioRef.current);
    setCallerLabel('Manual Transcript Check');
    setCallerSubtitle('Direct Evaluation Input');
    void ingestTranscriptChunk(text, 'paste');
  }

  function handleSaveSafeWord(question: string) {
    setSafeWordQuestion(question);
    try {
      window.localStorage.setItem(SAFE_WORD_STORAGE_KEY, question);
    } catch {
      // Ignore storage quota errors
    }
  }

  async function handleSaveCustomVoice(blob: Blob) {
    await saveCustomVoiceBlob(blob);
    setVoiceStatus('custom');
  }

  async function handleClearCustomVoice() {
    await clearCustomVoiceBlob();
    setVoiceStatus(await resolveGuardianVoiceStatus());
  }

  async function handleStepIntoRoom() {
    const message = customPresenceMessage.trim() || DEFAULT_PRESENCE_MESSAGE;
    const token = await createSignedPresenceToken(
      snapshot.sessionId,
      Date.now(),
      'family-local-salt',
      message,
    );
    setPresenceToken(token);
    channelRef.current?.postMessage({
      type: 'STEP_IN',
      token,
    } satisfies SyncMessage);
  }

  function handleSendSafeWord() {
    setManualSafeWordSent(true);
    channelRef.current?.postMessage({
      type: 'SAFE_WORD',
      active: true,
    } satisfies SyncMessage);
  }

  function handleTriggerCalmPause() {
    setCalmPauseRemainingSec(120);
    channelRef.current?.postMessage({
      type: 'CALM_PAUSE',
      seconds: 120,
    } satisfies SyncMessage);
  }

  function handleHangUpAndCallAryan() {
    cancelCallerSpeech();
    setCallEndedByUser(true);
    setCallActive(false);
    stopListening();
    scenarioRunIdRef.current += 1;
    setIsScenarioRunning(false);
  }

  function handleDownloadInterceptionRecord() {
    const record = {
      exportedAt: new Date().toISOString(),
      sessionId: snapshot.sessionId,
      finalState: snapshot.state,
      timeToInterveneMs: snapshot.timeToInterveneMs,
      firedInvariants: snapshot.firedInvariants,
      realityAnchor: snapshot.realityAnchor,
      dempsterShafer: snapshot.dempsterShafer,
      cusum: snapshot.cusum,
      entropy: snapshot.entropy,
      chainHeadHash: snapshot.chainHeadHash,
      evidenceChain: tamperedChain ?? snapshot.evidenceChain,
      guardianPresenceToken: presenceToken,
    };
    const blob = new Blob([JSON.stringify(record, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `main-hoon-na-record-${snapshot.sessionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleTamperBlock() {
    if (snapshot.evidenceChain.length < 2) return;
    const mutated = snapshot.evidenceChain.map((block, idx) =>
      idx === 1
        ? {
            ...block,
            payload: { ...block.payload, text: 'TAMPERED_TRANSCRIPT_PAYLOAD' },
          }
        : block,
    );
    setTamperedChain(mutated);
    setChainVerification(null);
  }

  async function handleVerifyChain() {
    const chainToCheck = tamperedChain ?? snapshot.evidenceChain;
    const res = await verifyChain(chainToCheck);
    setChainVerification(res);
  }

  async function handleRunBenchmark() {
    setIsRunningBenchmark(true);
    try {
      const summary = await runTwelveCaseBenchmark();
      setBenchmarkSummary(summary);
    } finally {
      setIsRunningBenchmark(false);
    }
  }

  const safeWordActive = snapshot.safeWordActivated || manualSafeWordSent;

  return (
    <div className="flex min-h-screen flex-col bg-[#F2EFE9] text-[#1C1B18]">
      <audio
        ref={audioRef}
        preload="auto"
        onEnded={() => setIsVoicePlaying(false)}
        onPause={() => setIsVoicePlaying(false)}
      />

      <TopControlBar
        activeScenarioId={activeScenarioId}
        isScenarioRunning={isScenarioRunning}
        isListening={isListening}
        micSupported={micSupported}
        micError={micError}
        callerVoiceEnabled={callerVoiceEnabled}
        simulateOutage={simulateOutage}
        isTelemetryOpen={isTelemetryOpen}
        onRunScenario={(id) => void handleRunScenario(id)}
        onToggleMic={handleToggleMic}
        onToggleCallerVoice={handleToggleCallerVoice}
        onToggleOutage={() => setSimulateOutage((prev) => !prev)}
        onSubmitCustomText={handleSubmitCustomText}
        onReset={() => resetAllState()}
        onToggleTelemetry={() => setIsTelemetryOpen((prev) => !prev)}
      />

      {/* Centered Split-Phone Stage */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-3">
        <div className="flex w-full max-w-[840px] flex-col items-center justify-center gap-7 lg:flex-row lg:items-start">
          <KajalPhoneView
            shieldState={snapshot.state}
            callActive={callActive}
            callDurationSec={callDurationSec}
            isListeningMic={isListening}
            callerLabel={callerLabel}
            callerSubtitle={callerSubtitle}
            liveCaption={liveCaption}
            interimCaption={interimText}
            realityAnchor={snapshot.realityAnchor}
            safeWordActive={safeWordActive}
            safeWordQuestion={safeWordQuestion || DEFAULT_SAFE_WORD_QUESTION}
            presenceToken={presenceToken}
            calmPauseRemainingSec={calmPauseRemainingSec}
            voiceStatus={voiceStatus}
            isVoicePlaying={isVoicePlaying}
            callEndedByUser={callEndedByUser}
            hasInterceptionRecord={snapshot.evidenceChain.length > 0}
            onReplayVoice={(tier) => void triggerVoicePlayback(tier)}
            onHangUpAndCallAryan={handleHangUpAndCallAryan}
            onDownloadInterceptionRecord={handleDownloadInterceptionRecord}
          />

          <AryanWitnessView
            shieldState={snapshot.state}
            activeSignals={snapshot.activeSignals}
            firedInvariants={snapshot.firedInvariants}
            timeToInterveneMs={snapshot.timeToInterveneMs}
            voiceStatus={voiceStatus}
            voicePlayedOnMummaPhone={voicePlayedOnMummaPhone}
            safeWordQuestion={safeWordQuestion}
            safeWordSent={safeWordActive}
            customPresenceMessage={customPresenceMessage}
            hasSteppedIn={presenceToken !== null}
            calmPauseActive={
              calmPauseRemainingSec !== null && calmPauseRemainingSec > 0
            }
            onSaveSafeWord={handleSaveSafeWord}
            onChangeCustomPresenceMessage={setCustomPresenceMessage}
            onPauseLiveMic={stopListening}
            onSaveCustomVoice={handleSaveCustomVoice}
            onTestPlayCustomVoice={() => void testPlayCustomVoice(audioRef.current)}
            onClearCustomVoice={handleClearCustomVoice}
            onStepIntoRoom={() => void handleStepIntoRoom()}
            onSendSafeWord={handleSendSafeWord}
            onTriggerCalmPause={handleTriggerCalmPause}
          />
        </div>

        <p className="mt-2.5 max-w-2xl text-center text-[11px] text-[#5C5952]">
          Dual-phone evaluation stage · Production architecture runs as a
          single-phone background companion on Mumma&apos;s handset.
        </p>
      </main>

      <TelemetryDrawer
        snapshot={snapshot}
        trajectory={trajectory}
        lastTranscriptText={lastTranscriptText}
        isOpen={isTelemetryOpen}
        isTampered={tamperedChain !== null}
        chainVerification={chainVerification}
        benchmarkSummary={benchmarkSummary}
        isRunningBenchmark={isRunningBenchmark}
        onToggleOpen={() => setIsTelemetryOpen((prev) => !prev)}
        onVerifyChain={() => void handleVerifyChain()}
        onTamperBlock={handleTamperBlock}
        onRunBenchmark={() => void handleRunBenchmark()}
      />
    </div>
  );
}

export default App;
