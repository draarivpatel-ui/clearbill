# Devpost submission pack  -  ClearBill v2 (Checkpoint x Lineage: Unfinished Business)

Event: https://checkpoint-x-lineage.devpost.com/  -  submissions close Sun Dec 27, 6:00 AM CST.
Project: ClearBill  -  a fictional medical-bill literacy workbench (bilingual EN/ES, offline-first, no PHI ever).

## Starting point and lineage

- **Starting-point commit (last before kickoff):** `2642c04fc84a3bf2d5a802b92538bc957f1e4ce7` - Dec 4, 2026, "feat: add verified social preview card".
- **Event-week commit lineage:** `2642c04` -> `71066cf` (v2 features) -> `16a49cf` (initial v2 docs) -> `6bce404` (judge audit fixes) -> final polish commit on top of `6bce404` (Dec 25, see `git log`). No commits between Dec 14 and kickoff; no history rewritten.
- Repo: github.com/draarivpatel-ui/clearbill (branch `main`). Live demo: https://aariv.xyz/clearbill/

## Written description

**(a) What the project is and who it is for.** ClearBill teaches patients and students to read an itemized medical bill: it audits fully fictional bills against a fixed Medicare reference snapshot (RVU26D relative values, selected NCCI edits, 2026 poverty guidelines), flags lines worth questioning, and produces plain-language worksheets, letters and summary cards a person can take to a billing office. Every scenario is invented; the tool never asks for real health information.

**(b) Where it was at kickoff and why it stopped.** At the starting commit ClearBill had three fictional scenarios, the audit engine, reference view, bilingual worksheet, exports, sealed share links, offline support, a sensitivity lab and an AI reasoning lab with a basic letter draft  -  but a first-time visitor had no guided path, only one "hard" bill style, and no dedicated editable Letter tab or shareable summary card.

**(c) What shipped this week.** (1) A fourth, harder scenario - an out-of-network ER & imaging bill with a duplicate facility fee, an unbundled CPT pair and a new surprise out-of-network billing flag with a No Surprises Act reference (plus practitioner MUE coverage for out-of-network lines and self-pay suppression). (2) An editable dispute letter builder reachable from the nav bar or directly from Audit via **Build dispute letter**, turning flagged lines into a sendable, copyable, downloadable and non-clipping printable itemized-bill and billing-review request letter with edit preservation across tab switches and one-click reset. (3) A one-click four-step guided tour (with spotlight stacking-context fix and case/view switching), balanced 2x2 tablet/mobile scenario grid, and deterministic Markdown/JSON audit summary cards. (4) 66 new Node tests since `2642c04` (1,380 total, all passing), four passing headless Chrome suites (74 checks across desktop and mobile sizes, zero console/page errors, zero external requests, zero horizontal overflow), refreshed v2 screenshots and social preview card, and service worker cache `clearbill-2026q4-v15`.

**(d) With another week:** real-bill OCR import with strict local-only PHI handling, more NCCI edit families, and a Spanish-first onboarding path.

## Patch notes

See `PATCH_NOTES.md` in the repo root (before/after diff from `2642c04`, file list, verification evidence).

## AI disclosure

AI coding assistants were used during the event window: Mistral Vibe (implementation and refactoring), Claude Opus (audit review and judge feedback), and Gemini (documentation drafting and final polish). The solo developer directed all changes and verified them through the automated test suite (1,380 Node tests, all passing) and four headless browser suites (74 checks, all passing). All audit logic remains deterministic local rule and integer math over fictional data - no remote model is called at runtime.

## Team

Solo: Aariv Patel (github.com/draarivpatel-ui).

## Verification evidence (run locally, Dec 25 2026)

- `npm test`: **1,380 tests, 1,380 pass, 0 fail** (node --test, +66 tests since `2642c04`).
- `node --check` on every JS file in `src/`, `sw.js` and `scripts/`: clean.
- External runtime URL scan of runtime sources: none (only user-clickable CMS reference links and W3C XML namespace constants).
- `.nojekyll` present; service worker cache `clearbill-2026q4-v15`; refreshed v2 `docs/desktop.png`, `docs/mobile.png`, `docs/dispute.png`, `docs/reasoning.png`, and `1200x630` `docs/og-preview.png`.
- `npm run test:browser`: **26/26 checks pass at 1280x800 and 390x844** (0 console errors / 0 page errors / 0 external requests / 0 horizontal overflow).
- `node scripts/v2-smoke.mjs`: **14/14 checks pass at 1280x800 and 390x844** - four-scenario switcher with live flag counts (4/1/0/3), editable letter builder preview + live edit + tab-switch preservation + reset + download + copy status, letter rebuild on scenario change, guided tour (4 steps, spotlight, finish and Escape focus restore), Markdown and JSON summary-card downloads verified against the live audit, bilingual worksheet for the new scenario, and 0 console errors / 0 page errors / 0 external requests / 0 horizontal overflow at both viewports.
- `node scripts/lab-check.mjs`: **18/18 checks pass at 1440x900 and 390x844**.
- `node scripts/ai-lab-audit.mjs`: **16/16 checks pass at 1440x900 and 390x844**.
