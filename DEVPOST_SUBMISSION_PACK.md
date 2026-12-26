# Devpost submission pack for ClearBill 2.0

Event: Checkpoint x Lineage, Unfinished Business (https://checkpoint-x-lineage.devpost.com/). Submissions close Sunday, December 27, 6:00 AM CST.

Repo: github.com/draarivpatel-ui/clearbill, branch `main`. Live demo: https://aariv.xyz/clearbill/
Demo video: https://youtu.be/-yQTjU10dc8
Lineage: https://uselineage.dev/r/iekZX8qp7DvA

## Short pitch

Plant a mistake on a medical bill and watch it get caught. ClearBill shows how much of a bill is worth questioning, line by line, then writes the letter. Every bill is fictional. English and Spanish.

## Starting point and lineage

- **Starting commit, the last before kickoff:** `2642c04fc84a3bf2d5a802b92538bc957f1e4ce7`, December 4, 2026, "feat: add verified social preview card".
- **Commits since kickoff, each on top of the last:** `71066cf` and `16a49cf` (December 21), `6bce404` (December 22), `530521d`, `f41910f`, `3a8fd34`, `09088f6`, `e54da3d`, `4c98e7c`, `cd82123`, `fe77d26` and the commit of fixes after them (December 25). No commits were made between December 14 and kickoff. The one before the event is from December 4. No commit was rewritten.

## Written description

**(a) What the project is and who it is for.** ClearBill is a place to practice reading an itemized medical bill, for patients, students and anyone who has stared at one. Every bill in it is invented. It checks each line against fixed Medicare references, shows how much money is worth asking about, and turns the questions into a letter. It never asks for real health information and sends nothing.

**(b) Where it was at kickoff and why it stopped.** At the starting commit ClearBill had three fictional cases, the audit engine, the Medicare reference view, a bilingual worksheet, exports, sealed share links, offline support, a sensitivity lab and an AI reasoning lab. It could point at odd lines on bills it already knew, and there it stopped helping. A reader could not build a bill of their own, had to open the AI Lab to see how much money was in question, and found the only letter at the bottom of it. A first visit had no guided path.

**(c) What shipped.**

1. **One number that moves.** Every bill opens with the amount to question. The ER visit reads `$567.76` of `$2,453.00`. Each questioned charge is crossed out over a fair target, and unticking one updates the total, the bar, the letter and the worksheet.
2. **Build any bill.** Start blank or copy a case, find a service by an everyday word, and edit anything. Every rule runs again on every keystroke.
3. **Plant a billing error.** Four classic mistakes, one press each. A red Caught stamp names the flag it raised.
4. **Fair target and charity care.** Pick 150%, 200% or 250% of Medicare, set a household and an income, and see the exact percent of the 2026 poverty guideline with an example charity care tier.
5. **A letter with the numbers in it.** It asks about every charge left ticked. One more tick adds the assistance request with every figure, and what the reader typed stays when the bill changes.
6. **Surprise out-of-network bills.** A fourth case and a No Surprises Act check.
7. **Spanish across the workbench,** not only on the worksheet.
8. **Six bugs fixed and admitted.** Each has a test that fails without the fix.

**(d) With another week.** A reference for hospital facility fees, more coding pairs, the AI Lab and the letter in Spanish, and a first test with people who handle bills for a living.

## Patch notes

[`PATCH_NOTES.md`](PATCH_NOTES.md). Its dollar figures, percents and button names are recomputed from the app by `tests/patch-notes.test.mjs`.

## AI disclosure

AI coding assistants wrote this version under one developer's direction. Mistral Vibe built the December 21 features, Claude Opus reviewed them, and Gemini drafted the early documentation and a first polish. Claude Opus 5.6 built the version 2 bill composer, planted errors, savings simulator, live total, Spanish workbench, tests and patch notes. The app calls no model. Every flag is a fixed rule and every figure is whole-cent arithmetic over fictional bills.

## Team

Solo: Aariv Patel (github.com/draarivpatel-ui).

## Verification evidence, run locally on December 25, 2026

| Check | Result |
| --- | --- |
| `npm test` | 1,514 tests, 0 failures. The starting commit has 1,314. |
| `npm run test:browser` | 26 of 26 checks at 1280x800 and 390x844 |
| `node scripts/v2-smoke.mjs` | 30 of 30 checks at 1280x800 and 390x844 |
| `node scripts/lab-check.mjs` | 18 of 18 checks at 1440x900 and 390x844 |
| `node scripts/ai-lab-audit.mjs` | 16 of 16 checks at 1440x900 and 390x844 |
| Browser total | 90 checks. The starting commit has 60. |

The browser suites also fail on a console error, a page error, a request to another site or horizontal overflow. The service worker cache is `clearbill-2026q4-v18`. The project has no packages to install and loads nothing from another site. Links to CMS, the IRS and the Federal Register open only when pressed. The social card `docs/og-preview.png` is 1200x630, and `.nojekyll` is in place for GitHub Pages.
