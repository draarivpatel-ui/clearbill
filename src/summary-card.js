// Shareable audit summary card. Pure deterministic functions: the same
// fictional snapshot and audit report always produce byte-identical
// Markdown and JSON card text for downloading or sharing.
import { LOCALITIES, RULESET, caseInfo } from './data.js';
import { serviceDays, usd } from './engine.js';
import { canonical } from './exchange.js';

export const SUMMARY_SCHEMA = 'clearbill-summary-card-v1';
export const SUMMARY_DISCLAIMER = 'Educational summary generated from fictional data. Not legal, medical or billing advice. A flag is a question to ask, not a determination.';

const TOTAL_FIELDS = Object.freeze([
  ['billed', 'Billed charges'], ['adjustment', 'Contract adjustment'],
  ['allowed', 'Allowed by this plan or biller'], ['insurer', 'Plan paid'],
  ['deductible', 'Deductible'], ['coinsurance', 'Coinsurance'],
  ['copay', 'Copay'], ['patient', 'Patient responsibility'],
]);

export function summaryCard(snapshot, report) {
  const info = caseInfo(snapshot);
  return {
    schema: SUMMARY_SCHEMA,
    ruleVersion: RULESET,
    educational: true,
    disclaimer: SUMMARY_DISCLAIMER,
    case: {
      id: snapshot.id,
      name: info.name,
      detail: info.detail,
      setting: info.setting,
      coverage: info.coverage,
      serviceDate: serviceDays(snapshot).join(', ') || 'none',
      locality: LOCALITIES[snapshot.locality].name,
    },
    reviewCount: report.reviewCount,
    findings: report.findings.map(item => ({
      kind: item.kind,
      level: item.level,
      title: item.title,
      detail: item.detail,
      lineIds: [...item.lineIds],
      source: item.source,
    })),
    balances: report.balances.map(row => ({
      key: row.key,
      label: row.label,
      computedCents: row.computed,
      reportedCents: row.reported,
      matches: row.matches,
    })),
    totals: Object.fromEntries(TOTAL_FIELDS.map(([key]) => [key, snapshot.totals[key]])),
  };
}

export function summaryJson(snapshot, report) {
  return `${canonical(summaryCard(snapshot, report))}\n`;
}

export function summaryMarkdown(snapshot, report) {
  const card = summaryCard(snapshot, report);
  const matched = card.balances.filter(row => row.matches).length;
  const lines = [
    '# ClearBill audit summary card',
    '',
    `Fictional scenario: **${card.case.name}** (${card.case.id}) - ${card.case.setting}, ${card.case.coverage}`,
    `Service date: ${card.case.serviceDate} - Medicare locality: ${card.case.locality}`,
    `Ruleset: ${card.ruleVersion} - Review flags: ${card.reviewCount} - Balance checks: ${matched} of ${card.balances.length} match`,
    '',
    '## Questions to ask the billing office',
    '',
  ];
  if (card.findings.length) {
    card.findings.forEach((item, index) => {
      const ids = item.lineIds.map(id => id.replace('line-', 'L')).join(', ');
      lines.push(`${index + 1}. **${item.title}** (${item.level})${ids ? ` - lines ${ids}` : ''}`);
      lines.push(`   ${item.detail}`);
    });
  } else {
    lines.push('No flags in this fictional example. Zero flags does not prove a bill correct.');
  }
  lines.push('', '## Bill totals', '', '| Field | Amount |', '| --- | --- |');
  for (const [key, label] of TOTAL_FIELDS) lines.push(`| ${label} | ${usd(card.totals[key])} |`);
  lines.push('', '## Balance checks', '', '| Check | Computed | Reported | Result |', '| --- | --- | --- | --- |');
  for (const row of card.balances) {
    lines.push(`| ${row.label} | ${usd(row.computedCents)} | ${usd(row.reportedCents)} | ${row.matches ? 'matches' : 'MISMATCH'} |`);
  }
  lines.push('', SUMMARY_DISCLAIMER, '');
  return lines.join('\n');
}
