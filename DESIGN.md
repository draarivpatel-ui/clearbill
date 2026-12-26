---
name: ClearBill
description: A document examination desk for auditing fictional medical bills
colors:
  oat-desk: "#f1eee6"
  oat-dim: "#eae4d6"
  paper: "#fffdf7"
  paper-dim: "#f7f3e9"
  ink: "#24241f"
  ink-raise: "#35352e"
  muted-graphite: "#5d5a51"
  rule-tan: "#d8d0c3"
  brick: "#9b3c28"
  brick-light: "#d07a60"
  flag-tint: "#f4e6df"
  forest: "#296050"
  on-ink-soft: "#b7b1a2"
  forest-tint: "#e5efe9"
  cobalt: "#2c4f8a"
  cobalt-tint: "#e8edf5"
  amber: "#85560c"
  amber-solid: "#b7801f"
  amber-tint: "#f8eed8"
  print-ink: "#000000"
  print-stock: "#ffffff"
typography:
  display:
    fontFamily: "Georgia, 'Times New Roman', serif"
    fontSize: "clamp(2.25rem, 3.2vw + 1rem, 3.25rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Georgia, 'Times New Roman', serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "'Avenir Next', Avenir, 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "'Avenir Next', Avenir, 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "11.5px"
    fontWeight: 700
    letterSpacing: "0.13em"
  data:
    fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace"
    fontSize: "0.92em"
    fontWeight: 400
  evidence:
    fontSize: "14px"
  control:
    fontSize: "13px"
  note:
    fontSize: "12.5px"
  disclaimer:
    fontSize: "13.5px"
  worksheet-title:
    fontSize: "27px"
  mobile-display:
    fontSize: "clamp(1.9rem, 8.5vw, 2.6rem)"
  money-headline:
    fontSize: "72px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.035em"
  mobile-money-headline:
    fontSize: "60px"
  money-panel:
    fontSize: "32px"
  money-strip:
    fontSize: "27px"
  mobile-money-strip:
    fontSize: "24px"
  dialog-title:
    fontSize: "24px"
  result-title:
    fontSize: "17px"
rounded:
  sm: "3px"
  indicator: "999px"
spacing:
  rail: "235px"
  gap-desk: "36px"
  pad-region: "34px 36px 56px"
  pad-paper: "42px 48px 50px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "9px 16px"
  button-ghost:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "9px 16px"
  nav-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink-soft}"
    padding: "20px 2px 18px"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 10px"
---

# Design System: ClearBill

## Overview

**Creative North Star: "The Document Examination Desk"**

ClearBill is a workbench, not a brochure. The screen reads as a desk where a learner has spread out papers: a pale oat desk surface, a sheet of ruled receipt paper under examination, and a margin of numbered findings beside it. Everything on the desk is a document or a rule, so depth comes from paper tone and ink rules rather than cards, shadows or chrome.

The palette is editorial and warm: ink black, ledger tan, a brick red reserved for flags and attention, and a forest green reserved for verified, linked or clean states. Type pairs a Georgia document voice (case titles, finding numbers, totals) with a humanist sans for interface furniture. The only ornaments are the ones a real bill would carry: ruled lines, alternating paper tones, a double-ruled total, a torn lower edge and the drawn receipt mark.

**Key Characteristics:**

- Paper surfaces and ink rules instead of cards; depth is tonal, never decorative.
- One red pen: brick marks flags, the money they add up to, the fiction warning and focus, nothing else.
- One number leads: the amount to question is the largest thing on the page, and it answers every tick and every keystroke.
- Numbers are evidence: tabular numerals everywhere a figure can be checked.
- The receipt is the hero object; the rest of the page is furniture that stays quiet.

## Colors

The palette is a small desk set: two paper tones, one ink, one rule color, and three working accents with strict jobs.

### Primary

- **Brick** (#9b3c28): the examiner's red pen. Flagged lines, the fiction warning, finding indices, primary hover, focus accents and text selection. Its rarity is the point.
- **Ink** (#24241f): body text, the dark masthead, total rules, primary buttons. The desk's printing ink.

### Secondary

- **Forest** (#296050): links, the clean-bill state, readiness indicators, the fair target. Anything verified or affirmative.
- **Amber** (#b7801f fill, #85560c text): a price above the chosen benchmark, everywhere it shows: the bar, the tick box, the stroke through the charge. Also the sliding-scale tier, the tour outline and open questions in the AI Lab. Amber says "high", never "wrong".

### Neutral

- **Pale Oat** (#f1eee6): the desk surface under everything.
- **Oat Dim** (#eae4d6): the safety strip, so it separates from both masthead and desk.
- **Paper** (#fffdf7): every document surface (receipt, worksheet, share panel, inputs).
- **Paper Dim** (#f7f3e9): alternating ledger rows, readonly fields, the worksheet summary box.
- **Rule Tan** (#d8d0c3): all hairline rules and borders.
- **Muted Graphite** (#5d5a51): secondary text, labels, meta rows.
- **On-Ink Soft** (#b7b1a2) and **Brick Light** (#d07a60): inactive nav text and the active-view rule on the dark masthead only.
- **Flag Tint** (#f4e6df): the row highlight for a line tied to a finding.
- **Print Ink** (#000000) and **Print Stock** (#ffffff): print-only colors for home and office printers, never the on-screen palette.

### Named Rules

**The One Red Pen Rule.** Brick appears only where the examiner would mark: flags, warnings, the active line under scrutiny, focus. Never as background, brand color or decoration. The one large use is the money headline, because that figure is what the red pen adds up to. It turns forest the moment there is nothing to question.
**The Three Places Rule.** Every billed cent is flagged (brick), above the benchmark (amber) or in the fair target (forest). The bar, its key, the ledger strokes and the simulator use the same three colors in the same order, and the words are always beside them.
**The Two Papers Rule.** Surfaces are Paper or Paper Dim, alternating. No third surface color and no white that is not paper.

## Typography

**Display Font:** Georgia (Times New Roman fallback)
**Body Font:** Avenir Next (Avenir, Segoe UI, Helvetica Neue, Helvetica, Arial)
**Label/Mono Font:** system mono stack, only for procedure codes

**Character:** Georgia carries the documents being examined; the humanist sans carries the furniture around them. Codes get a real mono because they are data.

### Hierarchy

- **Display** (400, clamp 2.25rem to 3.25rem, 1.06, -0.015em): case titles and the Medicare reference heading. Largest 52px.
- **Title** (700, 19-20px, 1.2): document headings: Itemized bill, Audit findings, section heads. 24px in the What's new dialog, 17px for the charity care result.
- **Money** (700, body face, lining tabular figures): 72px for the amount to question, 27px for the same figure in the strip and for estimated savings, 32px for the poverty guideline percent. On phones 60px and 24px. Never Georgia, whose old-style figures are hard to compare.
- **Body** (400, 16px, 1.55): findings text, controls, rail notes. Measures stay under about 62ch in prose.
- **Label** (700, 11.5-13px, 0.12-0.16em tracking, uppercase): rail heading, field labels, table heads, finding tags.
- **Data** (400, 0.92em mono, tabular): procedure codes; `font-variant-numeric: tabular-nums` on every money, meta and index figure.

### Named Rules

**The Document Voice Rule.** Georgia is only for content that belongs to the paper under review (titles, indices, computed totals). Interface furniture never sets Georgia.

## Layout

A horizontal dark masthead (brand left, the six views and the EN and ES switch right) sits above a slim fiction-warning strip and one row of actions. Below, the desk is an asymmetric grid: a 235px case rail on the left separated by a vertical rule, and a work region holding a full-width case header (Georgia title, a ruled metadata row, then the money headline and its bar) over a two-column audit grid of roughly 8:5, receipt wider than findings. The fair target sits under it as two sheets in the same 8:5 split. A practice bill adds the composer between the header and the grid.

At or below 1080px the rail folds to the top as a compact strip: the four cases two by two (the selected one ruled in ink) with the practice bill across the full width, then the locality select and offline status on one line. A practice bill has wider rows, so its grid also stacks from 1081px to 1220px and from 980px down. At 900px the audit grid stacks so the receipt gets the full measure, the findings follow in two columns, and a jump button brings them into reach before the ledger. At 560px the case cells shorten, the findings return to one column, each ledger row becomes a receipt line (service and code on top, then units, charge and reference side by side under `data-label` pseudo labels) and padding tightens. Printing with `body[data-print="worksheet"]` removes all furniture and leaves the worksheet sheet alone on a Letter page.

Anything the page scrolls to lands 64px below the top edge, clear of the money strip.

## Motion

Motion shows cause and effect, and nothing moves on its own. The headline rolls to its new figure in 520ms while the bar and the simulator re-cut in 480ms. A tick draws or lifts one stroke in 260ms, and opening a case runs the strokes down the bill once. A caught error lands its stamp in 260ms. The change beside the headline shows for 2.6 seconds in space kept for it, so no layout shifts. Under reduced motion every one of these is instant.

## Elevation & Depth

Flat by default. Depth is paper on oat plus one hairline at a time; the worksheet and the AI Lab letter get the system's only page shadow, a low diffuse lift (`0 2px 6px rgba(36,36,31,.07), 0 12px 26px rgba(36,36,31,.05)`) because they are pages resting on the desk. The tour card floats above a dimmed page and is the one other surface with a shadow. The receipt signals paper by tone, a single border and a torn lower edge drawn with a conic-gradient mask, not by a shadow.

### Named Rules

**The Flat-By-Default Rule.** No shadow anywhere except those sheets and the tour card. If a surface needs separation, reach for a rule or a tone step first.

## Shapes

Corners are nearly square: 3px on buttons, inputs, chips and the segmented control; 0-1px on documents and panels. The recurring silhouettes are the torn receipt edge and the double-ruled ledger total. Pills appear only as the finding-count badge.

## Components

### Buttons

- **Shape:** nearly square (3px radius).
- **Primary:** ink fill, paper text, 1px ink border; hover turns the ink brick.
- **Ghost:** paper fill, ink border and text; hover inverts to ink fill.
- **Segmented:** joined buttons sharing an ink border, the pressed segment filled ink.

### Inputs / Fields

- **Style:** paper fill, 1px rule-tan border, 3px radius, small-caps label above.
- **Focus:** ink border plus the ink focus-visible outline; brick caret.
- **Selects:** native-looking but chrome-free; the chevron is drawn with gradients because the CSP forbids data URIs.
- **Drawers:** `details` summaries drop the browser triangle for a drawn ink chevron that turns a quarter on open (180ms ease-out, zeroed under reduced motion).
- **Readonly:** paper-dim fill, muted text.

### Navigation

- **Masthead:** dark ink bar. Brand is the drawn receipt mark plus a Georgia wordmark. Nav buttons are uppercase small labels, soft oat at rest; the pressed view carries a light brick inset rule. Wraps to a second line under 560px.

- **Language switch.** EN and ES at the end of the masthead, soft oat at rest, the current one underlined in light brick. One press changes every word on the workbench and no figure.
- **Action row.** One filled button, **Plant a billing error**. Everything beside it is an underlined text button until pointed at.

### Case rail

- Entries are ledger lines: a tabular Georgia index, a name, a small detail line, separated by hairlines on the rail. Selected lifts to paper with a brick index. On narrow screens they become wrapped chips.

### The receipt

- Paper sheet with a 2px ink rule under its head, small-caps column heads over a single ink rule, hairline row rules, alternating paper-dim rows, right-aligned tabular money, mono codes, a flag-tint highlight for lines under scrutiny, a torn conic-mask bottom edge, and a double-ruled settlement total.
- **Linked lines.** Pointing at or focusing a finding draws a 1px brick hairline inside each bill line it cites (an inset shadow, so nothing moves); pointing at a bill line does the same in reverse and turns the citing findings' titles brick. This is the examiner's pen tracing evidence, so brick is earned.

### Money headline and strip

- The amount to question, brick at 72px, with "to question of" the billed total beside it. Under it the whole bill is one 22px bar cut into fair target, above the benchmark and flagged, with a key that repeats every figure in words.
- Once the headline scrolls away, a 50px paper strip fixed to the top carries the same figure, change and bar. It never takes a click. It is hidden in print.

### The red pen

- Every charge with money in question has a 20px tick box in the left margin inside a 44px target, in the color of its reason. The charge is crossed out with a 2px stroke, and the fair target sits under it in forest.
- A tick means the letter asks about that charge, flagged or only priced high. Unticking lifts the stroke, and the finding behind it goes muted with a line saying it is left out of the letter. A charge nobody questions has no box, and a clean bill has no box column at all.
- In forced colors the stroke becomes a real line-through.

### Practice bill composer

- A paper sheet under a 2px ink rule: four planting buttons, the result, then the next blank line of the receipt on paper-dim. Units and charges are edited in place on the ledger. **Edit** opens the other fields under the row on a fixed column grid, so nothing above it moves.
- **The stamp.** "Caught" in a 2px brick border, uppercase, turned 3 degrees, followed by the name of the flag. It appears only when a planted error has really raised one.

### Fair target and charity care

- Left sheet: the benchmark as a segmented control, then a ledger from billed to fair target. Each row carries the amount and a bar placed where that money sits in the bill, so the bars meet end to end. The fair target closes under the double ink rule.
- Right sheet: a household stepper, region, income as a field and a slider, the percent of the poverty guideline, and a three-part scale with a pointer. The scale marks 200% and 400% in dollars for that household. The tier is named in words, never by color alone.

### What's new

- A native dialog: before, now and a **Try it** button on every row, then live checks that run in the visitor's own browser. On phones each row becomes a small block with its labels written in.

### Findings

- A numbered order of evidence under a 2px ink rule: brick Georgia indices, body text, a small-caps brick tag, muted rule references, hairline separators. The clean state is a forest line between two rules.
- The count badge stays muted at zero and takes the flag tint with a brick figure when there is something to review.

### AI reasoning lab (scoped to `#reasoning-panel`)

- **Semantic tones.** The lab alone adds cobalt (#2c4f8a) for modeled or reference values: the protection outcome code, a typical markup band, the projected patient share. Amber here marks open questions: UNKNOWN answers, elevated bands, moderate confidence, review-flag counts. Brick keeps flags and outliers; forest keeps YES answers, removals and verified digests. Each tone has a tint and a line color for pills.
- **Pills.** 3px corners, tinted paper fill, uppercase 10.5px tracked text. They carry YES, NO and UNKNOWN answers, markup bands, confidence scores and per-stage counts. The sentence they summarize always stays beside them in full.
- **Summary strip.** One paper sheet under a 2px ink rule, ruled into four cells, each with a 3px tone rule on top. Figures use the body face with lining tabular numerals because Georgia's old-style figures are hard to scan in a row of money.
- **Trace timeline.** Four numbered Georgia nodes on a hairline rail, each stage a paper sheet with a collapsible evidence list. Benchmark rows carry a markup gauge with a 1x reference tick.
- **Simulator.** Controls and the projected patient share callout on the left, the waterfall on the right; one column below 1180px. Range inputs have a forest fill track and a paper thumb that rings on hover and focus. The waterfall measures its container and switches to labels above bars under 520px so chart text never shrinks below its set size.
- **Letter.** Its drawer opens under a 2px ink rule with a Georgia section-weight summary, because the letter is the lab's deliverable, not a footnote. A Georgia sheet under a double ink rule with the system's worksheet shadow, because it is a page resting on the desk. `body[data-print="letter"]` prints the letter and its SHA-256 line alone.

## Do's and Don'ts

### Do:

- **Do** set money, meta and index figures with `font-variant-numeric: tabular-nums`.
- **Do** keep the words "to question" beside the headline figure. It is never called a saving on its own.
- **Do** separate surfaces with 1px rule-tan lines, and close totals with a 3px double ink rule.
- **Do** keep brick for flags and focus; keep forest for links and clean or ready states.
- **Do** keep labels in the uppercase tracked label style; headings stay Georgia.

### Don't:

- **Don't** introduce cards, nested panels, gradients or decorative shadows; the desk is flat.
- **Don't** add kickers, eyebrows or taglines; the title stands alone.
- **Don't** use the receipt mark, zigzag edge or double rule on anything that is not a document.
- **Don't** set interface text in Georgia or document figures without tabular numerals.
