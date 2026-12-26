# ClearBill

An itemized medical bill lists codes, units and charges, and nothing on the page says which lines deserve a question. ClearBill gives a learner a fictional bill, a published Medicare physician reference to compare its lines against, and a short list of questions to ask, in English or in Spanish.

**Live demo: [aariv.xyz/clearbill](https://aariv.xyz/clearbill/)**

![ClearBill audit view of the fictional ER visit, with the itemized bill and explanation of benefits beside four audit findings](docs/desktop.png)

ClearBill is a browser workbench for learning to read an itemized medical bill. Trace a review flag to the lines that raised it, distinguish a Medicare physician reference from a bill, and print a question checklist in English or Spanish. All patient, biller and episode data are invented.

What you will see in one minute:

1. The **Audit** view opens on the fictional ER visit with four findings, and each finding marks the bill lines behind it.
2. The **AI Lab** shows a deterministic reasoning trace with an optional language-model step. Its summary strip gives the ER visit a questioned range of `$120.00` to `$163.00`. The page explains the gap to the larger figure this way: Gross questioned amount `$177.18`; `$14.18` is shared by overlapping duplicate explanations.
3. The **Worksheet** prints the question checklist in English or in Spanish.

For a 30-second introduction, select **Run 30s Judge Demo** above the workbench.
The live proof card calls the audit engine on fresh fictional ER and clean-control
fixtures and shows each case's computed review flags and matching balance checks.
Select the same button again to stop the walkthrough early. It leaves the selected bill,
locality and edits unchanged. Flags are questions, not confirmed errors or savings,
and zero flags does not prove correctness.

**Never enter or import real health information, SSNs, bills or account numbers.** This is not a bill adjudicator or medical, billing or legal advice.

## Run

Requires Node.js 22 or newer. No package installation or backend is needed.

```sh
npm start
```

Open `http://127.0.0.1:4173/clearbill/`. The included server only serves the static workbench. For deployment, put the public files at `/clearbill/` over HTTPS and serve the headers in `_headers` or their equivalent. The HTML contains a restrictive fallback policy; deliver `frame-ancestors` by HTTP header because meta tags cannot enforce it. Publish only `index.html`, `styles.css`, `favicon.svg`, `sw.js`, `src/` and the social preview at `docs/og-preview.png` as public assets. The service worker only handles its own shell and assets on the `/clearbill/` origin and path. Wait for **Offline ready** after the first online load. Bump the service worker cache name for subsequent shell changes.

## Try a bill

| Fictional case | Expected review flags | Reason |
| --- | ---: | --- |
| ER visit | 4 | Exact repeats, near repeats, a panel and component billed together, and imaging units over the selected reference |
| Outpatient imaging | 1 | Same-biller self-pay charges of `$1,125` against a `$650` written good faith estimate, a `$475` difference |
| Routine follow-up | 0 | Negative control with four matching total checks |
| Out-of-network ER & imaging | 3 | A duplicate facility fee, an unbundled panel and component pair, and a surprise out-of-network charge |

- In **Audit**, open a finding's line markers to trace the evidence. Open **Adjust fictional line items** to try bounded edits without changing the printed EOB totals. The difference tests reconciliation. The reference comparison by itself never creates a flag.
- In **Reference**, select a locality, code, service setting and imaging component. Each price shows its work, practice expense and malpractice inputs. The same view has a fictional household guideline screener.
- In **Worksheet**, switch English or Spanish and print. The original patient responsibility is shown as reported, not as a recommended amount to pay.
- In **Letter**, read and edit the itemized-bill and billing-review request letter generated deterministically from the flagged lines of the selected bill, then copy, print, reset or download it as a text file (or jump straight there from Audit with **Build dispute letter**). It is an educational template, not legal or medical advice.
- In **Export and verify evidence**, save the CSV, the canonical audit JSON, or the shareable audit summary card as Markdown or JSON. Use the verifier in the same browser, or run `npm run verify -- path/to/audit.json`. A digest verifies matching bytes and replay; it is not a signature or proof of origin.
- Select **Take the 60-second tour** above the workbench for a four-step guided walkthrough of the scenario rail, audit findings, letter builder and exports.
- In **Sensitivity lab**, compare a procedure across three neutral published-locality references for office and facility settings, sweep the inclusive `$400` estimate screen and 120-day window plus 2026 poverty-guideline example bands, and replay the four fictional cases with modifier-evidence probes. Export a digest-stamped JSON, CSV or Markdown brief, or a `#cbl=` link that restores only the lab controls. The lab's SHA-256 is computed in-page without Web Crypto; it detects edits and does not authenticate a sender.
- In **AI lab**, read a deterministic four-stage reasoning trace over the selected fictional bill: Medicare benchmark markup ratios and z-scores per line, coding-pattern findings with questioned amounts, a federal emergency and good faith estimate applicability tree, and a prioritized appeal plan with an estimated recoverable range, a draft dispute letter and its SHA-256 digest. Sliders for disputed-charge removal, insurer adjustment and assistance discounts project a live patient-share waterfall. An optional adapter builds a PII-scrubbed OpenAI-compatible request payload for a user-owned endpoint; ClearBill never sends it, and `scripts/llm-polish.mjs` is a local opt-in sender that needs a user-supplied key. All reasoning is local rule and integer math over fictional data. It is not a remote model, not advice, and not measured accuracy.

## Method and sources

| Check | Inputs and decision |
| --- | --- |
| Medicare physician formula | The CMS [October 2026 RVU26D file](https://www.cms.gov/medicare/payment/fee-schedules/physician/pfs-relative-value-files/rvu26d), `PPRRVU2026_Oct_nonQPP.csv` and `GPCI2026.csv`. Sum `(work RVU x work GPCI) + (PE RVU x PE GPCI) + (malpractice RVU x malpractice GPCI)` and multiply by the non-QP factor `$33.4009`. Exact scaled integers, round half up once per unit, then multiply by units. Localities are shown as neutral reference A, B and C aliases bound to MAC identifiers 04412/18, 13202/01 and 05102/00. Rows marked NA or without a separately priced PFS row show N/A, not `$0`. This is not OPPS, a hospital facility charge benchmark, a CLFS lab price, private plan allowance, modifier-adjusted final payment or savings estimate. A hospital bill line may show the clinician rate with an asterisk solely as a comparison of unlike amounts. |
| NCCI procedure pairs | Selected practitioner relationships from the [2026 laboratory chapter, section C](https://www.cms.gov/files/document/10-chapter10-ncci-medicare-policy-manual-2026-final.pdf), [CMS chemistry panel membership](https://www.cms.gov/regulations-and-guidance/guidance/transmittals/downloads/r3619cp.pdf) and [CMS's specific colonoscopy modifier example](https://www.cms.gov/medicare-coverage-database/view/article.aspx?articleId=53399). The metabolic panel plus glucose pair is derived from the official panel membership and the chapter's component pairing rule. Same biller and day only; no institutional edit table. Indicator 1 recognizes supported 59/XE/XS/XP/XU evidence in the selected contexts and 91 or 59 for a necessary repeated component test. The result remains a documentation note, not approval. See [CMS modifier guidance](https://www.cms.gov/files/document/01-chapter1-ncci-medicare-policy-manual-2026-final.pdf) for broader policy. |
| MUE | Selected Q4 practitioner `MCR_MUE_PractitionerServices_Eff_10-01-2026.csv` values from [CMS](https://www.cms.gov/medicare/coding-billing/national-correct-coding-initiative-ncci-edits/medicare-ncci-medically-unlikely-edits-mues). MAI 1 checks each line; MAI 2 and 3 total units per same biller, day and code, with different evidence implications. Values not published or not in this catalog are not inferred. |
| Repeats and arithmetic | Repeat candidates match biller, date, code, units and modifiers. Exact candidates have equal line charges; near candidates differ by at most 5% of the lower charge and `$25`. Matching fictional evidence can suppress a repeat candidate, not a daily unit limit. Four integer-cent checks reconcile billed, adjusted, plan paid and patient amounts. The self-pay model checks a zero insurance amount and cost sharing instead of treating its balance as an insured deductible. |
| Good faith estimate | [CMS patient-provider dispute guidance](https://www.cms.gov/initiatives/your-patient-rights/medical-bill-rights/get-help/dispute-bill). Compare a single same-biller care episode to its written estimate, with an inclusive `$400` amount screen and up to 120 calendar days from the initial bill. A flag requests eligibility review; it does not file a dispute or guarantee eligibility. The fixture check date is fixed for replay. Insured emergency and ancillary out-of-network balances are screened separately through the No Surprises Act network flag. |
| Charity care | [2026 HHS poverty guidelines](https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm) for the contiguous states and DC, Alaska and Hawaii. Divide annual income by the relevant household guideline. The 200% and 400% bands are example bands, not a universal eligibility rule. [IRS section 501(r)(4)](https://www.irs.gov/charities-non-profits/financial-assistance-policy-and-emergency-medical-care-policy-section-501r4) requires covered hospitals to publish their eligibility criteria and practices. |

Procedure labels are short original paraphrases for teaching. The project does not ship downloadable source tables or source descriptors. CPT is a registered trademark of the American Medical Association. Check the applicable source and code-use terms before public redistribution. Data edition `clearbill-2026q4-v2` is fixed for replay, not silently updated.

Source archive fingerprints for reproduction:

| CMS archive | SHA-256 |
| --- | --- |
| `rvu26d-updated-08-26-2026.zip` | `521ff0f4ecbf13b5d99dc1dc04d9f82e5361e55c6b4b6b3033043598bf8406e6` |
| `medicare-ncci-2026-q4-practitioner-services-mue-table.zip` | `4574336755ba4e49b7c8ec07de5b74d3f0b8593e3e6192013631724981180d00` |

## Export boundaries

- CSV contains typed cents, formula-neutralized text, findings, balance checks and estimate observations where applicable. Open only exports from a trusted locale/workflow.
- JSON records contain allowed fictional identifiers and bounded structured values. The canonical form uses sorted object keys, UTF-8, original array order and integer JSON. The SHA-256 replay verifier rejects malformed schemas, unsupported rule versions, mismatching results and mismatching digests. It does not authenticate a sender.
- An AES-256-GCM summary contains only a version, fictional preset ID and locality, never custom lines or values. Web Crypto generates a new random 256-bit key and 96-bit IV per seal. The ciphertext is in the URL fragment, not the HTTP request. The app removes it from the visible URL on open. Deliver the key by a separate channel. Anyone who has both can open the fictional summary; do not treat the feature as appropriate for real records.
- Nothing is sent in the background. Source hyperlinks are ordinary opt-in navigation. No tracking, analytics, sign-in, external assets or runtime packages.

AI tools were used as coding assistants on the code, tests and documentation under the author's direction. The AI reasoning lab itself is a deterministic rule and integer calculation and not a language model. The Checkpoint x Lineage disclosure is in `DEVPOST_SUBMISSION_PACK.md` and `PATCH_NOTES.md`, and the earlier submission disclosure is in `DEVPOST_SUBMISSION.md`.

## Verify

```sh
nice -n 15 npm test
npm run test:browser
node scripts/lab-check.mjs
node scripts/ai-lab-audit.mjs
node scripts/v2-smoke.mjs
```

The Node suite (1,380 tests) checks independently calculated references, published unit limits, threshold and time boundaries, exact-cent reconciliation, bounded input perturbations, both export formats and authenticated decryption. For the sensitivity lab it adds pure-JS SHA-256 vectors and seeded parity against `node:crypto` and Web Crypto, locality-by-setting formula parity across the whole catalog, boundary sweeps, fictional case replay counts, formula-safe CSV layout, digest parity across JSON, CSV and Markdown, tamper rejection, and hostile bookmark inputs. For the reasoning lab it adds deterministic-replay and canonical-serialization checks, exact markup and z-score bands, every coverage-tree outcome, plan ordering, recoverable-range caps, simulator cents, waterfall continuity, slider normalization, PII scrub patterns, endpoint gating and canonical-safe assist payloads. A further test file reads this README, `DEVPOST_SUBMISSION.md` and `demo/SCRIPT.md`, and fails if any of them quotes a questioned range that differs from the engine's output.

All Chrome checks use a throwaway headless profile with no logged-in accounts. Set `CHROME_PATH` if the Chrome executable differs. `test:browser` (26 checks) tests both layouts, in-browser imports and exports, service worker control, an offline reload and actual Letter PDF page counts for both worksheet languages. It captures `docs/desktop.png`, `docs/dispute.png` and `docs/mobile.png`. `lab-check` (18 checks) exercises real pointer clicks on the lab controls and SVG markers, digest verify and tamper actions, the 19/19 in-page self-tests, English and Spanish, full `#cbl=` bookmark restore across a reload, and hostile-fragment rejection, with zero console errors, page errors, external requests and horizontal overflow. `ai-lab-audit` (16 checks) drives the reasoning panel at 1440x900 and 390x844 with real pointer clicks: trace stages, slider math and waterfall bars, the digested letter download, the gated and PII-scrubbed assist payload export, the in-page self-tests, a fictional edit flowing into re-analysis, routed downloads, and zero console errors, page errors, external requests and horizontal overflow. It captures `docs/reasoning.png` after that edit, so the screenshot shows the edited bill's range rather than the default ER range.

The synthetic checks demonstrate expected behavior on known inputs, not precision or recall across patient bills, measured savings, or patient outcomes.

`v2-smoke` (14 checks) drives the version 2 features in headless Chrome at 1280x800 and 390x844: the four-scenario switcher with live flag counts, the letter builder preview, download and copy status, the four-step guided tour with spotlight, focus restore on finish and Escape, the Markdown and JSON summary-card downloads verified against the live audit, the bilingual worksheet for the new scenario, and zero console errors, page errors, external requests and horizontal overflow at both sizes.

## Changelog for Checkpoint x Lineage (Unfinished Business, December 2026)

ClearBill entered this event at commit `2642c04` (December 4) with three fictional bill scenarios, the audit engine, Medicare reference view, bilingual worksheet, sealed share links, exports, the offline service worker, the sensitivity lab and the AI reasoning lab. Commit lineage on `main`: `2642c04` -> `71066cf` -> `16a49cf` -> `6bce404` -> final polish commit (Dec 25, 2026; see `git log`). Built during the event window on top of that starting point:

- A fourth fictional scenario, **Out-of-network ER & imaging** (`demo-surprise`): a duplicate facility fee (two identical level-5 emergency facility charges), an unbundled NCCI panel and component pair (80053 with 82947), and a new deterministic out-of-network surprise-billing flag backed by a CMS No Surprises Act source link. The engine gained a `networkFindings` screen (suppressed on self-pay bills), practitioner MUE coverage for out-of-network lines, an English and Spanish network worksheet question, and AI reasoning lab confidence, rule and rationale entries for the new finding kind.
- A **Dispute letter builder** (`src/letter-builder.js`, Letter view plus **Build dispute letter** CTA in Audit): a sendable plain-language itemized-bill and billing-review request letter generated deterministically from the flagged line items, inside an editable textarea that preserves edits across tab switches, with copy, text-file download, non-clipping print mirror, reset and a persistent educational-template caveat.
- A **guided first-run tour** (`src/tour.js`): a one-click four-step walkthrough with spotlight stacking-context isolation, case and view switching, keyboard Escape, and focus restore, plus balanced 2x2 tablet/mobile scenario cards and styled v2 controls.
- A **shareable audit summary card** (`src/summary-card.js`): deterministic Markdown and JSON downloads of the current audit.
- Verification (Dec 25, 2026): 66 new Node tests since `2642c04` (1,314 to 1,380, all passing), four passing headless Chrome suites (74 total checks including `scripts/v2-smoke.mjs`), refreshed v2 screenshots and `1200x630` social preview card, service worker cache bump to `clearbill-2026q4-v15`, a `.nojekyll` file for GitHub Pages, and synced patch notes and submission docs.

## Changelog for the Global AI Builder's Challenge

ClearBill existed before this event. The audit engine, Medicare reference view, bilingual worksheet, sealed summary links, exports, offline service worker, sensitivity lab and the original test and browser harnesses were built earlier.

Built during the event window: the AI reasoning lab (`src/ai-appeal-reasoning.js`), its navigation view and panel in `index.html`, its styles in `styles.css`, `tests/ai-appeal-reasoning.test.mjs`, `scripts/ai-lab-audit.mjs`, the optional local sender `scripts/llm-polish.mjs`, the asset allowlist entry in `scripts/serve.mjs`, the service worker cache lineage through `clearbill-2026q4-v7`, `docs/reasoning.png` and this documentation. A later pass in the same window restyled the AI lab: a summary strip, a numbered four-stage timeline with answer, band and confidence pills and per-line markup gauges, a side-by-side simulator with a projected patient share callout and a waterfall with round dollar gridlines, a paper-style letter with a Print letter button, and a styled payload preview. A post-restyle correction pass then limited modifier 91 repeat evidence to laboratory test codes, which changed the blood-collection code 36415 case in `src/engine.js`; made the recoverable range overlap-aware, which moved the ER high end from the gross `$177.18` down to `$163.00` by counting exact-duplicate overlaps once; changed the simulator waterfall, the letter ruleset line and the letter digest; and bumped the ruleset to `clearbill-2026q4-v2`.

## Devpost submission

For Checkpoint x Lineage (Unfinished Business, December 2026), the Devpost submission pack and patch notes are in `DEVPOST_SUBMISSION_PACK.md` and `PATCH_NOTES.md`. The earlier Global AI Builder's Challenge submission text is in `DEVPOST_SUBMISSION.md`.
