// Dispute and itemized-bill request letter builder. Pure deterministic
// functions: the same fictional snapshot and audit report always produce
// byte-identical letter text, populated from the flagged line items.
import { CATALOG, ENTITY } from './data.js';
import { usd } from './engine.js';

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

export function buildLetter(snapshot, report) {
  const lines = [
    '[Your name]',
    '[Your mailing address]',
    '[Today\'s date]',
    '',
    'Billing Office',
    `Re: Itemized bill for service date ${snapshot.lines[0].day} - request for an itemized statement and billing review`,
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
  ];
  if (report.findings.length) {
    lines.push('Questions about specific charges flagged on this bill:');
    report.findings.forEach((item, index) => {
      const ids = item.lineIds.map(lineLabel).join(', ');
      const request = FINDING_REQUEST[item.kind] || 'Please review this charge and provide supporting documentation.';
      lines.push(`${index + 1}. ${item.title}${ids ? ` (lines ${ids})` : ''}: ${request}`);
      const byId = new Map(snapshot.lines.map(line => [line.id, line]));
      for (const id of item.lineIds) {
        const line = byId.get(id);
        if (line) lines.push(lineRow(line));
      }
    });
    lines.push('');
  } else {
    lines.push(
      'No line was flagged by the fictional audit screens. Please confirm the itemized',
      'bill matches my visit records and send written confirmation of the balance.',
      '',
    );
  }
  const matched = report.balances.filter(row => row.matches).length;
  lines.push(
    `Bill totals as shown: billed ${usd(snapshot.totals.billed)}, plan paid ${usd(snapshot.totals.insurer)},`,
    `patient responsibility ${usd(snapshot.totals.patient)}. ${matched} of ${report.balances.length} balance checks match.`,
    '',
    'Please also send:',
    '- the documentation supporting each questioned line,',
    '- a corrected itemized statement if any total does not reconcile,',
    '- the written financial assistance policy, eligibility criteria and application.',
    '',
    'Sincerely,',
    '[Your name]',
    '[Account number]',
    '',
  );
  return lines.join('\n');
}
