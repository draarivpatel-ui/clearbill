# ClearBill

## Elevator pitch

An itemized medical bill lists codes, units and charges, and nothing on the page says which lines deserve a question. ClearBill gives a learner a fictional bill, a published Medicare physician reference to compare its lines against, and a short list of questions to ask, in English or in Spanish.

## Inspiration

A medical bill can carry a charge twice, bill two services separately that a published rule says belong together, or list more units of a test than a published reference allows. The lines that deserve a question are not marked on the bill. ClearBill was built as a safe place to practice finding them. Every bill in it is invented, so a learner can make mistakes on a fictional bill instead of a real one.

## What it does

ClearBill is a browser workbench for reading an itemized medical bill. All patient, biller and episode data are invented, and the page asks the user never to enter real health information.

- **Audit.** Three fictional cases load with their findings. The ER visit opens with four findings. One line repeats, two lines are similar same-day charges, one pair may be unbundled, and one service lists more units than the published reference allows. Each finding marks the bill lines behind it, and four integer-cent checks reconcile the billed, adjusted, plan paid and patient amounts.
- **Reference.** Every price comes from a fixed CMS snapshot. A learner picks a locality, a procedure code, a service setting and an imaging component, and sees the work, practice expense and malpractice inputs behind the price. A line without a separately published price shows N/A rather than `$0`.
- **Worksheet.** A question checklist prints in English or in Spanish, and a browser test checks the printed page count for both languages.
- **Sensitivity lab.** A learner compares one procedure across three published-locality references for office and facility settings, sweeps the inclusive `$400` estimate screen and the 120-day window, and replays the three fictional cases with modifier-evidence probes.
- **AI reasoning lab.** A deterministic trace in four stages. It scores each line against the Medicare clinician reference, names coding patterns with a questioned amount, walks a coverage decision tree, and writes a prioritized appeal plan with a draft dispute letter and its SHA-256 digest. On the ER visit the summary gives a questioned range of `$120.00` to `$163.00`. Gross questioned amount `$177.18`; `$14.18` is shared by overlapping duplicate explanations. The low end counts only the strongest independent items. The high end counts exact-duplicate overlaps once before capping at the reported patient share. An optional step builds a scrubbed request payload that the user may carry to a language-model endpoint they own. ClearBill never sends it.
- **Export and verify.** The workbench saves an audit CSV, a canonical JSON record and a digest replay verifier. A digest confirms that matching bytes and a replay agree. It is not a signature or proof of origin.
- **Offline.** A service worker keeps the workbench available after the first online load.

## How we built it

ClearBill is plain JavaScript modules, HTML and CSS with no package installation and no backend. Prices are held as exact integers in cents, so totals reconcile without floating-point drift. Exports use a canonical JSON form with sorted keys, and a replay verifier rejects malformed records, mismatching results and mismatching digests.

The reference data is a fixed snapshot, edition `clearbill-2026q4-v2`. The README publishes the SHA-256 fingerprints of the two CMS source archives so that the snapshot can be reproduced.

The Node suite holds 1,313 tests. Three headless Chrome audits add 60 checks, run with a throwaway browser profile that has no signed-in accounts. A further test file reads the project README, this document and the demo script, and fails if any of them quotes a questioned range that differs from the engine's output.

## Built for the Global AI Builder's Challenge

ClearBill existed before this event. The audit engine, the Medicare reference view, the bilingual worksheet, the sealed summary links, the exports, the offline service worker, the sensitivity lab and the original test and browser harnesses were built earlier.

Built during the event window were the AI reasoning lab, its navigation view and panel, its styles, its test file, its browser audit, an optional local sender for the assist payload, the reasoning screenshot and the documentation that describes the lab. A later pass in the same window restyled the lab with a summary strip, a four-stage timeline, a simulator with a waterfall and a paper-style letter. A correction pass then limited one repeat-test rule to laboratory codes and made the recoverable range count overlapping explanations once, which moved the ER high end from `$177.18` down to `$163.00`.

## Challenges we ran into

- **Overlapping explanations.** One repeated charge can explain more than one finding, so adding every questioned amount counts it twice. The lab now reports a gross questioned amount beside a range that counts shared dollars once. On the ER visit the gross is `$177.18`, the shared part is `$14.18`, and the high end of the range is `$163.00`.
- **Missing prices.** A line with no separately published price has to show N/A. Showing `$0` would read as a free service.
- **Keeping claims honest.** A flag is a question to ask, not a denial or proof of error. A digest proves that bytes match, not who sent them. The page says both.

## Accomplishments that we're proud of

- 1,313 tests pass.
- The reference prices come from a fixed CMS snapshot with published archive hashes.
- The browser test checks the printed page count of the worksheet in both languages.
- The reasoning lab is deterministic. The same fictional bill gives the same trace, the same range and the same letter digest every time.

## What we learned

Exact arithmetic and a published source matter more than a polished answer. Holding prices in integer cents, naming the archive a price came from, and separating a gross amount from an overlap-adjusted range let a learner check the work instead of trusting it.

## What's next for ClearBill

More bill types, and a reference for hospital facility fees. The lab does not benchmark a hospital facility charge today.

## Built with

JavaScript modules, HTML, CSS, the Web Crypto API, a service worker, the Node.js test runner and headless Chrome audits. ClearBill has no runtime dependencies and sends nothing in the background.

AI disclosure. AI coding assistants helped write the code, tests and documentation under Aariv Patel's direction. One commit in the public history credits Claude as a co-author, and the Mistral Vibe coding agent prepared this document and the December 2026 README update. The reasoning lab itself is not a language model. It is a deterministic rule and integer calculation over fictional data, and its optional language-model step runs only on an endpoint the user supplies.
