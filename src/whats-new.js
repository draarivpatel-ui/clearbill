// What changed since kickoff, in one dialog: what you could do before, what you can do now, a button that takes you
// there, and checks that run the claims in this browser instead of asking you to trust them.
import { CASES } from './data.js';
import { audit, usd } from './engine.js';
import { createCase } from './fixtures.js';
import { TARGETS, charityTier, fairTarget, percentText } from './fair-target.js';
import { buildLetter } from './letter-builder.js';
import { CLASSIC_ERRORS, cloneBill, findingFor, plantError, removeLine, toSnapshot } from './composer.js';

export const CHANGES = Object.freeze(['bill', 'error', 'fair', 'letter', 'network', 'language']);
const PRESETS = Object.keys(CASES);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Each check exercises the shipped code, so a claim that stops being true turns red here.
export const CHECKS = Object.freeze({
  clone: () => PRESETS.every(id => same(audit(toSnapshot(cloneBill(createCase(id)))), audit(createCase(id)))),
  plant: () => Object.keys(CLASSIC_ERRORS).every(kind => {
    const planted = plantError(cloneBill(createCase('demo-clean')), kind);
    const report = audit(toSnapshot(planted.draft));
    return report.reviewCount === 1 && report.findings[0].kind === CLASSIC_ERRORS[kind] && findingFor(report, planted.draft, planted) === report.findings[0];
  }),
  remove: () => Object.keys(CLASSIC_ERRORS).every(kind => {
    const start = cloneBill(createCase('demo-clean'));
    const { draft } = plantError(start, kind);
    const cleared = draft.lines.filter(line => !start.lines.some(old => old.key === line.key)).reduce((bill, line) => removeLine(bill, line.key), draft);
    return audit(toSnapshot(cleared)).reviewCount === 0;
  }),
  cents: () => PRESETS.every(id => TARGETS.every(percent => {
    const snapshot = createCase(id);
    const { billed, flagged, above, target } = fairTarget(snapshot, audit(snapshot), percent);
    return billed === snapshot.totals.billed && flagged + above + target === billed;
  })),
  fpl: () => percentText(charityTier({ size: 3, income: 4_000_000 })) === '146.4%',
  letter: () => {
    const snapshot = createCase('demo-er');
    const report = audit(snapshot);
    const target = fairTarget(snapshot, report);
    const letter = buildLetter(snapshot, report, { tier: charityTier({ size: 3, income: 4_000_000 }), target });
    return letter.includes('146.4%') && letter.includes(`Fair target total ${usd(target.target)}`) && !buildLetter(snapshot, report).includes('146.4%');
  },
  ask: () => PRESETS.every(id => {
    const snapshot = createCase(id);
    const report = audit(snapshot);
    const all = fairTarget(snapshot, report);
    return all.rows.every(row => fairTarget(snapshot, report, all.percent, new Set([row.id])).savings === all.savings - row.asked);
  }),
  private: () => performance.getEntriesByType('resource').every(entry => new URL(entry.name, location.href).origin === location.origin),
});

export function runChecks(checks = CHECKS) {
  return Object.entries(checks).map(([name, run]) => {
    try { return { name, pass: run() === true }; } catch { return { name, pass: false }; }
  });
}

export function mountWhatsNew(dialog, { node, t, opener, onTry }) {
  let results = null;

  function render() {
    const title = node('h2', t('new.title'));
    title.id = 'whats-new-title';
    title.tabIndex = -1;
    const table = node('table');
    const head = table.createTHead().insertRow();
    const headers = ['new.area', 'new.before', 'new.after'].map(key => t(key));
    for (const text of [...headers, '']) {
      const th = node(text ? 'th' : 'td', text);
      if (text) th.scope = 'col';
      head.append(th);
    }
    const body = table.createTBody();
    for (const name of CHANGES) {
      const row = body.insertRow();
      const area = node('th', t(`new.${name}.area`));
      area.scope = 'row';
      const before = node('td', t(`new.${name}.before`));
      const after = node('td', t(`new.${name}.after`));
      const go = node('td');
      const button = node('button', t('new.try'));
      button.type = 'button';
      button.dataset.try = name;
      button.setAttribute('aria-label', `${t('new.try')}. ${t(`new.${name}.area`)}`);
      button.addEventListener('click', () => {
        dialog.close();
        onTry(name);
      });
      before.dataset.label = headers[1];
      after.dataset.label = headers[2];
      go.append(button);
      row.append(area, before, after, go);
    }
    const actions = node('div', '', 'whats-new-actions');
    const run = node('button', t('new.run'), 'primary');
    const close = node('button', t('new.close'));
    run.type = 'button';
    run.id = 'whats-new-run';
    run.addEventListener('click', () => {
      results = runChecks();
      renderChecks();
    });
    close.type = 'button';
    close.id = 'whats-new-close';
    close.addEventListener('click', () => dialog.close());
    actions.append(run, close);
    const checks = node('div', '', 'whats-new-checks');
    checks.id = 'whats-new-checks';
    checks.setAttribute('role', 'status');
    dialog.replaceChildren(title, table, actions, checks);
    renderChecks();
  }

  function renderChecks() {
    const host = dialog.querySelector('#whats-new-checks');
    if (!results) return host.replaceChildren();
    const list = node('ul');
    for (const { name, pass } of results) {
      const item = node('li');
      item.dataset.pass = String(pass);
      item.append(node('span', t(pass ? 'new.pass' : 'new.fail'), 'test-mark'), node('span', t(`check.${name}`)));
      list.append(item);
    }
    const passed = results.filter(row => row.pass).length;
    const summary = node('p', t('new.passed', { passed, total: results.length }));
    summary.dataset.all = String(passed === results.length);
    host.replaceChildren(summary, list);
  }

  opener.addEventListener('click', () => {
    results = null;
    render();
    dialog.showModal();
    dialog.querySelector('#whats-new-title').focus();
  });
  // A click on the backdrop lands on the dialog element itself.
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

  return { repaint() { if (dialog.open) render(); } };
}
