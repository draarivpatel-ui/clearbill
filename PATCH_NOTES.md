# ClearBill 2.0 patch notes

At kickoff ClearBill could point at odd lines on three bills it already knew. Now you can build any bill, watch a mistake get caught, see how much money is open to question, and leave with a letter that asks about it.

| Kickoff, `2642c04` | Version 2 |
| --- | --- |
| ![The kickoff build on the ER visit, with the bill, its findings and a proof box still waiting for results](docs/kickoff.png) | ![Version 2 on the same ER visit, with the amount to question in large red type and each questioned charge crossed out](docs/first-screen.png) |

**See it in ten seconds.** Press **Plant a billing error**. A clean `$210.00` bill gets two colonoscopy codes that Medicare's coding rules normally treat as one. A red **Caught** stamp lands and the page reads `$2,713.40` to question of `$3,340.00` billed.

These notes cover everything added after `2642c04`, the last commit before kickoff. Every dollar figure below is recomputed by a test.

## New

### One number, and it moves

**Before.** The bill marked its odd lines. What they added up to was a range inside the AI Lab.

**Now.** Every bill opens with the amount that is open to question. Each questioned charge is crossed out above a fair target, in red where a rule flagged it and in amber where it is more than twice the Medicare rate, a limit you can change. Untick a charge you accept, and the number, the bar, the letter and the worksheet all follow. Scroll down a long bill and the number comes with you.

**Try it.** Open **ER visit**. It reads `$567.76` to question of `$2,453.00` billed. Untick line 4, a `$39.00` blood test. The number drops to `$528.76` and the letter stops asking about it.

### Build any bill

**Before.** Three fixed bills, and a form that changed one line at a time.

**Now.** Press **Customize this bill** on any case, or open **Practice bill** to start blank. Add, edit, duplicate and remove lines. Find any of 23 services by code, by name or by everyday words, with the Medicare rate beside it. Mark a line out-of-network or self-pay, move it to another day, and undo any of it. Every rule runs again on every keystroke.

**Try it.** Open **Practice bill**, type `xray` under **Service**, press Enter, tick **Bill it twice** and press **Add line**. That is one chest film charged two times. ClearBill flags the repeat and reads `$173.60` to question of `$240.00` billed.

### Break it on purpose

**Before.** You read about mistakes that were already there.

**Now.** Four buttons each put one classic mistake on your bill, and **Undo** takes it back off.

**Try it.** Open **Routine follow-up** and press **Customize this bill**. Press one of the four, then **Undo** before the next.

| Press | What lands on the clean `$210.00` bill | What ClearBill says | To question |
| --- | --- | --- | ---: |
| **Unbundled pair** | Two colonoscopy codes at `$1,650.00` and `$1,480.00` | Possible unbundling | `$2,713.40` |
| **Charged twice** | The `$165.00` office visit, again | Repeated charge | `$165.00` |
| **Too many units** | A chest film billed as 6 units for `$720.00` | Units above the reference | `$597.96` |
| **Surprise out-of-network** | A `$640.00` CT reading by an outside clinician | Possible surprise out-of-network charge | `$480.34` |

The last column adds what the rule flagged to whatever else sits above twice the Medicare rate.

![A practice bill with an unbundled pair planted on it and stamped Caught, under the new amount to question](docs/planted-error.png)

### Know what is fair, and what help to ask for

**Before.** A poverty guideline calculator sat on the Reference page, and its answer went nowhere.

**Now.** Choose 150%, 200% or 250% of the Medicare clinician rate and the bill splits into what a rule flagged, what sits above your benchmark, and a fair target. The three always add up to the bill, to the cent. Set a household of 1 to 8 and a yearly income to see the exact percent of the 2026 federal poverty guideline and one of three example charity care tiers.

**Try it.** Three people on `$40,000` come out at 146.4%, the full charity care tier. A fourth person makes it 121.2%. Raise the income to `$90,000` and it is 272.7%, the sliding-scale tier.

![The fair target on the ER visit beside a household of three at 146.4% of the 2026 poverty guideline](docs/fair-target.png)

### A letter with the numbers in it

**Before.** A draft at the bottom of the AI Lab.

**Now.** The **Letter** tab asks the billing office about every charge you left ticked, both what a rule flagged and what is simply priced high. Edit it, copy it, print it or download it. Tick **Include 2026 FPL Financial Assistance request in Dispute Letter** and it adds your exact percent and the fair target for every line. Change the bill or the benchmark afterwards and the letter catches up. What you typed stays.

### Surprise out-of-network bills

**Before.** No rule looked at who was out of network.

**Now.** A fourth case, **Out-of-network ER & imaging**, and a No Surprises Act check that also runs on any bill you build.

### Spanish wherever you work

**Before.** Spanish covered the worksheet and the Sensitivity Lab.

**Now.** **EN** and **ES** at the top switch the whole workbench, down to the error messages, without moving a cent or losing an edit. A browser set to Spanish opens in Spanish.

### Smaller changes

- **Take the 60-second tour** walks through the app in 6 stops.
- **What's new in v2** opens a short version of this list inside the app. Every row has a **Try it** button, and 8 checks run the claims in your own browser.
- **Summary card (.md)** and **Summary card (.json)** save a short record of the audit.
- The bill shows how many times the Medicare rate was charged. On the ER visit a `$460.00` doctor's fee is 3.7x.
- On a phone the amount to question is on the first screen, in English and in Spanish.
- The proof box that sat on the first screen with no results until you asked is gone. Its button now simply says **Show me**, and the box appears only when you press it.

## Fixed

- **The AI Lab could question more than a line had charged.** Set the imaging scan to 3 units at `$10.00` and it questioned up to `$223.75`. Now it stops at `$10.00`. This one was there at kickoff.
- **The Sensitivity Lab printed the word `undefined`** where the name of the fourth case belonged, in both languages. This one arrived with that case on December 21.
- **The letter threw away what you typed** as soon as a line of the bill changed. Now your words stay and only the figures around them change. This one arrived with the **Letter** tab on December 21.
- **The letter could still name a charge you had accepted.** Untick one of three similar films on the ER visit and it was still listed beside the other two. Now it names only the charges still ticked. This one arrived with the tick boxes on December 25.
- **The worksheet argued with a bill you had accepted.** Untick the only line of **Outpatient imaging** and it still asked about the written estimate, in both languages. Now it follows your ticks, as the letter does. This one arrived with the tick boxes too.
- **The same film from two out-of-network billers read as a repeat,** and one biller's test could pair with another's panel. Now each kind of biller is its own. This one arrived with **Practice bill** on December 25.

All six were fixed on December 25, and each has a test that fails without the fix.

## What it still does not do

- **It is for practice.** Every bill in it is invented. Never type a real one into it.
- **The number is not a promise.** It is measured on billed charges, and what you would save depends on your plan. ClearBill shows your share of it separately, `$69.44` on the ER visit.
- **It only knows Medicare clinician rates.** Hospital facility fees and lab tests have no rate here, so those charges come down only when a rule flags them.
- **The 200% and 400% lines are examples.** Each nonprofit hospital writes its own policy.
- **It is small.** 23 services, 3 service dates and 3 Medicare localities.
- **It forgets.** A practice bill lives in the open tab and is gone when you close it. Nothing is saved or sent.
- **Not everything is in Spanish.** The AI Lab, the letter itself and the saved files are in English.
- **It has been tested in Chrome,** not yet in Safari or Firefox, and not yet by a patient, a hospital or a billing expert.

## Check these notes

`tests/patch-notes.test.mjs` recomputes every dollar figure and every percent on this page with the app's own code, and checks that each button named in bold exists. If the app changes and this page does not, the tests fail.

| Counted by running both versions | Kickoff | Version 2 |
| --- | ---: | ---: |
| Node tests passing | 1,314 | 1,514 |
| Browser checks passing, at laptop and phone sizes | 60 | 90 |
| Cases | 3 | 4, plus any bill you build |
| Packages to install, or requests to other sites | 0 | 0 |

```sh
npm test
npm run test:browser
node scripts/v2-smoke.mjs
node scripts/lab-check.mjs
node scripts/ai-lab-audit.mjs
```

## Commits since kickoff

| Commit | Date | What it brought |
| --- | --- | --- |
| `71066cf` | Dec 21 | Out-of-network case, letter tab, tour, summary card |
| `16a49cf` | Dec 21 | First version of these notes |
| `6bce404` | Dec 22 | Fixes from a first review |
| `530521d` | Dec 25 | Fixes from a second review, new pictures |
| `f41910f` | Dec 25 | The rules behind practice bills, the fair target and Spanish, and the first two bug fixes above |
| `3a8fd34` | Dec 25 | Practice bills, planted errors, the fair target and Spanish on screen |
| `09088f6` | Dec 25 | The number, the crossed-out charges and the tick boxes |
| `e54da3d` | Dec 25 | The letter keeps what you typed |
| `4c98e7c` | Dec 25 | These notes, the test that checks them, and new pictures |
| `cd82123` | Dec 25 | The letter and the worksheet ask about high prices too |
| `fe77d26` | Dec 25 | Corrections to these notes |
| The commit that holds this page | Dec 25 | The last three fixes above, and a shorter first screen on phones |

Each one sits on top of the last. No earlier commit was changed.

## How it was made

AI coding assistants wrote this version under one developer's direction. Mistral Vibe built the December 21 features, Claude Opus reviewed them, and Gemini drafted the early documentation and a first polish. Claude Opus 5.6 then built the practice bill, the planted errors, the fair target, the number at the top, the Spanish workbench, their tests and these notes.

The app itself calls no model. Every flag is a fixed rule and every figure is whole-cent arithmetic over invented bills.
