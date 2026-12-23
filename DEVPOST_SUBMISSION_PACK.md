# Devpost submission pack  -  ClearBill v2 (Checkpoint x Lineage: Unfinished Business)

Event: https://checkpoint-x-lineage.devpost.com/  -  submissions close Sun Dec 27, 6:00 AM CST.
Project: ClearBill  -  a fictional medical-bill literacy workbench (bilingual EN/ES, offline-first, no PHI ever).

## Starting point and lineage

- **Starting-point commit (last before kickoff):** `2642c04fc84a3bf2d5a802b92538bc957f1e4ce7`  -  Dec 4, 2026, "feat: add verified social preview card".
- **Event-week commits:** `71066cfbe58e01423a28c2dbf403156389de3d12` (features) plus the documentation commit on top (see `git log`). No commits between Dec 14 and kickoff; no history rewritten.
- Repo: github.com/draarivpatel-ui/clearbill (branch `main`). Live demo: https://aariv.xyz/clearbill/

## Written description

**(a) What the project is and who it is for.** ClearBill teaches patients and students to read an itemized medical bill: it audits fully fictional bills against a fixed Medicare reference snapshot (RVU26D relative values, selected NCCI edits, 2026 poverty guidelines), flags lines worth questioning, and produces plain-language worksheets, letters and summary cards a person can take to a billing office. Every scenario is invented; the tool never asks for real health information.

**(b) Where it was at kickoff and why it stopped.** At the starting commit ClearBill had three fictional scenarios, the audit engine, reference view, bilingual worksheet, exports, sealed share links, offline support, a sensitivity lab and an AI reasoning lab with a basic letter draft  -  but a first-time visitor had no guided path, only one "hard" bill style, and no dedicated editable Letter tab or shareable summary card.

**(c) What shipped this week.** (1) A fourth, harder scenario  -  an out-of-network ER & imaging bill with a duplicate facility fee, an unbundled CPT pair and a new surprise out-of-network billing flag with a No Surprises Act reference. (2) A dispute letter builder that turns flagged lines into a copyable/downloadable itemized-bill and billing-review request letter. (3) A one-click four-step guided tour and deterministic Markdown/JSON audit summary cards. (4) 50 new tests (1,364 total, all passing) and a new headless Chrome smoke suite (14 checks at desktop and mobile sizes, zero console/page errors, zero external requests, zero horizontal overflow).

**(d) With another week:** real-bill OCR import with strict local-only PHI handling, more NCCI edit families, and a Spanish-first onboarding path.

## Patch notes

See `PATCH_NOTES.md` in the repo root (before/after diff from `2642c04`, file list, verification evidence).

## AI disclosure

AI coding assistants were used during the event window: Mistral Vibe (implementation and refactoring), Claude Opus (audit review and judge feedback), and Gemini (documentation drafting). The solo developer directed all changes and verified them through the automated test suite (1,378 Node tests, all passing) and headless browser checks. All audit logic remains deterministic local rule and integer math over fictional data  -  no remote model is called at runtime.

## Team

Solo: Aariv Patel (github.com/draarivpatel-ui).

## Verification evidence (run locally, Dec 21 2026)

- `npm test`: **1,378 tests, 1,378 pass, 0 fail** (node --test).
- `node --check` on every JS file in `src/`, `sw.js` and `scripts/`: clean.
- External runtime URL scan of runtime sources: none (only user-clickable CMS reference links and W3C XML namespace constants).
- `.nojekyll` present; service worker cache `clearbill-2026q4-v14`.
- `node scripts/v2-smoke.mjs`: **14/14 checks pass at 1280x800 and 390x844**  -  four-scenario switcher with live flag counts (4/1/0/3), letter builder preview + download + copy status, letter rebuild on scenario change, guided tour (4 steps, spotlight, finish and Escape focus restore), Markdown and JSON summary-card downloads verified against the live audit, bilingual worksheet for the new scenario, and 0 console errors / 0 page errors / 0 external requests / 0 horizontal overflow at both viewports.
