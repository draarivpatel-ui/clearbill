# ClearBill v2 patch notes  -  Checkpoint x Lineage "Unfinished Business"

**Starting point:** `2642c04fc84a3bf2d5a802b92538bc957f1e4ce7` (Dec 4, 2026, "feat: add verified social preview card") - the last commit before the event kickoff.
**Commit lineage:** `2642c04` -> `71066cf` (Dec 21, v2 features) -> `16a49cf` (Dec 21, initial v2 docs) -> `6bce404` (Dec 22, judge audit fixes) -> final polish commit on top of `6bce404` (Dec 25, see `git log`).
No history prior to Dec 21 was rewritten or amended; every new commit stacks cleanly on `2642c04`.

## What ClearBill was at the starting point

A fictional medical-bill audit workbench with three invented bill scenarios (ER visit, outpatient imaging self-pay estimate dispute, clean follow-up control), a deterministic audit engine (duplicate, unbundling, unit-limit, reconciliation and estimate screens against a fixed Medicare RVU26D snapshot), a bilingual EN/ES printable worksheet, CSV/JSON exports with SHA-256 digests, sealed share links, an offline service worker, a sensitivity lab and an AI reasoning lab. 1,314 Node tests passed.

## What changed in v2 (before → after)

### 1. Second realistic itemized bill scenario → fourth scenario with a scenario switcher

- **Before:** 3 fictional scenarios.
- **After:** 4 fictional scenarios. New **Out-of-network ER & imaging** bill (`demo-surprise`, clearly fictional like all others) surfacing three audit flags  -  one new rule and two existing rules applied to the new scenario:
  - a **duplicate facility fee**  -  two identical level-5 emergency facility charges (99285, $2,400.00 each, same day, same biller), caught by the existing exact-duplicate screen;
  - an **unbundled CPT code pair**  -  metabolic panel 80053 billed together with its component 82947 (NCCI PTP pair, no distinct-service modifier), caught by the existing PTP screen;
  - an **out-of-network surprise billing flag**  -  one new deterministic `out-of-network` finding for lines billed by the out-of-network provider entity, citing a CMS No Surprises Act source, plus a matching EN/ES worksheet question and AI-lab confidence/rule/rationale entries.
- The existing case rail switches between all four scenarios; flag counts are 4 / 1 / 0 / 3.

### 2. Dispute & itemized-bill request letter builder (new)

- **Before:** no dedicated letter view (only a draft inside the AI reasoning lab).
- **After:** a **Letter** view (`src/letter-builder.js`) plus a direct **Build dispute letter** button beside **Open dispute worksheet** in the Audit panel. The Letter tab generates a sendable plain-language itemized-bill and billing-review request letter deterministically from the flagged line items of the selected bill - every flagged line quoted with code, description, biller and amount - inside an editable textarea with **Copy letter**, **Download letter (.txt)**, **Print letter** (using a dedicated print mirror so multi-paragraph letters never clip) and **Reset to generated** controls, plus a persistent "Educational template, not legal or medical advice" caveat outside the copyable letter body. Manual edits persist across tab switches and rebuild whenever the scenario, locality or a fictional line edit changes (or on Reset).

### 3. Guided first-run onboarding companion + shareable audit summary card (new)

- **Before:** no guided walkthrough; exports were CSV and audit-bundle JSON only.
- **After:** **Take the 60-second tour** primary hero CTA starts a four-step guided walkthrough (scenario rail -> audit findings -> letter builder -> exports) that switches to the out-of-network scenario on step 1, opens the Letter tab on step 3, lifts each spotlighted region above the backdrop while keeping the tour card above the spotlight, and supports Back/Next/Skip, keyboard Escape, and focus restore. All v2 toolbar, tour and hero controls use ClearBill's button styling, and tablet/mobile viewports render the four scenarios in a balanced 2x2 grid. New **Summary card (.md)** and **Summary card (.json)** downloads (`src/summary-card.js`) produce a deterministic, shareable audit summary card: scenario, locality, review flags, every finding, bill totals and balance-check results, with the educational disclaimer.

### 4. Domain edge-case hardening, verification and packaging

- **Before:** 1,314 Node tests; v1 browser harness and v1 screenshots.
- **After:** **1,380 Node tests, 100% passing** (66 new tests since `2642c04`: scenario, letter builder, summary card, tour, out-of-network MUE practitioner coverage, and self-pay out-of-network suppression). All four headless Chromium suites pass on Dec 25, 2026 with **74 total checks** (`test:browser`: 26, `v2-smoke.mjs`: 14 including live edit, tab-switch preservation and reset, `lab-check.mjs`: 18, `ai-lab-audit.mjs`: 16) and **0 console errors, 0 page errors, 0 external requests, 0 horizontal overflow** at desktop and mobile viewports. Refreshed v2 screenshots (`docs/desktop.png`, `docs/mobile.png`, `docs/dispute.png`, `docs/reasoning.png`, and `1200x630` `docs/og-preview.png`). All JS files pass `node --check`; no external runtime URLs; `.nojekyll` added for GitHub Pages; service worker cache bumped to `clearbill-2026q4-v15`.

## Files changed (starting point -> v2)

New modules, tests and scripts: `src/letter-builder.js`, `src/summary-card.js`, `src/tour.js`, `scripts/v2-smoke.mjs`, `tests/v2-scenario.test.mjs`, `tests/letter-builder.test.mjs`, `tests/summary-card.test.mjs`, `tests/tour.test.mjs`, `.nojekyll`, `PATCH_NOTES.md`, `DEVPOST_SUBMISSION_PACK.md`. Updated workbench, engine, styles, service worker, screenshots and docs: `src/data.js`, `src/fixtures.js`, `src/engine.js`, `src/worksheet.js`, `src/ai-appeal-reasoning.js`, `src/sensitivity-lab.js`, `src/app.js`, `index.html`, `styles.css`, `sw.js`, `scripts/serve.mjs`, `docs/desktop.png`, `docs/mobile.png`, `docs/dispute.png`, `docs/og-preview.png`, `docs/reasoning.png`, `README.md`, `DEVPOST_SUBMISSION.md` and affected test files.

## AI disclosure

AI coding assistants were used during the event window: Mistral Vibe (implementation and refactoring), Claude Opus (audit review and judge feedback), and Gemini (documentation drafting and final polish). The solo developer directed all changes and verified them through the automated test suite (1,380 Node tests and 74 headless browser checks, all passing on Dec 25, 2026). All audit logic remains deterministic local rule and integer math over fictional data - no remote model is called at runtime.
