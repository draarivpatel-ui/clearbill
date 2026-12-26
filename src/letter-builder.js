// Dispute and itemized-bill request letter builder. Pure deterministic
// functions: the same fictional snapshot and audit report always produce
// byte-identical letter text, populated from the charges the reader is asking about.
import { CATALOG, ENTITY } from './data.js';
import { serviceDays, usd } from './engine.js';
import { percentText } from './fair-target.js';

export const LETTER_SCHEMA = 'clearbill-letter-v1';
export const LETTER_DISCLAIMER = 'Educational template generated from fictional data - not legal, medical or billing advice.';

const lineLabel = id => id.replace('line-', 'L');

// Letter-appropriate phrasing for each finding kind. Each addresses the
// billing office directly as a request or question, never as internal
// advice to the patient (e.g. "ask the plan whether...").
const FINDING_REQUEST = Object.freeze({
  'exact-duplicate': 'Please identify the distinct service, clinician or repeat-test justification for each repeated charge, or correct the duplicate.',
  'near-duplicate': 'Please explain the difference between these similar same-day charges and confirm what was actually performed.',
  'ptp-no-exception': 'Please confirm whether this component service was already included in the paired procedure, and provide the documentation supporting separate billing.',
  'ptp-modifier-unverified': 'Please provide the documentation supporting the distinct-service modifier used for this paired charge.',
  'ptp-pair-review': 'Please confirm whether this component was already included in the paired service, and provide documentation if it was billed separately.',
  'ptp-documented-review': 'Please confirm the applicability of the modifier and documentation shown for this paired charge.',
  'mue-units': 'Please explain the units billed above the published reference limit for this service.',
  'gfe-threshold': 'Please review this bill against the written good faith estimate provided before care and explain the difference.',
  'gfe-context': 'Please review the timing and prerequisites for disputing this bill against its written estimate.',
  'out-of-network': 'This charge was billed by an out-of-network provider. Please provide the in-network rate in writing, confirm my patient responsibility is limited to in-network cost-sharing, and explain how federal No Surprises Act protections apply to this balance.',
  'math-patient-total': 'Please correct the patient responsibility total so it reconciles with the cost-sharing amounts shown.',
  'math-line-total': 'Please correct the billed total so it equals the sum of the line charges.',
  'math-allowed-total': 'Please correct the allowed amount so it equals billed charges minus the adjustment.',
  'math-payer-total': 'Please correct the totals so the plan payment plus patient share equals the allowed amount.',
});

function lineRow(line) {
  const modifiers = line.modifiers.length ? `-${line.modifiers.join('-')}` : '';
  return `   - ${lineLabel(line.id)} / ${line.code}${modifiers} / ${CATALOG[line.code].name} / ${ENTITY[line.entity]} / ${usd(line.billed)}`;
}

function subject(snapshot) {
  const days = serviceDays(snapshot);
  if (!days.length) return 'Itemized bill';
  const listed = days.length === 1 ? days[0] : `${days.slice(0, -1).join(', ')} and ${days.at(-1)}`;
  return `Itemized bill for service ${days.length === 1 ? 'date' : 'dates'} ${listed}`;
}

const TIER_REQUEST = Object.freeze({
  full: ['Please send the written financial assistance policy and its application, and review this',
    'account for full charity care under that policy.'],
  sliding: ['Please send the written financial assistance policy and its application, and review this',
    'account for a sliding-scale discount under that policy.'],
  negotiate: ['Please send the written financial assistance policy and tell me about any discount it',
    'offers at this income. The itemized fair target below is my starting point for a corrected bill.'],
});
const TARGET_REASON = Object.freeze({
  duplicate: 'repeated charge', unbundled: 'already in its paired code', units: 'units above the reference',
  estimate: 'above the written estimate', network: 'out-of-network, repriced to the benchmark', kept: 'kept as billed',
});

function targetReason(row, percent) {
  if (row.reason) return TARGET_REASON[row.reason];
  if (row.basis === 'facility') return 'hospital facility fee, no clinician rate';
  if (row.basis === 'unlisted') return 'no rate in this schedule, kept as billed';
  return row.above > 0 ? `${percent}% of the ${usd(row.rate)} Medicare rate` : `already within ${percent}% of Medicare`;
}

// The optional request a reader can switch on: the household's exact share of the 2026 federal poverty guideline and
// the fair target for every line. Plain text, so the page can add, refresh or remove it without touching other edits.
export function assistanceBlock({ tier, target }) {
  const people = tier.size === 1 ? '1 person' : `${tier.size} people`;
  const percent = `${tier.justOver ? 'just over ' : ''}${percentText(tier)}`;
  const lines = [
    'Financial assistance request:',
    `My household has ${people} and an annual income of ${usd(tier.income)}, which is ${percent} of the`,
    `2026 federal poverty guideline for that household size (${usd(tier.guideline)}).`,
    ...TIER_REQUEST[tier.tier],
    '',
  ];
  if (target.rows.length) {
    lines.push(`Itemized fair target at ${target.percent}% of the Medicare clinician rate, where one applies:`);
    for (const row of target.rows) {
      const units = row.units === 1 ? '' : ` x ${row.units}`;
      lines.push(`   - ${lineLabel(row.id)} / ${row.code}${units} / billed ${usd(row.billed)} / target ${usd(row.target)} (${targetReason(row, target.percent)})`);
    }
    lines.push(
      `Billed total ${usd(target.billed)}. Flagged charges ${usd(target.flagged)}. Above the benchmark ${usd(target.above)}.`,
      `Fair target total ${usd(target.target)}. Estimated disputable savings ${usd(target.savings)}.`,
      'These amounts are a starting point for review, measured on billed charges. They are not a',
      'finding that any charge is wrong.',
      '',
    );
  }
  // Ends with a blank line, so the letter with the block removed is the letter without it.
  return `${lines.join('\n')}\n`;
}

const CLOSING = 'Sincerely,';
const paragraph = (...lines) => `${lines.join('\n')}\n`;

// No rule flags a high price on its own, so it is asked about as a price and never called an error.
function priceLines(byId, { percent, rows }) {
  const high = rows.filter(row => row.above > 0);
  if (!high.length) return [];
  return [
    `Questions about price, for charges above ${percent}% of the Medicare clinician rate:`,
    'That rate is a public reference, not a limit on what you may charge. Please explain how each',
    'price below was set, and tell me whether a lower rate applies.',
    ...high.map(row => `${lineRow(byId.get(row.id))} / Medicare rate ${usd(row.rate * row.units)}${row.units > 1 ? ` for ${row.units} units` : ''}`),
    '',
  ];
}

function questionLines(snapshot, report, target) {
  const byId = new Map(snapshot.lines.map(line => [line.id, line]));
  const questions = target ? target.questions : report.findings;
  const prices = target ? priceLines(byId, target) : [];
  if (!questions.length && !prices.length) {
    return report.findings.length
      ? ['I have no question about a specific charge. Please confirm the itemized bill matches',
        'my visit records and send written confirmation of the balance.', '']
      : ['No line was flagged by the fictional audit screens. Please confirm the itemized',
        'bill matches my visit records and send written confirmation of the balance.', ''];
  }
  if (!questions.length) return prices;
  const lines = ['Questions about specific charges flagged on this bill:'];
  questions.forEach((item, index) => {
    // A charge the reader accepts is never named, even when others in the same finding are still asked about.
    const asked = item.lineIds.filter(id => !target?.accepted.has(id));
    const ids = asked.map(lineLabel).join(', ');
    const request = FINDING_REQUEST[item.kind] || 'Please review this charge and provide supporting documentation.';
    lines.push(`${index + 1}. ${item.title}${ids ? ` (lines ${ids})` : ''}: ${request}`);
    for (const id of asked) if (byId.has(id)) lines.push(lineRow(byId.get(id)));
  });
  return [...lines, '', ...prices];
}

// The letter in the order it reads, one entry for each part that can change on its own when the bill does.
// `target` is the fair target with the reader's own ticks. Every charge still ticked is asked about, whether a rule flagged
// it or its price is above the benchmark, and a charge they accepted is not. Without it the letter covers the flags alone.
export function letterParts(snapshot, report, assistance = null, target = null) {
  const matched = report.balances.filter(row => row.matches).length;
  return {
    address: paragraph('[Your name]', '[Your mailing address]', '[Today\'s date]', '', 'Billing Office'),
    subject: paragraph(`Re: ${subject(snapshot)} - request for an itemized statement and billing review`),
    opening: paragraph(
      '',
      'Dear Billing Office,',
      '',
      'I am reviewing the bill for the visit above. Please treat this letter as a request',
      'for review and documentation, not as a refusal to pay a correct balance.',
      '',
      'Itemized bill request:',
      '1. Please send a complete itemized statement listing every service, procedure code,',
      '   biller and charge for this visit, along with the explanation of benefits.',
      '',
    ),
    questions: paragraph(...questionLines(snapshot, report, target)),
    totals: paragraph(
      `Bill totals as shown: billed ${usd(snapshot.totals.billed)}, plan paid ${usd(snapshot.totals.insurer)},`,
      `patient responsibility ${usd(snapshot.totals.patient)}. ${matched} of ${report.balances.length} balance checks match.`,
    ),
    enclosures: paragraph(
      '',
      'Please also send:',
      '- the documentation supporting each questioned line,',
      '- a corrected itemized statement if any total does not reconcile,',
      '- the written financial assistance policy, eligibility criteria and application.',
      '',
    ),
    assistance: assistance ? assistanceBlock(assistance) : '',
    closing: paragraph(CLOSING, '[Your name]', '[Account number]'),
  };
}

export const joinParts = parts => Object.values(parts).join('');
export const buildLetter = (...from) => joinParts(letterParts(...from));

// Add, refresh or remove one part inside a letter the reader may have edited. `previous` is the part as the page wrote it
// and `next` the one to put there; an empty string means none. Null means their edits touched that part, so it stays.
export function swapPart(text, previous, next) {
  if (previous) return text.includes(previous) ? text.replace(previous, () => next) : null;
  const at = text.lastIndexOf(CLOSING);
  return at < 0 ? `${text.trimEnd()}\n\n${next}` : text.slice(0, at) + next + text.slice(at);
}

// Bring an edited letter up to date. Every part the reader left alone catches up and the rest stays theirs. `kept` names
// the parts they rewrote that are now behind, and `parts` remembers those as last written, so they stay known as behind.
export function carryEdits(text, before, after) {
  const parts = { ...after };
  const kept = [];
  for (const name of Object.keys(after)) {
    if (before[name] === after[name]) continue;
    const next = swapPart(text, before[name], after[name]);
    if (next === null) {
      kept.push(name);
      parts[name] = before[name];
    } else text = next;
  }
  return { text, parts, kept };
}
