# ClearBill

An itemized medical bill lists codes, units and charges, and nothing on the page says which lines deserve a question. ClearBill is a safe place to practice finding them. It opens on a fictional bill, crosses out the charges worth asking about, shows how much money that is, and turns the questions into a letter. It works in English and in Spanish.

**Live demo: [aariv.xyz/clearbill](https://aariv.xyz/clearbill/)**
**Demo video:** https://youtu.be/-yQTjU10dc8
**Lineage:** https://uselineage.dev/r/iekZX8qp7DvA

![ClearBill on the fictional ER visit, with the amount to question in large red type above the itemized bill, where each questioned charge is crossed out over a fair target](docs/first-screen.png)

Every patient, biller and bill here is invented. **Never enter or import real health information, SSNs, bills or account numbers.** This is not a bill adjudicator or medical, billing or legal advice.

What you can do in one minute:

1. Press **Plant a billing error**. A clean bill gets a classic mistake, and a red **Caught** stamp names the flag it raised.
2. Open **ER visit**. It reads `$567.76` to question of `$2,453.00` billed. Untick a charge you accept, and the total, the bar, the letter and the worksheet follow.
3. Press **Customize this bill** and change any amount. Every rule runs again as you type.
4. Under **Fair target and charity care**, set a household and an income to see its percent of the 2026 poverty guideline and an example charity care tier.
5. Open **Letter** to edit, copy, print or download the request to the billing office.

What changed in version 2, with something to try for each part, is in [`PATCH_NOTES.md`](PATCH_NOTES.md). A short version is inside the app under **What's new in v2**.

## Run

Requires Node.js 22 or newer. No package installation or backend is needed.

```sh
npm start
```

Open `http://127.0.0.1:4173/clearbill/`. The included server only serves the static workbench. For deployment, put the public files at `/clearbill/` over HTTPS and serve the headers in `_headers` or their equivalent. The HTML contains a restrictive fallback policy; deliver `frame-ancestors` by HTTP header because meta tags cannot enforce it. Publish only `index.html`, `styles.css`, `favicon.svg`, `sw.js`, `src/` and the social preview at `docs/og-preview.png` as public assets. The service worker only handles its own shell and assets on the `/clearbill/` origin and path. Wait for **Offline ready** after the first online load. Bump the service worker cache name for subsequent shell changes.

## Try a bill

| Fictional case | Review flags | To question | Reason |
| --- | ---: | ---: | --- |
| ER visit | 4 | `$567.76` of `$2,453.00` | Exact repeats, near repeats, a panel and component billed together, and imaging units over the selected reference |
| Outpatient imaging | 1 | `$677.50` of `$1,125.00` | Same-biller self-pay charges of `$1,125` against a `$650` written good faith estimate, a `$475` difference |
| Routine follow-up | 0 | `$0.00` of `$210.00` | Negative control with four matching total checks |
| Out-of-network ER & imaging | 3 | `$5,816.44` of `$9,477.00` | A duplicate facility fee, an unbundled panel and component pair, and a surprise out-of-network charge |

The amount to question is measured on billed charges at 200% of the Medicare clinician rate. It is a figure to start a conversation from, not a saving anyone is owed.

- In **Audit**, each questioned charge has a tick box. Untick one to accept it as billed, and it leaves the total, the letter and the worksheet. A flag that also covers other charges names only the ones still ticked. The optional assistance request still lists every line and marks an accepted one as kept as billed. The audit itself does not change. Open a finding's line markers to trace the evidence. Open **Adjust fictional line items** to try bounded edits without changing the printed EOB totals. The difference tests reconciliation.
- **Practice bill** starts blank, and **Customize this bill** copies the case on screen. Add, edit, duplicate, move and remove lines, up to 32 on a bill, and undo any step. Find a service by code, by name or by an everyday word such as `xray` or `sugar`. Four buttons each plant one classic error. A practice bill lives in the open tab only.
- **Fair target and charity care** splits every bill into flagged charges, charges above 150%, 200% or 250% of the Medicare clinician rate, and a fair target. The three always add up to the bill. Beside it, a household of 1 to 8 and a yearly income give the exact percent of the 2026 poverty guideline and one of three example tiers.
- In **Reference**, select a locality, code, service setting and imaging component. Each price shows its work, practice expense and malpractice inputs. The same view has a fictional household guideline screener.
- In **Worksheet**, switch English or Spanish and print. The original patient responsibility is shown as reported, not as a recommended amount to pay.
- In **Letter**, edit the itemized-bill and billing-review request, then copy, print, reset or download it as a text file. It asks about every charge still ticked: what a rule flagged, and how the price was set for anything above the benchmark. **Include 2026 FPL Financial Assistance request in Dispute Letter** adds the household's exact percent and the fair target for every line. When the bill changes, the parts you left alone catch up and what you typed stays. It is an educational template, not legal or medical advice.
- In **Export and verify evidence**, save the CSV, the canonical audit JSON, or the audit summary card as Markdown or JSON. Use the verifier in the same browser, or run `npm run verify -- path/to/audit.json`. A digest verifies matching bytes and replay; it is not a signature or proof of origin.
- **EN** and **ES** at the top switch the whole workbench except the AI Lab, the letter itself and the saved files.
- **Take the 60-second tour** is a guided walk in 6 steps. **Show me** runs the same rules on the ER visit and on a clean bill, side by side, and leaves your own bill, locality and edits alone. Flags are questions, not confirmed errors or savings, and zero flags does not prove correctness.
- In **Lab**, the sensitivity lab, compare a procedure across three neutral published-locality references for office and facility settings, sweep the inclusive `$400` estimate screen and 120-day window plus 2026 poverty-guideline example bands, and replay the four fictional cases with modifier-evidence probes. Export a digest-stamped JSON, CSV or Markdown brief, or a `#cbl=` link that restores only the lab controls. The lab's SHA-256 is computed in-page without Web Crypto; it detects edits and does not authenticate a sender.
- In **AI Lab**, read a deterministic four-stage reasoning trace over the selected fictional bill: Medicare benchmark markup ratios and z-scores per line, coding-pattern findings with questioned amounts, a federal emergency and good faith estimate applicability tree, and a prioritized appeal plan with a questioned range, a draft letter and its SHA-256 digest. On the ER visit the range is `$120.00` to `$163.00`. It counts coding flags only, so it is smaller than the amount to question, which also counts prices above the benchmark. The page explains its own arithmetic this way: Gross questioned amount `$177.18`; `$14.18` is shared by overlapping duplicate explanations. Sliders for disputed-charge removal, insurer adjustment and assistance discounts project a live patient-share waterfall. An optional adapter builds a PII-scrubbed OpenAI-compatible request payload for a user-owned endpoint; ClearBill never sends it, and `scripts/llm-polish.mjs` is a local opt-in sender that needs a user-supplied key. All reasoning is local rule and integer math over fictional data. It is not a remote model, not advice, and not measured accuracy.

## Method and sources

| Check | Inputs and decision |
| --- | --- |
| Medicare physician formula | The CMS [October 2026 RVU26D file](https://www.cms.gov/medicare/payment/fee-schedules/physician/pfs-relative-value-files/rvu26d), `PPRRVU2026_Oct_nonQPP.csv` and `GPCI2026.csv`. Sum `(work RVU x work GPCI) + (PE RVU x PE GPCI) + (malpractice RVU x malpractice GPCI)` and multiply by the non-QP factor `$33.4009`. Exact scaled integers, round half up once per unit, then multiply by units. Localities are shown as neutral reference A, B and C aliases bound to MAC identifiers 04412/18, 13202/01 and 05102/00. Rows marked NA or without a separately priced PFS row show N/A, not `$0`. This is not OPPS, a hospital facility charge benchmark, a CLFS lab price, private plan allowance, modifier-adjusted final payment or savings estimate. A hospital bill line may show the clinician rate with an asterisk solely as a comparison of unlike amounts. |
| NCCI procedure pairs | Selected practitioner relationships from the [2026 laboratory chapter, section C](https://www.cms.gov/files/document/10-chapter10-ncci-medicare-policy-manual-2026-final.pdf), [CMS chemistry panel membership](https://www.cms.gov/regulations-and-guidance/guidance/transmittals/downloads/r3619cp.pdf) and [CMS's specific colonoscopy modifier example](https://www.cms.gov/medicare-coverage-database/view/article.aspx?articleId=53399). The metabolic panel plus glucose pair is derived from the official panel membership and the chapter's component pairing rule. Same biller and day only; no institutional edit table. Indicator 1 recognizes supported 59/XE/XS/XP/XU evidence in the selected contexts and 91 or 59 for a necessary repeated component test. The result remains a documentation note, not approval. See [CMS modifier guidance](https://www.cms.gov/files/document/01-chapter1-ncci-medicare-policy-manual-2026-final.pdf) for broader policy. |
| MUE | Selected Q4 practitioner `MCR_MUE_PractitionerServices_Eff_10-01-2026.csv` values from [CMS](https://www.cms.gov/medicare/coding-billing/national-correct-coding-initiative-ncci-edits/medicare-ncci-medically-unlikely-edits-mues). MAI 1 checks each line; MAI 2 and 3 total units per same biller, day and code, with different evidence implications. Values not published or not in this catalog are not inferred. |
| Repeats and arithmetic | Repeat candidates match biller, where an out-of-network clinician, laboratory, imaging center and hospital are four different billers, date, code, units and modifiers. Exact candidates have equal line charges; near candidates differ by at most 5% of the lower charge and `$25`. Matching fictional evidence can suppress a repeat candidate, not a daily unit limit. Four integer-cent checks reconcile billed, adjusted, plan paid and patient amounts. The self-pay model checks a zero insurance amount and cost sharing instead of treating its balance as an insured deductible. |
| Good faith estimate | [CMS patient-provider dispute guidance](https://www.cms.gov/initiatives/your-patient-rights/medical-bill-rights/get-help/dispute-bill). Compare a single same-biller care episode to its written estimate, with an inclusive `$400` amount screen and up to 120 calendar days from the initial bill. A flag requests eligibility review; it does not file a dispute or guarantee eligibility. The fixture check date is fixed for replay. Insured emergency and ancillary out-of-network balances are screened separately through the No Surprises Act network flag. |
| Out-of-network charges | [CMS No Surprises Act guidance](https://www.cms.gov/nosurprises). Any line from an out-of-network biller on an insured bill raises a question to ask the plan. Self-pay bills are left to the written estimate instead. |
| Fair target | Every billed cent lands in one of three places. First, what a flag questions: a repeated charge keeps its first copy, an unbundled pair keeps its first code, units over the reference come off at the line's own price, a self-pay bill gives back the gap over its written estimate, and an out-of-network charge comes down to the benchmark. Then, on lines with a comparable clinician rate, whatever is above 150%, 200% or 250% of it. The rest is the fair target. Hospital facility fees and lines with no published rate stay as billed unless a flag questions them. Each line is questioned once, however many rules cite it. |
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
- An AES-256-GCM summary contains only a version, fictional preset ID and locality, never custom lines or values, and never a practice bill. Web Crypto generates a new random 256-bit key and 96-bit IV per seal. The ciphertext is in the URL fragment, not the HTTP request. The app removes it from the visible URL on open. Deliver the key by a separate channel. Anyone who has both can open the fictional summary; do not treat the feature as appropriate for real records.
- Nothing is sent in the background. Source hyperlinks are ordinary opt-in navigation. No tracking, analytics, sign-in, external assets or runtime packages.

AI tools were used as coding assistants on the code, tests and documentation under the author's direction. The AI reasoning lab itself is a deterministic rule and integer calculation and not a language model. The Checkpoint x Lineage disclosure is in `DEVPOST_SUBMISSION_PACK.md` and `PATCH_NOTES.md`, and the earlier submission disclosure is in `DEVPOST_SUBMISSION.md`.

## Verify

```sh
npm test
npm run test:browser
node scripts/v2-smoke.mjs
node scripts/lab-check.mjs
node scripts/ai-lab-audit.mjs
```

The Node suite (1,514 tests) checks independently calculated references, published unit limits, threshold and time boundaries, exact-cent reconciliation, bounded input perturbations, both export formats and authenticated decryption.

- **Practice bills:** every preset copies to an identical audit, every planted error raises exactly one flag and removing it clears the flag, and 4,000 random edits never break the audit, the four balance checks, the fair target or the letter.
- **Fair target:** the ER visit is worked by hand, every preset adds up to the cent at every benchmark, unticking a line moves the total by exactly that line, and households of 1 to 8 cross 200% and 400% at the exact cent.
- **Letter:** every ticked charge is asked about and no accepted line is named among the questions, on every case at every benchmark. The worksheet drops the same questions in both languages. The assistance request states exact figures, and whatever the reader typed survives a change to the bill.
- **Language:** both dictionaries have the same keys and placeholders, and the page text matches the English one.
- **Sensitivity lab:** pure-JS SHA-256 vectors and seeded parity against `node:crypto` and Web Crypto, locality-by-setting formula parity across the whole catalog, boundary sweeps, replay counts, formula-safe CSV layout, digest parity across formats, tamper rejection and hostile bookmark inputs.
- **Reasoning lab:** deterministic replay and canonical serialization, exact markup and z-score bands, every coverage-tree outcome, plan ordering, range caps, simulator cents, waterfall continuity, PII scrub patterns, endpoint gating and canonical-safe assist payloads.
- **Documents:** every dollar figure and button name in `PATCH_NOTES.md` is recomputed from the app, and so are the case table and the questioned range on this page. The test counts quoted in the four documents have to agree.

Four headless Chrome suites add 90 checks. Each uses a throwaway profile with no logged-in accounts. Set `CHROME_PATH` if the Chrome executable differs.

- `v2-smoke` (30 checks) drives version 2 at 1280x800 and 390x844, with real pointer and keyboard input for the new features: the four cases, the amount to question on the first screen in both languages, planted errors caught in under 3 seconds, the tick boxes and the live total, building and editing a practice bill, the fair target and charity care tiers against hand-worked figures, the letter and its assistance request, the Spanish switch, the What's new checks, the tour and the summary card. It saves `docs/first-screen.png`, `docs/planted-error.png` and `docs/fair-target.png`.
- `test:browser` (26 checks) tests both layouts, in-browser imports and exports, service worker control, an offline reload and actual Letter PDF page counts for both worksheet languages. It saves `docs/desktop.png`, `docs/dispute.png` and `docs/mobile.png`.
- `lab-check` (18 checks) exercises real pointer clicks on the lab controls and SVG markers, digest verify and tamper actions, the 19/19 in-page self-tests, English and Spanish, full `#cbl=` bookmark restore across a reload, and hostile-fragment rejection.
- `ai-lab-audit` (16 checks) drives the reasoning panel: trace stages, slider math and waterfall bars, the digested letter download, the gated and PII-scrubbed assist payload export, the in-page self-tests, a fictional edit flowing into re-analysis, and routed downloads. It saves `docs/reasoning.png`.

Every suite also fails on a console error, a page error, a request to another site or horizontal overflow.

The synthetic checks demonstrate expected behavior on known inputs, not precision or recall across patient bills, measured savings, or patient outcomes. ClearBill has been tested in Chrome only, and no patient, hospital or billing expert has tested it yet.

## Changelog for Checkpoint x Lineage (Unfinished Business, December 2026)

ClearBill entered this event at commit `2642c04` (December 4) with three fictional cases, the audit engine, the Medicare reference view, a bilingual worksheet, sealed share links, exports, the offline service worker, the sensitivity lab and the AI reasoning lab. Everything after that commit was built for the event, each commit on top of the last. [`PATCH_NOTES.md`](PATCH_NOTES.md) has the full list, before and after pictures, the bugs fixed, the limits and the commits.

## Changelog for the Global AI Builder's Challenge

ClearBill existed before this event. The audit engine, Medicare reference view, bilingual worksheet, sealed summary links, exports, offline service worker, sensitivity lab and the original test and browser harnesses were built earlier.

Built during the event window: the AI reasoning lab (`src/ai-appeal-reasoning.js`), its navigation view and panel in `index.html`, its styles in `styles.css`, `tests/ai-appeal-reasoning.test.mjs`, `scripts/ai-lab-audit.mjs`, the optional local sender `scripts/llm-polish.mjs`, the asset allowlist entry in `scripts/serve.mjs`, the service worker cache lineage through `clearbill-2026q4-v7`, `docs/reasoning.png` and this documentation. A later pass in the same window restyled the AI lab: a summary strip, a numbered four-stage timeline with answer, band and confidence pills and per-line markup gauges, a side-by-side simulator with a projected patient share callout and a waterfall with round dollar gridlines, a paper-style letter with a Print letter button, and a styled payload preview. A post-restyle correction pass then limited modifier 91 repeat evidence to laboratory test codes, which changed the blood-collection code 36415 case in `src/engine.js`; made the recoverable range overlap-aware, which moved the ER high end from the gross `$177.18` down to `$163.00` by counting exact-duplicate overlaps once; changed the simulator waterfall, the letter ruleset line and the letter digest; and bumped the ruleset to `clearbill-2026q4-v2`.

## Devpost submission

For Checkpoint x Lineage (Unfinished Business, December 2026), the Devpost submission pack and patch notes are in `DEVPOST_SUBMISSION_PACK.md` and `PATCH_NOTES.md`. The earlier Global AI Builder's Challenge submission text is in `DEVPOST_SUBMISSION.md`.
