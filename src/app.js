import { CASES, CATALOG, CODE_ORDER, DISTINCT_MODIFIERS, EVIDENCE, LOCALITIES, SOURCES, caseInfo, isCustomId } from './data.js';
import { audit, calculateReference, isSelfPay, parseDollars, screenFpl, serviceDays, usd } from './engine.js';
import { canonical, makeBundle, makeCsv, MAX_BUNDLE_BYTES, openSummary, sealSummary, verifyBundle } from './exchange.js';
import { createCase } from './fixtures.js';
import { mountComposer } from './composer-view.js';
import { multipleText, percentText } from './fair-target.js';
import { mountFairTarget } from './fair-view.js';
import { UI, caseMeta, caseText, codeName, entityName, findingText, localityName, translate } from './i18n.js';
import { carryEdits, joinParts, letterParts } from './letter-builder.js';
import { summaryJson, summaryMarkdown } from './summary-card.js';
import { mountTour } from './tour.js';
import { mountWhatsNew } from './whats-new.js';
import { COPY, worksheetTopics } from './worksheet.js';

const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const state = {
  view: 'audit', language: 'en', sheetLanguage: 'en', snapshot: createCase('demo-er'), report: null, fragment: null,
  build: 0, assistance: false, judged: false,
  // The letter as the page last wrote it: for which bill, at which build, and part by part.
  letter: { id: '', build: -1, parts: {} },
  // Lines of the current case the reader accepts as billed. A practice bill keeps its own, so Undo covers them.
  kept: new Set(),
};
const lab = { api: null, decode: null };
const reasoning = { api: null };
let fair = null;
let composer = null;
let whatsNew = null;
const insuredFields = ['billed', 'adjustment', 'allowed', 'insurer', 'deductible', 'coinsurance', 'copay', 'patient'];

const t = (key, values) => translate(state.language, key, values);
const flags = count => t(count === 1 ? 'flag.one' : 'flag.other');
const keptLines = () => (isCustomId(state.snapshot.id) ? composer.kept() : state.kept);

// A line on screen remembers what it says, so switching language can say it again.
const spoken = new WeakMap();
function say(el, key, values = () => ({})) {
  el.dataset.t = key;
  spoken.set(el, values);
  el.textContent = t(key, values());
}
function hush(el) {
  delete el.dataset.t;
  el.textContent = '';
}
const line = (key, values) => {
  const el = node('p');
  say(el, key, values);
  return el;
};

function node(tag, text = '', className = '') {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function option(value, text) {
  const el = node('option', text);
  el.value = value;
  return el;
}

function link(key, text) {
  const el = node('a', text);
  el.href = SOURCES[key];
  el.target = '_blank';
  el.rel = 'noopener noreferrer';
  return el;
}

function cell(row, label, content, cls) {
  const td = node('td', '', cls);
  td.setAttribute('role', 'cell');
  td.dataset.label = label;
  td.append(content);
  row.append(td);
  return td;
}

function announce(key, values) { say($('announcer'), key, values); }

let judgeSession = null;

function judgeResultItem(id) {
  const report = audit(createCase(id));
  const matched = report.balances.filter(row => row.matches).length;
  const item = node('li');
  const result = node('span');
  say(result, 'judge.result', () => ({ flags: report.reviewCount, matched, total: report.balances.length }));
  item.append(node('strong', caseText(id, state.language).name), result);
  return item;
}

function judgeResults(...ids) {
  const list = node('ul', '', 'judge-proof-results');
  list.append(...ids.map(judgeResultItem));
  return list;
}

function setJudgeDemoActive(active) {
  const button = $('judge-demo-run');
  say(button, active ? 'judge.stop' : 'judge.run');
  button.setAttribute('aria-pressed', String(active));
}

function showJudgeResults() {
  $('judge-demo-proof').replaceChildren(judgeResults('demo-er', 'demo-clean'), line('judge.done'));
}

function cancelJudgeDemo() {
  if (!judgeSession) return;
  judgeSession.cancelled = true;
  judgeSession = null;
  setJudgeDemoActive(false);
  $('judge-demo-proof').replaceChildren(line('judge.stopped'));
}

function judgePause(session, ms) {
  return new Promise(resolve => setTimeout(() => resolve(!session.cancelled), ms));
}

function runJudgeDemo() {
  if (judgeSession) {
    cancelJudgeDemo();
    return;
  }
  const session = { cancelled: false };
  judgeSession = session;
  state.judged = false;
  $('judge-proof-card').hidden = false;
  setJudgeDemoActive(true);
  void (async () => {
    try {
      $('judge-demo-proof').replaceChildren(line('judge.checking'));
      if (!await judgePause(session, 500)) return;
      $('judge-demo-proof').replaceChildren(line('judge.er'), judgeResults('demo-er'));
      if (!await judgePause(session, 500)) return;
      state.judged = true;
      showJudgeResults();
    } catch {
      if (!session.cancelled) {
        $('judge-demo-proof').replaceChildren(line('judge.failed'));
      }
    } finally {
      if (judgeSession === session) {
        judgeSession = null;
        setJudgeDemoActive(false);
      }
    }
  })();
}

const titleFor = view => (view === 'audit' ? 'case-title' : `${view}-title`);

function showView(view, focus = true) {
  state.view = view;
  document.body.dataset.print = view === 'worksheet' ? 'worksheet' : '';
  for (const button of all('[data-view]')) button.setAttribute('aria-pressed', String(button.dataset.view === view));
  for (const panel of all('[data-panel]')) panel.hidden = panel.dataset.panel !== view;
  if (view === 'worksheet') renderWorksheet();
  if (view === 'reference') renderReference();
  if (view === 'letter') renderLetter();
  if (view === 'reasoning') reasoning.api?.update(state.snapshot);
  if (focus) $(titleFor(view)).focus();
}

function selectCase(id, locality, follow = true) {
  state.snapshot = createCase(id, locality);
  state.kept = new Set();
  updateEditLines();
  hush($('edit-status'));
  render({ fresh: true });
  syncReference();
  if (follow) showView('audit');
}

// Point the Reference view at the first line of this bill that has a comparable Medicare rate, if it has one.
function syncReference() {
  const { lines } = state.snapshot;
  const index = state.report.references.findIndex(row => row.lineCents !== null && !row.comparisonOnly);
  if (index < 0) return;
  $('ref-code').value = lines[index].code;
  $('ref-setting').value = lines[index].setting;
  $('ref-component').value = lines[index].modifiers.find(modifier => modifier === '26' || modifier === 'TC') || 'base';
}

function render({ typing = false, fresh = false } = {}) {
  state.build++;
  state.report = audit(state.snapshot);
  $('share-output').hidden = true;
  $('share-link').value = '';
  $('share-key').value = '';
  hush($('export-status'));
  fair.update(state.snapshot, state.report, { kept: keptLines(), fresh });
  paint({ typing, fresh });
  if (state.view === 'worksheet') renderWorksheet();
  if (state.view === 'reference') renderReference();
  if (state.view === 'letter') renderLetter();
}

// Put the current bill and report on screen. `typing` keeps the ledger controls in place while one is being used, and
// `fresh` runs the red pen down a bill that was just opened.
function paint({ typing = false, fresh = false } = {}) {
  const { snapshot, language } = state;
  const custom = isCustomId(snapshot.id);
  const days = serviceDays(snapshot);
  $('locality').value = snapshot.locality;
  for (const button of all('[data-case]')) button.setAttribute('aria-pressed', String(button.dataset.case === snapshot.id));
  $('practice-open').setAttribute('aria-pressed', String(custom));
  $('practice-open').querySelector('.case-detail').textContent = t(composer.started ? 'rail.practiceOpen' : 'rail.practiceNew');
  $('case-title').textContent = custom ? t('rail.practice') : caseText(snapshot.id, language).name;
  $('strip-title').textContent = $('case-title').textContent;
  $('case-meta').replaceChildren(...[...caseMeta(snapshot.id, caseInfo(snapshot), language), localityName(snapshot.locality, language)].map(value => node('span', value)));
  $('bill-id').textContent = `${custom ? t('rail.practice') : snapshot.id} / ${days.join(', ') || t('bill.nodate')}`;
  for (const id of ['composer', 'composer-form', 'composer-undo', 'composer-blank']) $(id).hidden = !custom;
  $('customize-bill').hidden = custom;
  $('edit-details').hidden = custom;
  $('audit-panel').dataset.practice = String(custom);
  if (typing) patchLedger();
  else renderLedger(fresh);
  renderTotals(snapshot);
  renderFindings();
}

const flaggedLines = () => new Set(state.report.findings.flatMap(row => row.level === 'review' ? row.lineIds : []));

function referenceNodes(row, ref) {
  if (ref.lineCents === null) return [t('bill.none')];
  if (ref.comparisonOnly) return [`${usd(ref.lineCents)}*`];
  const multiple = multipleText(Math.round((row.billed * 10) / ref.lineCents));
  const times = node('small', multiple, 'multiple');
  times.title = t('bill.multiple', { multiple });
  return [`${usd(ref.lineCents)} `, times];
}

// The red pen. A charge with money in question is crossed out above its fair target, and its box says whether to ask.
function markLine(row, index) {
  const { asked, target, flagged, reason } = fair.target().rows[index];
  const open = asked > 0 && reason !== 'kept';
  const box = row.querySelector('[data-ask]');
  const label = t('bill.ask', { amount: usd(asked), number: index + 1 });
  box.checked = open;
  box.setAttribute('aria-label', label);
  box.parentElement.title = label;
  box.parentElement.hidden = asked === 0;
  row.dataset.pen = !open ? '' : flagged > 0 ? 'flagged' : 'above';
  row.querySelector('.line-target').replaceChildren(...(open ? [node('span', `${t('fair.target')} `, 'sr-only'), usd(target)] : []));
}

function askAbout(id, open) {
  if (isCustomId(state.snapshot.id)) composer.accept(id, !open);
  else {
    if (open) state.kept.delete(id);
    else state.kept.add(id);
    render({ typing: true });
  }
  announce('meter.now', () => ({ savings: usd(fair.target().savings), billed: usd(fair.target().billed) }));
}

function renderLedger(fresh = false) {
  const { snapshot, language } = state;
  const custom = isCustomId(snapshot.id);
  if (!snapshot.lines.length) {
    $('ledger').replaceChildren(node('p', t('bill.empty'), 'ledger-empty'));
    return;
  }
  // A rebuilt row gives focus back to the same control on the same line.
  const held = document.activeElement?.closest?.('#ledger [data-field]')?.dataset;
  const flagged = flaggedLines();
  const manyDays = serviceDays(snapshot).length > 1;
  const table = node('table');
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', t('bill.table'));
  const tableFields = ['service', 'units', 'charged', 'ref', ...(custom ? ['actions'] : [])].map(key => t(`bill.${key}`));
  const headRow = table.createTHead().insertRow();
  headRow.parentElement.setAttribute('role', 'rowgroup');
  headRow.setAttribute('role', 'row');
  tableFields.forEach((text, i) => {
    const head = node('th', i ? text : '');
    if (!i) head.append(node('span', t('bill.askHead'), 'ask-head'), ' ', text);
    head.setAttribute('role', 'columnheader');
    head.scope = 'col';
    headRow.append(head);
  });
  const body = table.createTBody();
  body.setAttribute('role', 'rowgroup');
  snapshot.lines.forEach((item, i) => {
    const row = body.insertRow();
    const number = String(i + 1);
    const ref = state.report.references[i];
    row.setAttribute('role', 'row');
    row.id = `bill-${item.id}`;
    row.tabIndex = -1;
    row.classList.toggle('line-highlight', flagged.has(item.id));
    const desc = node('div', '', 'line-description');
    const detail = [item.id.replace('line-', 'L'), `${item.code}${item.modifiers.length ? `-${item.modifiers.join('-')}` : ''}`, entityName(item.entity, language), ...(manyDays ? [item.day] : [])];
    desc.append(node('strong', codeName(item.code, language)), node('small', detail.join(' / '), 'code'));
    const lead = node('div', '', 'line-lead');
    const ask = node('label', '', 'ask');
    const box = node('input');
    box.type = 'checkbox';
    box.dataset.ask = item.id;
    ask.append(box);
    lead.append(ask, desc);
    cell(row, tableFields[0], lead);
    const draftLine = custom && composer.lineAt(i);
    const inputs = draftLine && composer.rowInputs(draftLine, number);
    cell(row, tableFields[1], inputs ? inputs.units : String(item.units), 'money');
    cell(row, tableFields[2], inputs ? inputs.charge : node('span', usd(item.billed), 'charge'), 'money').append(node('span', '', 'line-target'));
    markLine(row, i);
    if (fresh) row.style.setProperty('--pen-delay', `${i * 70}ms`);
    const rate = cell(row, tableFields[3], '', ref.lineCents === null ? 'money rate-unavailable' : 'money');
    rate.dataset.reference = '';
    rate.append(...referenceNodes(item, ref));
    if (ref.comparisonOnly) rate.title = t('bill.comparison');
    if (!draftLine) return;
    cell(row, tableFields[4], composer.rowActions(draftLine, number), 'line-change');
    if (!composer.isOpen(draftLine.key)) return;
    const editor = body.insertRow();
    editor.className = 'line-editor';
    editor.setAttribute('role', 'row');
    cell(editor, '', composer.rowEditor(draftLine, number)).colSpan = tableFields.length;
  });
  const wrapper = node('div', '', 'table-wrap');
  wrapper.dataset.editable = String(custom);
  wrapper.dataset.asks = String(custom || fair.target().rows.some(item => item.asked > 0));
  wrapper.dataset.fresh = String(fresh);
  wrapper.append(table);
  $('ledger').replaceChildren(wrapper, node('p', t('bill.note'), 'ledger-note'));
  if (held) $('ledger').querySelector(`[data-key="${held.key}"][data-field="${held.field}"]`)?.focus();
}

function patchLedger() {
  const flagged = flaggedLines();
  state.snapshot.lines.forEach((item, i) => {
    const row = $(`bill-${item.id}`);
    row.classList.toggle('line-highlight', flagged.has(item.id));
    row.querySelector('[data-reference]').replaceChildren(...referenceNodes(item, state.report.references[i]));
    markLine(row, i);
  });
}

function renderTotals(snapshot) {
  const selfPay = isSelfPay(snapshot);
  $('settlement').hidden = snapshot.lines.length === 0;
  const fields = (selfPay ? ['billed', 'adjustment', 'patient'] : insuredFields)
    .map(key => [key, t(selfPay && key === 'adjustment' ? 'eob.selfAdjustment' : `eob.${key}`)]);
  const balanceRows = fields.map(([key, name]) => {
    const row = node('div', '', key === 'patient' ? 'balance-row balance-final' : 'balance-row');
    row.append(node('dt', name), node('dd', usd(snapshot.totals[key]), 'money'));
    return row;
  });
  const dl = node('dl', '', 'balances');
  dl.append(...balanceRows);
  const heading = node('h3', t(selfPay ? 'eob.selfpay' : 'eob.title'));
  const { balances, estimate } = state.report;
  $('settlement').replaceChildren(heading, dl, node('p', t('eob.balances', { matched: balances.filter(row => row.matches).length, total: balances.length }), 'ledger-note'));
  if (estimate) {
    const { gap, threshold, state: result, elapsed } = estimate;
    const amounts = { estimate: usd(snapshot.gfe.estimated), gap: Number.isInteger(gap) ? usd(gap) : '', threshold: Number.isInteger(threshold) ? usd(threshold) : '' };
    const note = !Number.isInteger(gap) ? t('eob.noEstimate')
      : elapsed === null ? t('eob.estimate', amounts) : t('eob.estimateDays', { ...amounts, days: elapsed });
    const metadata = node('p', note, 'ledger-note');
    metadata.dataset.estimate = result;
    $('settlement').append(metadata);
  }
}

function focusLine(id) { $(`bill-${id}`)?.focus(); }

// Pointing at a finding lights its bill lines; pointing at a bill line lights the findings that cite it.
function linkEvidence(lineIds) {
  const ids = new Set(lineIds);
  for (const row of all('#ledger tbody tr')) row.classList.toggle('is-linked', ids.has(row.id.replace('bill-', '')));
  for (const item of all('#findings .finding')) {
    item.classList.toggle('is-linked', ids.size > 0 && (item.dataset.lines || '').split(' ').some(id => ids.has(id)));
  }
}

function wireEvidenceLinks() {
  const fromFinding = event => {
    const item = event.target.closest?.('.finding');
    linkEvidence(item?.dataset.lines ? item.dataset.lines.split(' ') : []);
  };
  const fromLine = event => {
    const row = event.target.closest?.('tbody tr');
    linkEvidence(row?.id ? [row.id.replace('bill-', '')] : []);
  };
  const clear = event => {
    if (!event.currentTarget.contains(event.relatedTarget)) linkEvidence([]);
  };
  for (const [id, handler] of [['findings', fromFinding], ['ledger', fromLine]]) {
    $(id).addEventListener('pointerover', handler);
    $(id).addEventListener('focusin', handler);
    $(id).addEventListener('pointerout', clear);
    $(id).addEventListener('focusout', clear);
  }
}

function renderFindings() {
  const { findings, reviewCount } = state.report;
  const { questions } = fair.target();
  $('finding-count').textContent = String(reviewCount);
  $('finding-count').setAttribute('aria-label', t('find.count', { count: reviewCount }));
  $('finding-count').dataset.empty = String(reviewCount === 0);
  $('review-jump').textContent = t('case.jump', { count: reviewCount, flags: flags(reviewCount) });
  if (!findings.length) {
    const kind = state.snapshot.lines.length ? 'find.clean' : 'find.blank';
    const clean = node('div', '', 'clean-state');
    clean.append(node('h3', t(kind)), node('p', t(`${kind}Text`)));
    $('findings').replaceChildren(clean);
    return;
  }
  const list = node('ol', '', 'finding-list');
  list.setAttribute('role', 'list');
  findings.forEach((item, index) => {
    const li = node('li', '', 'finding');
    const { title, detail } = findingText(item, state.snapshot, state.report, state.language);
    li.dataset.kind = item.kind;
    li.dataset.level = item.level;
    li.dataset.lines = item.lineIds.join(' ');
    li.tabIndex = -1;
    const mark = node('span', String(index + 1).padStart(2, '0'), 'finding-index');
    mark.setAttribute('aria-hidden', 'true');
    const body = node('div', '', 'finding-body');
    const tag = t(item.kind.startsWith('math-') ? 'tag.math' : `tag.${item.kind}`);
    body.append(node('h3', title), node('span', tag, 'finding-tag'), node('p', detail));
    const refs = node('div', '', 'finding-refs');
    for (const id of item.lineIds) {
      const button = node('button', id.replace('line-', 'L'));
      button.type = 'button';
      button.setAttribute('aria-label', t('find.goto', { number: id.replace('line-', '') }));
      button.addEventListener('click', () => focusLine(id));
      refs.append(button);
    }
    if (item.source) refs.append(link(item.source, t('find.source')));
    if (refs.childElementCount) body.append(refs);
    li.dataset.asked = String(questions.includes(item));
    if (!questions.includes(item)) body.append(node('p', t('find.left'), 'finding-left'));
    li.append(mark, body);
    list.append(li);
  });
  $('findings').replaceChildren(list);
}

const glide = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

function bring(id, focusId = id) {
  $(id).scrollIntoView({ block: 'start', behavior: glide() });
  $(focusId).focus({ preventScroll: true });
}

// Trace a finding to its bill lines. Unless `quiet`, also bring the finding itself into view and focus it.
function showFinding(finding, { quiet = false } = {}) {
  linkEvidence(finding.lineIds);
  if (quiet) return;
  const item = all('#findings .finding').find(el => el.dataset.kind === finding.kind && el.dataset.lines === finding.lineIds.join(' '));
  item?.scrollIntoView({ block: 'center', behavior: glide() });
  item?.focus({ preventScroll: true });
}

function plantOnFreshBill() {
  showView('audit', false);
  if (composer.plantNext()) bring('audit-panel', 'case-title');
}

function customize() {
  const source = state.snapshot;
  composer.copy(source, keptLines(), () => (isCustomId(source.id) ? t('rail.practice') : caseText(source.id, state.language).name));
  bring('audit-panel', 'case-title');
}

function renderReference() {
  const place = LOCALITIES[state.snapshot.locality];
  const result = calculateReference($('ref-code').value, state.snapshot.locality, $('ref-setting').value, $('ref-component').value);
  const reference = $('reference-result');
  if (!result.available) {
    reference.replaceChildren(node('h2', t('ref.none')), node('p', t(result.reason === 'not-listed' ? 'ref.notListed' : 'ref.notApplicable')));
    return;
  }
  const metric = node('p', usd(result.cents), 'reference-value');
  const table = node('table', '', 'formula-table');
  table.setAttribute('aria-label', t('ref.table'));
  const thead = table.createTHead().insertRow();
  for (const label of [t('ref.component'), 'RVU', 'GPCI', t('ref.product')]) {
    const th = node('th', label);
    th.scope = 'col';
    thead.append(th);
  }
  const rows = table.createTBody();
  [t('ref.work'), t('ref.practice'), t('ref.malpractice')].forEach((label, i) => {
    const row = rows.insertRow();
    for (const part of [label, (result.rvu[i] / 100).toFixed(2), (result.gpci[i] / 1000).toFixed(3), (result.products[i] / 100000).toFixed(5)]) row.append(node('td', part));
  });
  reference.replaceChildren(node('h2', t('ref.amount')), metric, node('p', t('ref.place', { place: localityName(state.snapshot.locality, state.language), mac: place.mac })), table,
    node('p', t('ref.math', { conversion: `$${(result.conversion / 10000).toFixed(4)}` })));
}

function renderFpl() {
  const host = $('fpl-result');
  try {
    const income = parseDollars($('fpl-income').value);
    const value = $('fpl-size').valueAsNumber;
    const result = screenFpl($('fpl-region').value, value, income);
    const hint = t(result.band === 'at-or-below-200' ? 'ref.below200' : result.band === 'at-or-below-400' ? 'ref.below400' : 'ref.above400');
    host.replaceChildren(node('p', t('ref.fpl', { percent: percentText(result) }), 'reference-value'),
      node('p', t('ref.fplText', { guideline: usd(result.guideline), hint })));
  } catch {
    host.replaceChildren(node('p', t('ref.fplInvalid')));
  }
}

function renderWorksheet() {
  const { snapshot, report, sheetLanguage: language } = state;
  const words = COPY[language];
  const meta = node('p', `${words.practice} / ${words.cases[snapshot.id]}`, 'worksheet-meta');
  const summary = node('dl', '', 'worksheet-summary');
  for (const [name, value] of [[words.billed, snapshot.totals.billed], [words.patient, snapshot.totals.patient]]) {
    const entry = node('div');
    entry.append(node('dt', name), node('dd', usd(value)));
    summary.append(entry);
  }
  const questions = node('ol', '', 'worksheet-list');
  const topics = worksheetTopics(report, fair.target());
  for (const topic of topics) questions.append(node('li', words.checks[topic]));
  const notes = node('div', '', 'worksheet-note');
  notes.append(node('h2', words.notes), node('p', words.reminders));
  for (let i = 0; i < 3; i++) {
    const line = node('div', '', 'write-line');
    line.setAttribute('aria-hidden', 'true');
    notes.append(line);
  }
  $('worksheet-paper').lang = language;
  $('worksheet-title').textContent = words.title;
  $('worksheet-body').replaceChildren(meta, summary, node('h2', words.prepare), node('p', words.documents),
    node('h2', words.questions), questions, ...(topics.includes('gfe') ? [node('p', words.time)] : []), notes, node('p', words.footer, 'worksheet-footer'));
  for (const button of all('[data-language]')) button.setAttribute('aria-pressed', String(button.dataset.language === language));
}

const currentLetter = () => letterParts(state.snapshot, state.report, state.assistance ? fair.assistance() : null, fair.target());

// A new bill gets a new letter. When the same bill changes, whatever the reader typed is carried into the updated one.
// A practice bill is one bill, even when turning its last line to self-pay changes its ID.
function renderLetter(force = false) {
  const { letter, snapshot, build } = state;
  if (!force && letter.build === build) return;
  const output = $('letter-output');
  const text = output.value;
  const parts = currentLetter();
  const same = letter.id === snapshot.id || (isCustomId(letter.id) && isCustomId(snapshot.id));
  const typed = !force && same && text !== joinParts(letter.parts);
  const next = typed ? carryEdits(text, letter.parts, parts) : { text: joinParts(parts), parts, kept: [] };
  output.value = next.text;
  state.letter = { id: snapshot.id, build, parts: next.parts };
  if (next.kept.length) say($('letter-status'), 'letter.stale');
  else if (typed && next.text !== text) say($('letter-status'), 'letter.carried');
  else hush($('letter-status'));
}

// The benchmark, the household or the checkbox changed under a letter that is already written.
function syncLetter() {
  for (const box of all('[data-assistance]')) box.checked = state.assistance;
  const { letter, build } = state;
  if (letter.build !== build) return;
  const output = $('letter-output');
  const typed = output.value !== joinParts(letter.parts);
  const { text, parts, kept } = carryEdits(output.value, letter.parts, currentLetter());
  if (text === output.value && !kept.length) return;
  const { assistance: previous } = letter.parts;
  const { assistance: next } = parts;
  output.value = text;
  letter.parts = parts;
  if (next && next !== previous) revealAssistance();
  if (kept.length) say($('letter-status'), kept.includes('assistance') ? 'letter.kept' : 'letter.stale');
  else if (next !== previous) say($('letter-status'), !next ? 'letter.removed' : previous ? 'letter.refreshed' : 'letter.added', () => ({ percent: fair.percentLabel() }));
  else if (typed) say($('letter-status'), 'letter.carried');
  else hush($('letter-status'));
}

// Scroll the letter to the assistance request, measured by laying out only the text above it.
function revealAssistance() {
  const output = $('letter-output');
  const text = output.value;
  const request = state.letter.parts.assistance;
  const start = text.indexOf(request);
  if (state.view !== 'letter' || !request || start < 0) return;
  output.value = text.slice(0, start);
  const above = output.scrollHeight;
  output.value = text;
  output.scrollTop = above - 60;
}

function updateEditLines() {
  const select = $('edit-line');
  const chosen = select.value;
  select.replaceChildren(...state.snapshot.lines.map(item => option(item.id, `${item.id.replace('line-', 'L')} / ${codeName(item.code, state.language)} / ${entityName(item.entity, state.language)}`)));
  if (state.snapshot.lines.some(item => item.id === chosen)) select.value = chosen;
  if (select.value) fillEditLine();
}

function fillEditLine() {
  const item = state.snapshot.lines.find(row => row.id === $('edit-line').value);
  $('edit-units').value = item.units;
  $('edit-charge').value = (item.billed / 100).toFixed(2);
  $('edit-modifier').value = item.modifiers.find(mod => DISTINCT_MODIFIERS.includes(mod)) || '';
  $('edit-evidence').value = item.evidence;
}

function editLine(event) {
  event.preventDefault();
  const original = state.snapshot.lines.find(row => row.id === $('edit-line').value);
  const modifier = $('edit-modifier').value;
  const candidate = {
    ...original, units: $('edit-units').valueAsNumber, billed: parseDollars($('edit-charge').value),
    modifiers: [...original.modifiers.filter(value => !DISTINCT_MODIFIERS.includes(value)), ...(modifier ? [modifier] : [])],
    evidence: $('edit-evidence').value,
  };
  const proposed = { ...state.snapshot, lines: state.snapshot.lines.map(row => row === original ? candidate : row) };
  try {
    audit(proposed);
    state.snapshot = proposed;
    render();
    const count = state.report.reviewCount;
    say($('edit-status'), 'edit.updated', () => ({ line: original.id }));
    announce('find.count', () => ({ count }));
  } catch {
    say($('edit-status'), 'edit.invalid');
  }
}

function canCrypto() { return window.isSecureContext && Boolean(globalThis.crypto?.subtle); }

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = node('a');
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20_000);
}

function exportMessage(key, values) { say($('export-status'), key, values); }

async function exportJson() {
  if (!canCrypto()) return exportMessage('export.hashing');
  const sample = state.snapshot;
  try {
    download(`clearbill-${sample.id}.json`, `${canonical(await makeBundle(sample))}\n`, 'application/json');
    exportMessage('export.jsonDone');
  } catch { exportMessage('export.jsonFailed'); }
}

async function checkFile(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (!canCrypto()) return exportMessage('export.replayNeeds');
  if (file.size > MAX_BUNDLE_BYTES) return exportMessage('export.tooBig');
  try {
    const result = await verifyBundle(await file.text());
    exportMessage(result.ok ? 'export.matched' : 'export.mismatch', () => (result.ok ? { count: result.reviewCount } : { reason: result.reason }));
  } catch { exportMessage('export.unreadable'); }
}

async function makeShare() {
  if (!canCrypto()) return exportMessage('export.sealNeeds');
  const { snapshot, build } = state;
  if (isCustomId(snapshot.id)) return exportMessage('export.practice');
  try {
    const { fragment, key } = await sealSummary(snapshot.id, snapshot.locality);
    if (build !== state.build) return;
    const share = new URL('./', location.href);
    share.hash = fragment;
    $('share-link').value = share.href;
    $('share-key').value = key;
    $('share-output').hidden = false;
    $('share-link').select();
    exportMessage('export.sealed');
  } catch { exportMessage('export.sealFailed'); }
}

function closeShare() {
  state.fragment = null;
  $('share-open-panel').hidden = true;
  $('open-key').value = '';
}

function acceptSealedLink() {
  if (!location.hash.startsWith('#sealed=')) return false;
  state.fragment = location.hash.length <= 520 ? location.hash : '#sealed=invalid';
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  hush($('share-open-status'));
  $('open-key').value = '';
  $('share-open-panel').hidden = false;
  return true;
}

async function receiveShare(event) {
  event.preventDefault();
  if (!canCrypto()) {
    say($('share-open-status'), 'share.needs');
    return;
  }
  const fragment = state.fragment;
  try {
    const { id, locality } = await openSummary(fragment, $('open-key').value.trim());
    if (state.fragment !== fragment) return;
    closeShare();
    selectCase(id, locality);
    announce('share.opened');
  } catch { if (state.fragment === fragment) say($('share-open-status'), 'share.failed'); }
}

// Everything whose words come from the language but not from the current bill.
function renderChoices() {
  const buttons = Object.keys(CASES).map(id => ({ id, ...caseText(id, state.language) }));
  $('case-list').replaceChildren(...[...buttons, { name: t('rail.practice'), detail: '' }].map(({ id, name, detail }, index) => {
    const button = node('button', '', 'case-button');
    button.type = 'button';
    const number = node('span', String(index + 1).padStart(2, '0'), 'case-index');
    number.setAttribute('aria-hidden', 'true');
    const label = node('span');
    label.append(node('strong', name, 'case-name'), node('span', detail, 'case-detail'));
    button.append(number, label);
    if (id) button.dataset.case = id;
    else button.id = 'practice-open';
    button.addEventListener('click', () => {
      if (id) return selectCase(id);
      composer.open(state.snapshot.locality);
      showView('audit');
    });
    return button;
  }));
  const keep = (select, options) => {
    const { value } = select;
    select.replaceChildren(...options);
    if (value) select.value = value;
  };
  keep($('locality'), Object.keys(LOCALITIES).map(key => option(key, t('rail.place', { letter: key.slice(-1).toUpperCase() }))));
  keep($('ref-code'), CODE_ORDER.map(code => option(code, `${code} / ${codeName(code, state.language)}`)));
  keep($('edit-modifier'), [option('', t('compose.none')), ...DISTINCT_MODIFIERS.map(mod => option(mod, mod))]);
  keep($('edit-evidence'), EVIDENCE.map(key => option(key, t(`evidence.${key}`))));
  const sources = node('ul');
  for (const key of ['mpfs', 'ptp', 'ncciLab', 'ncciSurgery', 'modifiers', 'mue', 'ppdr', 'nsa', 'fpl', 'irs']) {
    const li = node('li');
    li.append(link(key, t(`source.${key}`)));
    sources.append(li);
  }
  $('sources').replaceChildren(sources);
}

// One switch for the whole workbench. The bill, the letter and every edit stay exactly as they are.
function setLanguage(language) {
  if (!Object.hasOwn(UI, language)) return;
  state.language = language;
  state.sheetLanguage = language;
  document.documentElement.lang = language;
  for (const el of all('[data-t]')) say(el, el.dataset.t, spoken.get(el));
  for (const el of all('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  for (const el of all('[data-t-placeholder]')) el.placeholder = t(el.dataset.tPlaceholder);
  for (const button of all('[data-ui-language]')) button.setAttribute('aria-pressed', String(button.dataset.uiLanguage === language));
  renderChoices();
  paint();
  if (!isCustomId(state.snapshot.id)) updateEditLines();
  if (state.judged) showJudgeResults();
  fair.repaint();
  composer.repaint();
  whatsNew.repaint();
  renderReference();
  renderFpl();
  renderWorksheet();
  lab.api?.setLanguage(language);
}

// Where each Try it button in What's new goes.
const tryChange = {
  bill: () => {
    showView('audit', false);
    if (isCustomId(state.snapshot.id)) bring('audit-panel', 'case-title');
    else customize();
  },
  error: plantOnFreshBill,
  fair: () => {
    showView('audit', false);
    bring('fair-target', 'fair-title');
  },
  letter: () => {
    state.assistance = true;
    syncLetter();
    showView('letter');
    revealAssistance();
  },
  network: () => {
    selectCase('demo-surprise');
    showFinding(state.report.findings.find(item => item.kind === 'out-of-network'));
  },
  language: () => setLanguage(state.language === 'es' ? 'en' : 'es'),
};

function initialize() {
  const tools = { $, node, option, t, language: () => state.language };
  fair = mountFairTarget({ ...tools, cell, onTrace: linkEvidence, onTarget: patchLedger, onHousehold: syncLetter });
  composer = mountComposer({
    ...tools, say, flags, showFinding,
    show(snapshot, { typing = false, fresh = false } = {}) {
      state.snapshot = snapshot;
      render({ typing, fresh });
      if (!typing) syncReference();
      return state.report;
    },
  });
  whatsNew = mountWhatsNew($('whats-new'), { node, t, opener: $('whats-new-open'), onTry: name => tryChange[name]() });
  $('judge-demo-run').addEventListener('click', runJudgeDemo);
  $('ledger').addEventListener('change', event => {
    const { ask } = event.target.dataset;
    if (!ask) return;
    askAbout(ask, event.target.checked);
    // Draw the stroke again at once, on this line only.
    const row = $(`bill-${ask}`);
    row.style.removeProperty('--pen-delay');
    row.classList.add('pen-now');
  });
  $('hero-plant').addEventListener('click', plantOnFreshBill);
  $('customize-bill').addEventListener('click', customize);
  $('meter-adjust').addEventListener('click', () => bring('fair-target', 'fair-title'));
  $('fair-letter-open').addEventListener('click', () => {
    showView('letter');
    revealAssistance();
  });
  for (const box of all('[data-assistance]')) box.addEventListener('change', () => {
    state.assistance = box.checked;
    syncLetter();
  });
  for (const button of all('[data-ui-language]')) button.addEventListener('click', () => setLanguage(button.dataset.uiLanguage));
  const tour = mountTour($('tour'), {
    t, language: tools.language,
    returnFocus: $('tour-start'),
    onStep: step => {
      if (step.caseId && step.caseId !== state.snapshot.id) {
        selectCase(step.caseId, undefined, false);
      }
      if (step.target === '[data-view="letter"]') showView('letter', false);
      else showView('audit', false);
    },
  });
  $('tour-start').addEventListener('click', () => {
    showView('audit', false);
    tour.start();
  });
  renderChoices();
  for (const button of all('[data-view]')) button.addEventListener('click', () => showView(button.dataset.view));
  $('worksheet-open').addEventListener('click', () => showView('worksheet'));
  $('letter-open').addEventListener('click', () => showView('letter'));
  $('review-jump').addEventListener('click', () => $('findings-heading').focus());
  wireEvidenceLinks();
  for (const button of all('[data-language]')) button.addEventListener('click', () => {
    state.sheetLanguage = button.dataset.language;
    renderWorksheet();
  });
  $('print-sheet').addEventListener('click', () => window.print());
  $('locality').addEventListener('change', () => {
    if (isCustomId(state.snapshot.id)) {
      composer.setLocality($('locality').value);
      return;
    }
    state.snapshot = { ...state.snapshot, locality: $('locality').value };
    render();
  });
  for (const id of ['ref-code', 'ref-setting', 'ref-component']) $(id).addEventListener('change', renderReference);
  for (const id of ['fpl-region', 'fpl-size', 'fpl-income']) $(id).addEventListener('input', renderFpl);
  for (const id of ['reference-controls', 'fpl-form']) $(id).addEventListener('submit', event => event.preventDefault());
  $('edit-line').addEventListener('change', fillEditLine);
  $('edit-form').addEventListener('submit', editLine);
  $('edit-reset').addEventListener('click', () => {
    selectCase(state.snapshot.id, state.snapshot.locality, false);
    say($('edit-status'), 'edit.restored');
  });
  $('export-csv').addEventListener('click', () => {
    download(`clearbill-${state.snapshot.id}.csv`, makeCsv(state.snapshot), 'text/csv;charset=utf-8');
    exportMessage('export.csvDone');
  });
  $('export-json').addEventListener('click', exportJson);
  $('export-summary-md').addEventListener('click', () => {
    download(`clearbill-${state.snapshot.id}-summary-card.md`, summaryMarkdown(state.snapshot, state.report), 'text/markdown;charset=utf-8');
    exportMessage('export.mdDone');
  });
  $('export-summary-json').addEventListener('click', () => {
    download(`clearbill-${state.snapshot.id}-summary-card.json`, summaryJson(state.snapshot, state.report), 'application/json');
    exportMessage('export.cardDone');
  });
  $('letter-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('letter-output').value);
      say($('letter-status'), 'letter.copied');
    } catch {
      $('letter-output').focus();
      $('letter-output').select();
      say($('letter-status'), 'letter.blocked');
    }
  });
  $('letter-download').addEventListener('click', () => {
    download(`clearbill-${state.snapshot.id}-letter.txt`, `${$('letter-output').value}\n`, 'text/plain;charset=utf-8');
    say($('letter-status'), 'letter.downloaded');
  });
  $('letter-print').addEventListener('click', () => {
    $('letter-print-mirror').textContent = $('letter-output').value;
    const previous = document.body.dataset.print || '';
    document.body.dataset.print = 'letter-tab';
    window.addEventListener('afterprint', () => { document.body.dataset.print = previous; }, { once: true });
    window.print();
    say($('letter-status'), 'letter.printing');
  });
  $('letter-reset').addEventListener('click', () => {
    renderLetter(true);
    say($('letter-status'), 'letter.restored');
  });
  $('replay-file').addEventListener('change', checkFile);
  $('share-seal').addEventListener('click', makeShare);
  $('share-open-form').addEventListener('submit', receiveShare);
  $('discard-share').addEventListener('click', () => { closeShare(); $(titleFor(state.view)).focus(); });
  selectCase('demo-er', undefined, false);
  renderFpl();
  if (navigator.language?.toLowerCase().startsWith('es')) setLanguage('es');
  acceptSealedLink();
  import('./sensitivity-lab.js').then(module => {
    lab.api = module.mountSensitivityLab($('lab-panel'));
    lab.api.setLanguage(state.language);
    lab.decode = module.decodeLabHash;
    if (location.hash.startsWith('#cbl=')) {
      if (lab.api.applyState(lab.decode(location.hash))) showView('lab', false);
    }
  }).catch(() => {
    lab.api = null;
    lab.decode = null;
    for (const button of all('[data-view=lab]')) button.remove();
    $('lab-panel')?.remove();
  });
  import('./ai-appeal-reasoning.js').then(module => {
    reasoning.api = module.mountReasoningLab($('reasoning-panel'));
  }).catch(() => {
    reasoning.api = null;
    for (const button of all('[data-view=reasoning]')) button.remove();
    $('reasoning-panel')?.remove();
  });
  window.addEventListener('hashchange', () => {
    if (acceptSealedLink()) {
      $('open-key').focus();
      return;
    }
    if (lab.api && location.hash.startsWith('#cbl=')) {
      if (lab.api.applyState(lab.decode(location.hash))) showView('lab', false);
    }
  });
}

async function offlineReady() {
  const label = $('offline-status');
  say(label, 'offline.preparing');
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    say(label, 'offline.insecure');
    return;
  }
  try {
    const worker = navigator.serviceWorker;
    await worker.register('./sw.js', { scope: './' });
    const registration = await worker.ready;
    if (registration.scope !== new URL('./', location.href).href) throw new Error('Unexpected service worker scope.');
    const update = () => {
      if (!worker.controller) return;
      say(label, 'offline.ready');
      label.dataset.ready = 'true';
    };
    worker.addEventListener('controllerchange', update);
    update();
  } catch { say(label, 'offline.failed'); }
}

initialize();
void offlineReady();
