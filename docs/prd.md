# PRD — Main Hoon Na ("I'm Right Here · Live Coercion Shield")

## 1. Challenge Alignment & Scope Lock
- **Event:** PromptWars X Quad Bengaluru — *Fraud Shield: Fighting AI-Powered Scams* (Dec 5, 2026)
- **Target Scam Stage:** **Stage 02 — The Hook** (real-time trust fabrication, panic induction, authority impersonation, AI-cloned relative voices, artificial deadlines, and pressure to stay on the line and keep it secret).
- **Primary Mission:** **Pre-loss intervention** — detect coercion and break psychological isolation *before* any money, OTP, PIN, or personal data leaves the victim's hand.
- **Deep Fraud Vectors Covered:**
  1. Digital Arrest / Fake Police or CBI coercion
  2. Cloned Voice of a Relative (fabricated emergency + urgent transfer)
  3. Pressure, Secrecy & Urgency tactics
  4. **Negative Control (Must Stay Silent):** Genuine Bank / Official Fraud-Warning Calls (*"Never share your OTP..."*)
- **Explicit Out-of-Scope (Cut to Maximize Depth):**
  - All post-loss recovery flows (no `1930` / `cybercrime.gov.in` forms or complaint generators).
  - Stage 01 static scanners (no SMS, phishing URL, ad, email, or courier checkers).
  - Multi-page auth, user accounts, external databases, or AI voice cloning.
- **Language Mandate (Strict):**
  - **100% English** across all code, UI labels, transcripts, English voice captions, telemetry, and `README.md` for Hack2Skill's AI evaluator.
  - **Exception:** Only Aryan's pre-recorded `.mp3` reassurance voice clip uses natural Hinglish audio, always paired with a clear **English transcript caption** on Kajal's screen.

---

## 2. Personas & Naming Discipline
1. **Kajal (Mother — Protected User, Left Screen):**
   - Non-tech-savvy elderly parent under live phone panic and cognitive overload.
   - Needs zero technical jargon, low visual stimulation, immediate emotional grounding via a familiar human voice, one indisputable factual anchor, and one unambiguous action.
2. **Aryan (Son — Trusted Guardian, Right Screen):**
   - Tech-literate family member who configures the shield once for his mother.
   - **Hard Copy Rule:** Every label, status indicator, alert, and button on Aryan's phone **must refer to her strictly as `Mumma`** — never "Kajal" (e.g., *"Mumma is safe"*, *"Mumma needs your reassurance"*, *"Step in for Mumma"*).
   - Operates under **least-privilege oversight ("oversight without overreach")**: sees zero normal call content during benign calls; receives escalation context only when coercion crosses threshold.

---

## 3. Production Reality vs. Browser Stage (Honest Framing)
- **Real-World Production Architecture (Single Phone):** In a real panic, Mumma never touches a laptop or puts a call on speaker. `Main Hoon Na` is architected as a lightweight background OS/Dialer companion (or embedded bank/UPI app SDK) that Aryan sets up once on Mumma's handset. When coercion trips `INTERVENE`, it auto-overlays on her call screen and plays Aryan's real voice directly into her earpiece/speaker.
- **Hackathon Web Stage (Dual Side-by-Side Phones):** Standard web browsers sandbox native cellular and encrypted WhatsApp call audio. This web application runs the **complete, live detection engine, state machine, voice vault, and guardian takeover plane** across two synchronized phone frames (Kajal on Left, Aryan on Right) fed by **Chrome Web Speech API (Live Mic)**, **1-Click English Scenario Replays**, and **Paste/Text Input**.

---

## 4. Core User Flows & Functional Requirements

### FR-1: Unified Zero-Cost Input Ingestion
All three inputs feed the exact same `ingestTranscriptChunk(text, source)` pipeline:
1. **1-Click Scenario Replays (Stage & AI-Evaluator Proof):**
   - `Run Digital Arrest (Fake CBI)` — escalates `CALM → WATCH → ALERT → INTERVENE` and trips `INV-DIGITAL-ARREST` + `INV-SECRECY-ISOLATION`.
   - `Run Cloned-Voice Son Emergency` — escalates and trips `INV-CLONED-URGENCY`, activating the **Out-of-Band Family Safe-Word Protocol**.
   - `Run Genuine Bank Call (Safe Control)` — contains trigger words (*"OTP"*, *"transfer"*, *"police"*, *"account"*) strictly inside `warning` polarity; must remain `CALM` with zero alarm and keep Aryan's Witness Room silent.
2. **Chrome Web Speech API Live Mic (`en-IN`):** Converts live speech to text in-browser at zero API cost and batches finalized chunks into the engine.
3. **Paste / Type Input:** Allows judges or evaluators to test custom scam lines or prompt-injection attempts directly.

### FR-2: Real Human Voice Assurance (Zero AI Voice Cloning)
- **Why No AI Cloning:** Countering voice-cloning scams with a synthetic voice clone introduces contradiction and trust erosion.
- **Voice Resolution (Managed by App State, Never by Gemini):**
  1. Check `IndexedDB` for a user-recorded `MediaRecorder` clip (`guardianVoiceStatus = 'custom'`).
  2. Otherwise resolve bundled real recording `/aryan-reassure.mp3` (`guardianVoiceStatus = 'default'`).
  3. If audio is unavailable or blocked (`guardianVoiceStatus = 'missing'`), fail gracefully to calm visual reassurance + English caption without errors.
- **Autoplay Unlock:** Unlock the `<audio>` element / `AudioContext` inside the user's first click (`Start Scenario`, `Start Live Mic`, or `Enable Shield`) so `audio.play()` on `INTERVENE` never fails with `NotAllowedError`.
- **On-Screen English Caption:** Always render the English caption of Aryan's voice clip on Kajal's screen during playback.

### FR-3: Deterministic Reality Anchors (Zero-Hallucination Procedural Truths)
- Whenever a hard `ptMTL` invariant triggers, Kajal's screen displays a **hardcoded, verified 1-line factual anchor** (never LLM-generated), e.g.:
  - `INV-DIGITAL-ARREST` → *"Fact: Indian police and CBI never conduct arrests over phone or video calls, and never ask for verification transfers."*
  - `INV-SECRECY-ISOLATION` → *"Fact: Real officials and banks never forbid you from speaking to your family."*
  - `INV-CLONED-URGENCY` → *"Fact: Scammers can clone familiar voices. Always hang up and call back on your saved number."*
  - `INV-CREDENTIAL-EXTRACTION` → *"Fact: No bank or officer will ever ask for your OTP, PIN, or screen-sharing access."*

### FR-4: Out-of-Band Family Safe-Word Protocol (Defeats Cloned Voices)
- Aryan configures a private local **Family Safe-Word Challenge** (default pre-loaded, editable in Aryan's settings; stored strictly in `localStorage` and **never transmitted to Gemini**).
- Triggered automatically on `INV-CLONED-URGENCY` or manually by Aryan.
- Displays a large, calm verification card on Kajal's screen: *"Ask the caller right now: 'What is our family code word?' If they hesitate or make excuses, hang up immediately."*

### FR-5: Aryan's Active Pre-Loss Takeover Controls (Witness Room for `Mumma`)
When escalation wakes Aryan's screen, Aryan has **three real-time actions** that immediately update Kajal's phone:
1. **Step Into the Room:** Generates a WebCrypto SHA-256 signed ephemeral presence token and pushes a verified live reassurance banner from Aryan onto Kajal's screen.
2. **Send Safe-Word Challenge:** Pushes the local family verification prompt straight onto Kajal's screen.
3. **Trigger 2-Minute Calm Pause:** Activates a slow breathing circle + 2-minute grounding countdown + single thumb-sized **`Hang Up & Call Aryan`** action on Kajal's screen to shatter artificial scammer urgency.

### FR-6: Collapsible Judge Telemetry & Integrity Drawer
- Collapsed by default so Kajal's and Aryan's human experience leads.
- Expands on click to expose live formal engine metrics: Dempster–Shafer `[Bel(C), Pl(C)]` & conflict $K$, Page's CUSUM $S_t$ vs. $h$, fired `ptMTL` invariants, Cialdini Shannon Entropy $H(T)$, active extraction path (`LIVE GEMINI` vs. `LOCAL FALLBACK` + latency ms), and the Haber–Stornetta SHA-256 chain head with a working **Verify Chain Integrity** button.

---

## 5. Acceptance Criteria (Definition of Done by 1:30 PM)
- [ ] `npx tsc --noEmit && npx vitest run && npm run build` exits with code `0`.
- [ ] All 3 one-click scenarios work end-to-end on the live Vercel URL (`Digital Arrest` → `INTERVENE`, `Cloned Relative` → `INTERVENE` + Safe-Word, `Genuine Bank Call` → stays `CALM` and keeps Aryan quiet).
- [ ] Live Mic (`en-IN`) captures speech in Chrome and streams finalized chunks into `/api/analyze` with zero console errors.
- [ ] Disconnecting or forcing fallback seamlessly routes through `fallbackExtractor.ts` and updates the telemetry badge to `LOCAL FALLBACK`.
- [ ] Aryan's phone contains zero instances of the word "Kajal" (uses `Mumma` everywhere).
- [ ] Audio plays cleanly on `INTERVENE` after initial click unlock, with an English caption visible on Kajal's screen.
- [ ] Public GitHub repo, live Vercel URL, and LinkedIn post are live and verified before Submission #1.