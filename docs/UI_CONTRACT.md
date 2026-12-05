# UI_CONTRACT — Main Hoon Na Visual & Interaction Specification

## 1. Strict Anti-Slop Ban List (Hard Constraints for Coding Agent)
- **FORBIDDEN:** Purple/indigo/neon-blue gradients, cyberpunk dark-mode glows, glassmorphic blur cards over busy backgrounds, flashing `#FF0000` siren banners, multi-chart analytics grids on either phone, or generic SaaS sidebar templates.
- **FORBIDDEN COPY:** Never show technical terms (`CUSUM`, `Dempster-Shafer`, `ptMTL`, `SHA-256`, `polarity`, `confidence`) inside Kajal's phone. Never write `"Kajal"` anywhere inside Aryan's phone — strictly write **`Mumma`**.
- **LANGUAGE RULE:** Every single visible UI string, caption, tooltip, and button label must be in **100% clear English**.

---

## 2. Stage Layout Architecture (Desktop Viewport `1280px+`)
- **Canvas Backdrop:** `#F2EFE9` (Warm Stone Paper) with subtle hairline structure.
- **Top Control Strip (Compact, single row, `height <= 64px`):**
  - Left: Brand lockup — **`Main Hoon Na`** · *I'm Right Here · Live Coercion Shield* + Stage badge (`STAGE 02 · THE HOOK`).
  - Center: 3 clean pill buttons for **1-Click Scenarios**:
    1. `Fake CBI / Digital Arrest`
    2. `Cloned Relative Panic`
    3. `Genuine Bank Call (Safe)`
  - Right: `Live Mic (en-IN)` toggle button, `Paste Line` quick popover/input, `Reset`, and `Telemetry Drawer` toggle pill.
- **Main Split-Stage (Centered, `gap: 32px`, two realistic mobile frames `width: 390px`, `height: 740px`, `rounded-[36px]`):**
  - **Left Frame — Kajal's Phone (Protected User):** Warm editorial daylight theme.
  - **Right Frame — Aryan's Phone (Guardian Witness Room for `Mumma`):** Precision dark-slate modular theme.
  - Subtle caption beneath the frames stating honestly: *"Dual-phone evaluation stage · Production architecture runs as a single-phone background companion on Mumma's handset."*
- **Bottom Collapsible Drawer — Judge Telemetry & Verification Rail:**
  - **Collapsed by default** to a sleek 40px stone strip showing live state (`CALM`), `engine: GEMINI | FALLBACK`, and `Expand Formal Telemetry ▲`.

---

## 3. Left Phone — Kajal's Screen (Warm Linen & Botanical Sage)
*Visual Anchor: Editorial wellness minimalism (`Newsreader` / `Fraunces` serif headlines + `Plus Jakarta Sans` body), tactile hairline borders, generous whitespace.*

### Exact Color Tokens
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--kajal-bg-calm` | `#FAF8F4` | Default warm ivory screen background |
| `--kajal-bg-watch` | `#FEF8EE` | Soft amber-tinted linen during `WATCH` / `ALERT` |
| `--kajal-bg-intervene` | `#F6F2EA` | Grounded warm stone during `INTERVENE` (calming, never panic-red) |
| `--kajal-ink` | `#1C1B18` | Primary charcoal ink text |
| `--kajal-muted` | `#5C5952` | Secondary supporting copy |
| `--kajal-sage` | `#244F40` | Deep botanical forest sage (primary CTA & breathing ring) |
| `--kajal-terracotta` | `#B24C2B` | Soft warm terracotta (subtle caution indicator only — no bright red) |
| `--kajal-border` | `#E6E0D4` | Hairline `1px` card borders |

### State-by-State Visual Behavior (Kajal)
1. **`CALM`:**
   - Top status pill: soft sage dot + `"Protected · Listening quietly"`.
   - Center: Calm serif greeting (*"You are safe, Kajal."*), subtle animated breathing halo, and live incoming call banner (only when a call/scenario is running) with minimal 2-line live caption.
   - Footer: Quiet voice-ready indicator (`Aryan's voice note ready`) + optional `Record Custom Voice` drawer trigger for judges.
2. **`WATCH` / `ALERT`:**
   - Smooth 400ms transition to `--kajal-bg-watch`.
   - Gentle, non-alarmist serif prompt: *"Take a breath. Do not rush."*
   - Displays a soft 1-line grounding note without interrupting aggressively.
3. **`INTERVENE` (The Hero Moment — Zero Clutter):**
   - Smooth transition to grounded linen + **slow 4-second CSS breathing circle** (`Take a slow breath · You are safe`).
   - **Aryan's Voice Card (Auto-plays on transition):** Shows waveform/playing state, `"Aryan's Real Voice"`, replay button, and clear **English caption**: *"Mom, it's Aryan. Don't be scared, I'm completely safe. No police or bank ever arrests on a call or asks for money. Hang up right now and call me."*
   - **Verified Reality Anchor Card:** Clean sage-bordered box showing the hardcoded `ptMTL` factual anchor (e.g., *"Fact: Indian police and CBI never conduct arrests over phone or video calls."*).
   - **Conditional Overlays (when triggered):**
     - *Aryan Stepped In:* Warm verified banner (`"Aryan is right here with you · Verified live"`) with Aryan's reassurance message.
     - *Family Safe-Word Card:* Large high-contrast card: *"Ask the caller: 'What is our family code word?'"*
     - *2-Minute Calm Pause:* Concentric breathing timer (`02:00`) slowing down panic.
   - **Single Primary Action Button (`height: 58px`, full width, `#244F40` sage):** **`Hang Up & Call Aryan`**.

---

## 4. Right Phone — Aryan's Witness Room (`Mumma` — Modular Dark Slate)
*Visual Anchor: Nothing OS / Braun modular dark precision (`Plus Jakarta Sans` + `JetBrains Mono` micro-labels), crisp high-contrast cards, zero neon glows.*

### Exact Color Tokens
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--aryan-bg` | `#16181A` | Matte dark slate phone canvas |
| `--aryan-card` | `#202326` | Modular widget card background |
| `--aryan-card-light` | `#F4F3EF` | High-contrast white/stone focal card (for active primary status) |
| `--aryan-border` | `#2E3338` | `1px` crisp technical hairline border |
| `--aryan-text` | `#F3F4F6` | Primary light text |
| `--aryan-muted` | `#9CA3AF` | Secondary mono/status labels |
| `--aryan-amber` | `#D97706` | Caution signal tag |
| `--aryan-coral` | `#E05A47` | Active escalation dot (small dot/badge only, never glowing flood) |
| `--aryan-sage` | `#4E9F80` | Safe / verified presence indicator |

### State-by-State Visual Behavior (Aryan — Strictly `Mumma` Everywhere)
1. **`CALM` (Privacy-First Quiet Mode):**
   - Header: `WITNESS ROOM` · mono clock + dot-matrix status pill `MUMMA: SAFE`.
   - High-contrast focal card: **"Mumma is safe."** Subtext: *"Oversight without overreach — zero routine call audio or transcripts are shared with you."*
   - Compact Setup Module: Shows **Voice Assurance Status** (`Default Real Voice` / `Custom Recorded`) + quick `Record Voice for Mumma` button (`MediaRecorder`) + editable local **Family Safe-Word Question** (labeled `"Stored locally · Never sent to AI"`).
2. **`WATCH` / `ALERT`:**
   - Focal card shifts to subtle amber hairline: **"Possible pressure detected on Mumma's call."**
   - Displays compact modular signal pills (e.g., `AUTHORITY CLAIM`, `URGENCY`) without exposing full private dialogue.
3. **`INTERVENE` (Active Guardian Takeover):**
   - High-contrast top alert module: **"Mumma needs your reassurance now."** + active scam pattern label (e.g., `Digital Arrest Pattern` or `Cloned Relative Pattern`) + **Time-to-Intervene (`TTI`)** readout.
   - **Three Crisp Action Buttons (Modular Control Stack):**
     1. **`Step Into the Room`** (Primary light high-contrast button — pushes SHA-256 signed live reassurance banner onto Kajal's phone and flips to `"In the room with Mumma ✓"`).
     2. **`Send Safe-Word Challenge`** (Pushes the local family code-word prompt onto Kajal's phone).
     3. **`Trigger 2-Min Calm Pause`** (Activates the breathing cooldown timer on Kajal's phone).
   - Live status readout confirming: `"Aryan's voice note played on Mumma's phone"`.

---

## 5. Bottom Collapsible Judge Telemetry Drawer (Dieter Rams Light Precision)
- Surface: `#EBE7DF`, `1px solid #D8D2C5`, `JetBrains Mono` `12px` metrics laid out in a clean 5-column instrument grid:
  1. **Dempster–Shafer:** `Bel(C)`, `Pl(C)`, `Ignorance m(Θ)`, `Conflict K`
  2. **Page's CUSUM:** `S_t` bar vs. `h = 1.75` threshold + current FSM state
  3. **ptMTL Shield:** List of active/fired `INV-*` rules (120s sliding window)
  4. **Entropy & Oracle:** `H(T)` bits + `LIVE GEMINI · 380ms` or `LOCAL FALLBACK` badge
  5. **Haber–Stornetta Chain:** Latest 12-char SHA-256 hash head + block count + **`Verify Chain`** button returning green `INTACT (N blocks)`.

---

## 6. Typography Import (`index.html`)
Load Google Fonts: `Newsreader` (500, 600, italic), `Plus Jakarta Sans` (400, 500, 600, 700), and `JetBrains Mono` (400, 500, 600).