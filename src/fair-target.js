// Fair target and charity care. Pure integer-cent math over a bill and its audit report: every billed cent ends up in
// exactly one of three places (questioned by a flag, above the chosen Medicare benchmark, or the fair target).
// These are figures to negotiate from, never a hospital price, a plan allowance or a statement of what anyone owes.
import { CATALOG } from './data.js';
import { screenFpl } from './engine.js';

export const TARGETS = Object.freeze([150, 200, 250]);
export const DEFAULT_TARGET = 200;
export const MAX_HOUSEHOLD = 8;

const scale = (amount, part, of) => Number((BigInt(amount) * BigInt(part) * 2n + BigInt(of)) / (BigInt(of) * 2n));
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);

// `kept` holds the ids of lines the reader has unticked: charges they accept as billed. The audit does not change, only
// what is asked for, and each line moves the total by its own amount alone.
export function fairTarget(snapshot, report, percent = DEFAULT_TARGET, kept = new Set()) {
  if (!TARGETS.includes(percent)) throw new RangeError('Choose 150, 200 or 250 percent of Medicare.');
  const rows = snapshot.lines.map((line, index) => {
    const { unitCents, lineCents, comparisonOnly } = report.references[index];
    const rate = comparisonOnly ? null : unitCents;
    return {
      id: line.id, code: line.code, units: line.units, billed: line.billed, open: line.billed, openUnits: line.units, flagged: 0, reason: null,
      rate, basis: comparisonOnly ? 'facility' : rate === null ? 'unlisted' : 'benchmark',
      // How many times the Medicare clinician rate was charged, in tenths. Only where the two are comparable.
      multipleTenths: rate ? Math.round((line.billed * 10) / lineCents) : null,
    };
  });
  const byId = new Map(rows.map(row => [row.id, row]));
  // Which lines each finding put money on, so a finding whose money is all accepted can leave the letter.
  const holders = new Map();
  const reviewed = kinds => report.findings.filter(item => item.level === 'review' && kinds.includes(item.kind)).map(item => {
    const scope = item.lineIds.map(id => byId.get(id));
    const question = (row, amount, reason, units = row.openUnits) => {
      if (amount > 0) {
        row.flagged += amount;
        row.open -= amount;
        row.reason ??= reason;
        holders.set(item, [...(holders.get(item) ?? []), row.id]);
      }
      row.openUnits -= units;
    };
    return { scope, question };
  });

  // A repeated charge keeps its first copy. An unbundled pair keeps its first code.
  for (const { scope: [, ...copies], question } of reviewed(['exact-duplicate'])) for (const row of copies) question(row, row.open, 'duplicate');
  for (const { scope, question } of reviewed(['ptp-pair-review', 'ptp-no-exception', 'ptp-modifier-unverified'])) question(scope.at(-1), scope.at(-1).open, 'unbundled');
  // Units over the reference come off the last line first, at that line's own price per unit.
  for (const { scope, question } of reviewed(['mue-units'])) {
    let excess = sum(scope, 'openUnits') - CATALOG[scope[0].code].mue[0];
    for (const row of [...scope].reverse()) {
      if (excess <= 0) break;
      const units = Math.min(excess, row.openUnits);
      if (units > 0) question(row, scale(row.open, units, row.openUnits), 'units', units);
      excess -= units;
    }
  }
  // Whatever part of a self-pay estimate gap is not already questioned above.
  for (const { scope, question } of reviewed(['gfe-threshold'])) {
    let gap = report.estimate.gap - sum(scope, 'flagged');
    for (const row of [...scope].reverse()) {
      if (gap <= 0) break;
      const amount = Math.min(gap, row.open);
      question(row, amount, 'estimate', 0);
      gap -= amount;
    }
  }
  const cap = row => (row.rate === null ? row.open : scale(row.rate * row.openUnits, percent, 100));
  for (const { scope: [row], question } of reviewed(['out-of-network'])) question(row, Math.max(0, row.open - cap(row)), 'network', 0);

  // Whether a finding still has a question in it once the accepted lines are left out. Money it put on a line still ticked
  // always does. Without any, what is left must still be a repeat, a whole pair or too many units on its own.
  const stands = ({ kind, lineIds }, held) => {
    const open = lineIds.filter(id => !kept.has(id));
    if (open.length === lineIds.length) return true;
    if (held) return held.some(id => !kept.has(id));
    if (kind.endsWith('-duplicate')) return open.length > 1;
    if (kind.startsWith('ptp-')) return open.length > 1 && !kept.has(lineIds.at(-1));
    if (kind === 'mue-units') {
      const lines = open.map(id => byId.get(id));
      return lines.length > 0 && sum(lines, 'units') > CATALOG[lines[0].code].mue[0];
    }
    return open.length > 0;
  };

  const priced = rows.map(({ open, openUnits, ...row }) => {
    const target = Math.min(open, cap({ ...row, open, openUnits }));
    const asked = row.billed - target;
    if (asked > 0 && kept.has(row.id)) return { ...row, flagged: 0, above: 0, target: row.billed, asked, reason: 'kept' };
    return { ...row, above: open - target, target, asked };
  });
  const billed = sum(priced, 'billed');
  const target = sum(priced, 'target');
  const savings = billed - target;
  const patient = snapshot.totals.patient;
  return {
    percent, billed, flagged: sum(priced, 'flagged'), above: sum(priced, 'above'), target, savings,
    // The same share of the patient's own balance, if the plan split the corrected bill the way it split this one.
    patient, patientSavings: billed ? scale(savings, patient, billed) : 0,
    compared: priced.filter(row => row.basis === 'benchmark').length,
    rows: priced,
    // The findings still worth writing about, as the audit wrote them. Leave out the accepted lines when naming theirs.
    questions: report.findings.filter(item => stands(item, holders.get(item))),
    accepted: new Set(kept),
  };
}

const TIERS = Object.freeze({ 'at-or-below-200': 'full', 'at-or-below-400': 'sliding', 'above-400': 'negotiate' });

// Example tiers at 200% and 400% of the 2026 poverty guideline. Every hospital writes its own policy with its own lines.
export function charityTier({ region = 'contiguous', size, income }) {
  if (!Number.isInteger(size) || size < 1 || size > MAX_HOUSEHOLD) throw new RangeError('Choose a household of 1 to 8 people.');
  const { guideline, percentTenths, band } = screenFpl(region, size, income);
  return {
    region, size, income, guideline, percentTenths, tier: TIERS[band], freeCare: guideline * 2, sliding: guideline * 4,
    // One decimal can hide a crossing by a few dollars. Say so instead of printing 200.0% beside the wrong tier.
    justOver: (percentTenths === 2000 && band !== 'at-or-below-200') || (percentTenths === 4000 && band === 'above-400'),
  };
}

export const percentText = ({ percentTenths }) => `${Math.floor(percentTenths / 10)}.${percentTenths % 10}%`;
export const multipleText = tenths => `${Math.floor(tenths / 10)}.${tenths % 10}x`;
