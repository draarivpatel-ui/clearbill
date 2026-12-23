# ClearBill v2 patch notes  -  Checkpoint x Lineage "Unfinished Business"

**Starting point:** `2642c04fc84a3bf2d5a802b92538bc957f1e4ce7` (Dec 4, 2026, "feat: add verified social preview card")  -  the last commit before the event kickoff.
**Feature commit:** `71066cfbe58e01423a28c2dbf403156389de3d12` (Dec 21, 2026).
**This document:** the documentation commit stacked on top (see `git log`).
No history prior to Dec 21 was rewritten or amended; the new commits stack directly on `2642c04`.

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
- **After:** a **Letter** view (`src/letter-builder.js`) that generates a plain-language itemized-bill and billing-review request letter deterministically from the flagged line items of the selected bill  -  every flagged line quoted with code, description, biller and amount  -  with **Copy letter** and **Download letter (.txt)** buttons and a persistent "Educational template, not legal or medical advice" label. The letter rebuilds whenever the scenario or a fictional line edit changes.

### 3. Guided first-run onboarding companion + shareable audit summary card (new)

- **Before:** no guided walkthrough; exports were CSV and audit-bundle JSON only.
- **After:** **Take the 60-second tour** button starts a four-step guided walkthrough (scenario rail → audit findings → letter builder → exports) with spotlight highlighting, Back/Next/Skip, keyboard Escape, and focus restore. New **Summary card (.md)** and **Summary card (.json)** downloads (`src/summary-card.js`) produce a deterministic, shareable audit summary card: scenario, locality, review flags, every finding, bill totals and balance-check results, with the educational disclaimer.

### 4. Verification and packaging

- **Before:** 1,314 Node tests; browser harness for the v1 features.
- **After:** **1,364 Node tests, 100% passing** (50 new: scenario, letter builder, summary card and tour coverage). New `scripts/v2-smoke.mjs` headless Chromium suite: 14 checks at 1280x800 and 390x844 covering the four-scenario switcher, letter builder preview/download/copy, guided tour steps and focus restore, Markdown/JSON summary-card downloads verified against the live audit, the bilingual worksheet for the new scenario, and **0 console errors, 0 page errors, 0 external requests, 0 horizontal overflow** at both sizes. All JS files pass `node --check`; no external runtime URLs; `.nojekyll` added for GitHub Pages; service worker cache bumped to `clearbill-2026q4-v13`.

## Files changed (starting point → feature commit)

25 files, +1,138 / -16 lines: new `src/letter-builder.js`, `src/summary-card.js`, `src/tour.js`, `scripts/v2-smoke.mjs`, `tests/v2-scenario.test.mjs`, `tests/letter-builder.test.mjs`, `tests/summary-card.test.mjs`, `tests/tour.test.mjs`, `.nojekyll`; updated `src/data.js`, `src/fixtures.js`, `src/engine.js`, `src/worksheet.js`, `src/ai-appeal-reasoning.js`, `src/sensitivity-lab.js`, `src/app.js`, `index.html`, `styles.css`, `sw.js`, `scripts/serve.mjs`, `README.md` and the affected test expectations.

## AI disclosure

AI coding assistants were used during the event window: Mistral Vibe (implementation and refactoring), Claude Opus (audit review and judge feedback), and Gemini (documentation drafting). The solo developer directed all changes and verified them through the automated test suite. All audit logic remains deterministic local rule and integer math over fictional data  -  no remote model is called at runtime.
