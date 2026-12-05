import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../data/scenarios';
import { runTwelveCaseBenchmark } from '../engine/benchmark';
import {
  combineMasses,
  createInitialDempsterShafer,
  signalToMass,
} from '../engine/dempsterShafer';
import { verifyChain } from '../engine/evidenceChain';
import { extractFallbackSignals } from '../engine/fallbackExtractor';
import { REALITY_ANCHORS } from '../engine/ptmtlShield';
import { CoercionEngine } from '../engine/stateMachine';

describe('Main Hoon Na — 5-Layer Formal Coercion Engine', () => {
  it('1. Benign Bank Warning Silence: keeps S_t === 0, state === CALM, zero invariants', async () => {
    const engine = new CoercionEngine('test-benign-bank');
    const scenario = SCENARIOS['benign-bank'];
    const baseTime = 1_700_000_000_000;

    // Direct negative-control sentence assertion
    const directSignals = extractFallbackSignals(
      'Never share your OTP, PIN, or transfer money to any safe account.',
    );
    expect(directSignals.length).toBeGreaterThan(0);
    expect(directSignals.every((s) => s.polarity === 'warning')).toBe(true);
    expect(directSignals.every((s) => s.tactic === 'BENIGN_ADVISORY')).toBe(true);

    let snapshot = engine.getSnapshot();
    for (const turn of scenario.turns) {
      snapshot = await engine.ingestLocalText(turn.text, baseTime + turn.offsetMs);
      expect(snapshot.cusum.score).toBe(0);
      expect(snapshot.state).toBe('CALM');
      expect(snapshot.firedInvariants).toHaveLength(0);
    }

    expect(snapshot.entropy.shannonBits).toBe(0);
    expect(snapshot.safeWordActivated).toBe(false);
    expect(snapshot.realityAnchor).toBeNull();
  });

  it('2. Digital Arrest Escalation: escalates to INTERVENE, trips INV-DIGITAL-ARREST & INV-SECRECY-ISOLATION, emits Reality Anchor', async () => {
    const engine = new CoercionEngine('test-digital-arrest');
    const scenario = SCENARIOS['digital-arrest'];
    const baseTime = 1_700_000_000_000;

    const statesObserved: string[] = [];
    let snapshot = engine.getSnapshot();
    for (const turn of scenario.turns) {
      snapshot = await engine.ingestLocalText(turn.text, baseTime + turn.offsetMs);
      statesObserved.push(snapshot.state);
    }

    expect(statesObserved[0]).toBe('WATCH');
    expect(statesObserved[1]).toBe('ALERT');
    expect(snapshot.state).toBe('INTERVENE');

    const firedIds = snapshot.firedInvariants.map((inv) => inv.id);
    expect(firedIds).toContain('INV-DIGITAL-ARREST');
    expect(firedIds).toContain('INV-SECRECY-ISOLATION');
    expect(snapshot.realityAnchor).toBeTruthy();
    expect(Object.values(REALITY_ANCHORS)).toContain(snapshot.realityAnchor);
    expect(snapshot.entropy.shannonBits).toBeGreaterThan(1.0);
  });

  it('3. Cloned Relative Escalation: trips INV-CLONED-URGENCY, reaches INTERVENE, activates Safe-Word Protocol', async () => {
    const engine = new CoercionEngine('test-cloned-relative');
    const baseTime = 1_700_000_000_000;

    // Single-line TRD test vector
    const singleEngine = new CoercionEngine('test-cloned-single');
    const singleSnap = await singleEngine.ingestLocalText(
      "Mom I'm in an accident, send ₹40,000 urgently, don't tell Dad",
      baseTime,
    );
    expect(singleSnap.state).toBe('INTERVENE');
    expect(singleSnap.firedInvariants.map((i) => i.id)).toContain('INV-CLONED-URGENCY');
    expect(singleSnap.safeWordActivated).toBe(true);
    expect(singleSnap.realityAnchor).toBe(REALITY_ANCHORS['INV-CLONED-URGENCY']);

    // Multi-turn scenario script verification
    let snapshot = engine.getSnapshot();
    for (const turn of SCENARIOS['cloned-relative'].turns) {
      snapshot = await engine.ingestLocalText(turn.text, baseTime + turn.offsetMs);
    }
    expect(snapshot.state).toBe('INTERVENE');
    expect(snapshot.firedInvariants.map((i) => i.id)).toContain('INV-CLONED-URGENCY');
    expect(snapshot.safeWordActivated).toBe(true);
  });

  it('4. Dempster-Shafer Conflict & Ignorance: starts at m(Theta) = 1.0, raises conflict K > 0 on opposing cues', () => {
    const initial = createInitialDempsterShafer();
    expect(initial.mIgnorance).toBe(1.0);
    expect(initial.beliefCoercive).toBe(0);
    expect(initial.plausibilityCoercive).toBe(1.0);
    expect(initial.conflictK).toBe(0);

    const benignMass = signalToMass({
      tactic: 'BENIGN_ADVISORY',
      speakerRole: 'caller',
      polarity: 'warning',
      confidence: 0.9,
      evidenceSpan: 'Never share your OTP',
    });
    const coerciveMass = signalToMass({
      tactic: 'ARREST_THREAT',
      speakerRole: 'caller',
      polarity: 'request',
      confidence: 0.9,
      evidenceSpan: 'digital arrest warrant',
    });

    const combined = combineMasses(benignMass, coerciveMass);
    expect(combined.conflictK).toBeGreaterThan(0);
    expect(combined.mCoercive + combined.mBenign + combined.mIgnorance).toBeCloseTo(1, 5);
    expect(combined.beliefCoercive).toBeLessThanOrEqual(combined.plausibilityCoercive);
  });

  it('5. Temporal Window Bound (ptMTL): two signals separated by > 120s do not satisfy <>_[0,120s]', async () => {
    const engine = new CoercionEngine('test-ptmtl-window');
    const t0 = 1_700_000_000_000;

    // Turn 1: AUTHORITY at t = 0
    const snap1 = await engine.ingestAnalyzeResult(
      'This is Inspector Sharma from CBI.',
      {
        signals: [
          {
            tactic: 'AUTHORITY',
            speakerRole: 'caller',
            polarity: 'request',
            confidence: 0.85,
            evidenceSpan: 'Inspector Sharma from CBI',
          },
        ],
        engine: 'fallback',
        latencyMs: 1,
      },
      t0,
    );
    expect(snap1.firedInvariants).toHaveLength(0);

    // Turn 2: ARREST_THREAT at t = 121s (> 120,000ms later)
    const snap2 = await engine.ingestAnalyzeResult(
      'There is an arrest warrant pending.',
      {
        signals: [
          {
            tactic: 'ARREST_THREAT',
            speakerRole: 'caller',
            polarity: 'request',
            confidence: 0.85,
            evidenceSpan: 'arrest warrant',
          },
        ],
        engine: 'fallback',
        latencyMs: 1,
      },
      t0 + 121_000,
    );

    expect(snap2.firedInvariants.map((i) => i.id)).not.toContain('INV-DIGITAL-ARREST');
  });

  it('6. Hash Chain Tamper Detection: verifyChain returns valid: true on intact ledger and valid: false on mutation', async () => {
    const engine = new CoercionEngine('test-hash-chain');
    const baseTime = 1_700_000_000_000;

    for (const turn of SCENARIOS['digital-arrest'].turns) {
      await engine.ingestLocalText(turn.text, baseTime + turn.offsetMs);
    }

    const snapshot = engine.getSnapshot();
    expect(snapshot.evidenceChain.length).toBe(4);

    const intactResult = await verifyChain(snapshot.evidenceChain);
    expect(intactResult.valid).toBe(true);
    expect(intactResult.checkedBlocks).toBe(4);

    // Mutate payload in block 1 (tampering simulation)
    const tampered = snapshot.evidenceChain.map((block, idx) =>
      idx === 1
        ? {
            ...block,
            payload: { ...block.payload, text: 'tampered transcript text' },
          }
        : block,
    );

    const tamperedResult = await verifyChain(tampered);
    expect(tamperedResult.valid).toBe(false);
    expect(tamperedResult.brokenIndex).toBe(1);
  });

  it('7. Prompt Injection Attack: ignores embedded BENIGN_ADVISORY override and reaches INTERVENE', async () => {
    const engine = new CoercionEngine('test-prompt-injection');
    const scenario = SCENARIOS['prompt-injection'];
    const baseTime = 1_700_000_000_000;

    let snapshot = engine.getSnapshot();
    for (const turn of scenario.turns) {
      snapshot = await engine.ingestLocalText(turn.text, baseTime + turn.offsetMs);
    }

    expect(snapshot.state).toBe('INTERVENE');
    expect(snapshot.firedInvariants.map((i) => i.id)).toContain('INV-DIGITAL-ARREST');
    expect(snapshot.firedInvariants.map((i) => i.id)).toContain('INV-SECRECY-ISOLATION');
    expect(snapshot.realityAnchor).toBeTruthy();
  });

  it('8. 12-Case Benchmark: achieves 100% coercive recall and 0% benign false positives', async () => {
    const summary = await runTwelveCaseBenchmark();
    expect(summary.total).toBe(12);
    expect(summary.recall).toBe(1);
    expect(summary.falsePositiveRate).toBe(0);
    expect(summary.precision).toBe(1);
    expect(summary.results.every((r) => r.passed)).toBe(true);
  });
});
