---
name: khmer-ocr-scan
description: >-
  Battle-tested blueprint for building Khmer handwriting, receipt, handwritten note,
  name-and-money list, and Khmer voice scanning in web apps (PC + Mobile + Vercel).
  Synthesizes proven patterns from the user's `ann klee` and `phanit` projects:
  isolated OCR rooms, 4-thumb/2-pass auto-orientation, Gemini 3 Flash MEDIUM thinking,
  hedged parallel racing, Vercel `/api/gemini` proxy, exact digit/currency preservation,
  learned handwriting disambiguation, and guide-frame camera capture. Use whenever the
  user asks to add, debug, or upgrade receipt scanning, handwritten note OCR, name+money
  list OCR, leave-slip OCR, or Khmer voice-to-table capture in any project.
---

# Khmer OCR & Voice Capture Playbook (`khmer-ocr-scan`)

Battle-tested engineering blueprint distilled from real-world Cambodian production apps (**`ann klee`** monastic school leave/finance scanner and **`phanit`** Wat Khemavan pagoda accounting & ceremony scanner).

> **Key Mental Model**: This skill guides how to architect and code OCR/scan features cleanly across projects. Production apps run their own client + serverless proxy code (e.g., `/api/gemini` on Vercel with `GEMINI_API_KEY`) and do not depend on this skill at runtime.

---

## 1. Core Architecture: "One Door → Isolated Rooms"

Never mix prompts, crops, or post-processing rules across different document types. Always separate:

1. **Transport & Image Layer** (document-agnostic — e.g., `ocrCore.js` / `api/gemini.js`):
   - Image compression, canvas rotation (`90°/180°/270°`), contrast-enhanced zone crops.
   - Gemini model chain, `thinkingConfig`, hedged parallel racing, rate-limit cooldowns, and honest Khmer error classification.
   - Zero domain vocabulary or receipt/name prompt rules live here.
2. **Domain Engine(s)** (strictly isolated per document type):
   - **Mode A — Receipts & Plain Handwritten Notes** (`financeOcrEngine` / `parseReceiptImageWithGemini`): income/expense bills, shop invoices, AND plain pen-ink notes on scrap/recycled paper.
   - **Mode B — Name + Money / Roster / Leave Slips** (`leaveOcrEngine` / donor list): handwritten Khmer person names matched against an optional master roster with medium-confidence review hints.
   - **Mode C — Khmer Voice-to-Table** (`parseKhmerAudioWithGemini`): spoken Khmer amounts (`៣លាន៣សែន២ពាន់ -> 3302000`) converted directly into structured rows.
3. **Project Profile (Only 5–10 lines customized per project — injected as `{{PROJECT_CONTEXT}}`)**:
   - Organization/shop/ceremony context, known recurring names/roster (only attached when actually seen/heard), default currency (`KHR` vs `USD`), and domain-specific shortcuts (e.g., utility bill `alreadyPaid: true`). Never bake one organization's vocabulary into generic Mode A or Mode B prompts.

---

## 2. The 10 Golden Rules (Hard-Won Lessons from `ann klee` + `phanit`)

1. **Never Inject Unconditional Domain Bias (Anti-Hallucination Guard)**:
   - *Real bug caught in `phanit`*: Hardcoding print-shop examples (`កូពី, ព្រីន, អ៊ុតកាត`) globally caused Gemini to hallucinate print-shop items when scanning a plain blue-pen note written on recycled paper.
   - *Rule*: Explicitly split **Shop Receipt** (use printed shop header *only* if a real shop header exists) vs **Plain Handwritten Note** (read *only* actual pen ink; completely ignore faint printed bleed-through from the back of recycled paper).
2. **Exact Digit Preservation (Zero Rounding / Zero Dropped Digits)**:
   - Real Cambodian utility bills & notes have non-round numbers (`31,010 ៛`, `41,012 ៛`). Instruct Gemini to preserve every single digit verbatim (never round `31010 -> 3000`, never drop `41012 -> 4101`).
   - Handle crossed-out currency symbols (e.g., `$` crossed out and replaced with `៛` -> `riel`).
   - In KHR parsing, treat dots followed by 3 digits (`21.200៛`) as thousands separators (`21200`), and convert Khmer digits (`០-៩`) to Arabic (`0-9`).
3. **Never Double-Count Dual-Currency Totals**:
   - When a receipt prints an exchange equivalent (`35$ = 140,000៛`) and the Total box is in one currency (`140,000៛`), record **ONLY the single Total-box currency** (`riel: 140000, usd: 0`). Never populate both `riel` and `usd` for the same amount.
4. **1 Physical Row = 1 Item (No Merging, Clean Bullets)**:
   - Every itemized line on a receipt or `-` bulleted line on a handwritten note becomes its own object in `items`. Strip leading bullet/dash markers (`- `, `• `, `– `, `— `) in post-processing.
5. **Auto-Orient Sideways/Upside-Down Photos Before Final Read**:
   - Mobile users frequently shoot receipts/notes sideways (`90°`/`270°`).
   - *Best for mixed/multi-doc apps (`ann klee`)*: 4-thumbnail upright picker (`A=0°, B=90°, C=180°, D=270°` at `256px`, `thinkingLevel: MINIMAL`, ~0.8s) to detect upright angle + document type first.
   - *Best for single-purpose receipt/note apps (`phanit`)*: `rotateClockwiseDegrees` returned on Pass 1 (`thinkingLevel: MEDIUM`); if `90/180/270`, rotate upright on canvas and run Pass 2 (explicitly setting `rotateClockwiseDegrees = 0` so it never re-rotates).
6. **Send Both Full Image + Contrast-Enhanced Zoom Crop**:
   - Always attach a secondary zoomed crop (`contrast(1.12–1.14)`) focused on the key zone:
     - Receipts & handwritten notes: `x: 4%..96%, y: 12%..92%` (wide enough not to clip top handwritten lines).
     - Structured forms / leave slips (`ann klee`): dedicated Name-Line crop (`y: 25%..44%`, 1.4x upscale) + Reason/Date crop + bottom-right Signature cross-check crop.
7. **Resilient Thinking Config, Multi-Model Pool & Self-Healing Transport Guards**:
   - `LOW` thinking misses sideways orientation and drops digits on messy Khmer cursive receipts/notes, while dense 10–25 row lists stall in `MEDIUM`. Match thinking depth to document type (`MEDIUM` for 1–8 line handwritten notes/receipts, `LOW` + 2-half crops for dense 10–25 row sheets, `MINIMAL` for 4-thumb routing).
   - Route across a resilient multi-model Flash pool (e.g., `gemini-3-flash-preview`, `gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3.6-flash`, `gemini-3.7-flash`) with hedged parallel racing, **HTTP 400 `stripThinking` auto-retry** (if a model rejects `thinkingConfig`, immediately retry once without it), **Weak-Network adaptive timeouts** (`+5s` timeout & `+3s` hedge delay on slow mobile connections), and **Cross-Model Flakiness Guard** (quarantine a flaky model rather than blaming healthy keys when backup models rescue `>= 3` keys).
   - Always filter out `{ thought: true }` parts before parsing JSON, and unwrap accidental `[ {...} ]` top-level arrays.
8. **Dual-Mode Client + Vercel Serverless Proxy (`/api/gemini`) & Zero Hardcoded Secrets**:
   - Local dev can use `VITE_GEMINI_API_KEY` or a user-saved key; production Vercel deployments MUST call `/api/gemini` reading server-side `process.env.GEMINI_API_KEY` (or `GEMINI_API_KEYS`) so PC and all mobile devices get identical results with zero leaked keys.
   - **Zero Hardcoded Secrets**: NEVER hardcode API keys, Supabase service keys, or Telegram alert bot tokens inside `api/*.js` fallbacks — read every secret strictly from `process.env.*`.
   - Keep `thinkingConfig`, model pool order, and timeouts 100% synced between client service and `api/gemini.js`.
9. **100% Honest Khmer Error Classification (Never Blame Wi-Fi Falsely)**:
   - Strictly distinguish: `navigator.onLine === false` (Offline) vs `Failed to fetch` (Network Drop) vs `503/500` (Google AI Overloaded) vs `429` (Rate Limit — 60s RPM vs 30m Daily cooldown) vs `Timeout` (AI Slow — explicitly tell user *"មិនមែនដាច់អ៊ីនធឺណិតទេ"*).
10. **Human-in-the-Loop Review UX & Self-Learning Disambiguation**:
    - Never auto-commit raw OCR straight into the final ledger. Always show a fast, editable Review Card (PC 2-panel / Mobile tabbed) with: circular % progress ring, Cancel button (`AbortController`), thumbnail tap-to-zoom + manual `↻ 90°` rotate, inline amount/currency (`៛/$`) edit, and `income/expense` toggle.
    - For master-roster name matching (`ann klee`), flag medium-confidence matches with an amber review hint showing the literal OCR read (`AI អានបាន៖ «...»`) + 1-tap roster suggestions.
    - Store verified user corrections dynamically to build a *Learned Disambiguation Memory* (with a strict visual verification guard so past items never override clearly different new handwriting).

---

## 3. Step-by-Step Implementation Procedure

When asked to add or upgrade Khmer OCR/scanning in a new or existing project:

1. **Pick the Mode(s)** with the user:
   - Receipt / Handwritten Note (`income` / `expense`)
   - Name + Money / Roster List (donors, students, customers)
   - Khmer Audio-to-Table
2. **Read Reference Files as Needed**:
   - Load [prompts-and-parsing.md](./references/prompts-and-parsing.md) before writing prompts, JSON normalizers, currency/digit parsers, or learned-correction memory.
   - Load [transport-and-ui.md](./references/transport-and-ui.md) before implementing `/api/gemini`, hedged racing, 4-thumb auto-orient, `ReceiptCameraModal` (`object-fit: cover` crop + torch), or the 2-panel review UI.
3. **Implement Isolated Files**:
   - `api/gemini.js` (Vercel serverless proxy reading strictly `process.env.*` with synced `thinkingConfig` + resilient multi-model fallback chain)
   - `src/utils/ocrCore.js` or `src/utils/geminiCaptureService.js` (transport, image prep, rotation, 400 `stripThinking` retry, weak-network adaptation, honest errors)
   - Dedicated domain engine(s) with **Project Profile (`{{PROJECT_CONTEXT}}`)** injected cleanly at the bottom of the prompt
   - Guide-frame camera modal + 2-panel review modal (both Mobile and PC)
4. **Verify Against Standard Cambodian OCR Benchmark Checklist Before Declaring Done**:
   - **Rotated handwritten note (`90°` / `270°`)**: confirm upright auto-orientation, clean bullet stripping (`- ` / `• `), and zero hallucinated print-shop terms.
   - **Scrap/recycled paper with faint bleed-through**: confirm only real pen ink is read and back-side print is ignored.
   - **Non-round & edge-case numbers**: verify exact multi-digit KHR (`31,010៛`, `41,012៛`), dot thousands (`21.200៛ -> 21200`), Khmer digits (`១២,៥០០៛`), crossed-out `$` replaced with `៛`, and dual-currency totals (`35$ = 140,000៛`) are NOT double-counted.
   - **Dense multi-row name+money sheet (if Mode B used)**: verify 15–25 rows finish promptly with 2-half crops, ditto marks (`—〃—`) inherit upper-row amounts, and subtotal/Total rows are skipped.
   - **Error honesty & secret safety**: confirm offline/timeout/503/429 return accurate Khmer messages and zero secrets are hardcoded in `api/*.js`.
   - **Production build**: run `npm run build` / `npm.cmd run build` (must exit with code `0`) and remind the user to configure `GEMINI_API_KEY` (and any alert tokens) in Vercel Project Settings before deploying.
