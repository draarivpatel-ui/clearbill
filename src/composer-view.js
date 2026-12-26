// The practice bill on screen: the add form with its code picker, the editable parts of each bill line, planted errors
// and undo. DOM only, on top of the pure drafts in composer.js. A draft lives in memory until the page closes.
import { EVIDENCE, MODIFIERS, SERVICE_DATES } from './data.js';
import { MAX_UNITS, readDollars, usd } from './engine.js';
import { multipleText } from './fair-target.js';
import { createCase } from './fixtures.js';
import { codeName, findingText } from './i18n.js';
import {
  BILLERS, CLASSIC_ERRORS, CODE_GUIDE, ComposerError, NETWORKS, SETTINGS, addLine, blankBill, cloneBill, codeRate, duplicateLine,
  findingFor, keptIds, lineIdFor, plantError, removeLine, searchCodes, toSnapshot, updateLine, withLocality,
} from './composer.js';

const UNDO_STEPS = 60;
const FIRST_CODE = '99284';
const FIELD_OF = { code: 'composer-code', charge: 'composer-charge', units: 'composer-units' };
const dollars = cents => usd(cents).slice(1);

export function mountComposer({ $, node, option, t, say, language, flags, show, showFinding }) {
  let draft = blankBill();
  let started = false;
  let undo = [];
  let report = null;
  let openKey = null;
  let nextPlant = 0;
  // The error last planted, for as long as the audit still catches it.
  let planted = null;

  // Picker state for the add form. `chosen` is null while the text in the box names no service yet.
  let chosen = FIRST_CODE;
  let lastChosen = FIRST_CODE;
  let ownCharge = false;
  let matches = [];
  let active = -1;

  const codeInput = $('composer-code');
  const codeList = $('composer-codes');
  const chargeInput = $('composer-charge');
  const unitsInput = $('composer-units');
  const label = code => `${code} ${codeName(code, language())}`;
  const numberOf = key => lineIdFor(draft, key).replace('line-', '');
  const counted = () => ({ count: report.reviewCount, flags: flags(report.reviewCount) });

  // News about the whole bill goes at the top. News about one line stays beside the lines.
  function notice(key, values) {
    const text = node('p');
    say(text, key, values);
    $('composer-result').replaceChildren(text);
  }

  function status(key, values, tone = '') {
    say($('composer-status'), key, values);
    $('composer-status').dataset.tone = tone;
  }

  function clearStatus() {
    delete $('composer-status').dataset.t;
    $('composer-status').textContent = '';
  }

  // Keep the stamp honest: it follows its lines as they are renumbered and goes away with the flag.
  function paintCaught({ fresh = false } = {}) {
    if (!planted) return null;
    const finding = findingFor(report, draft, planted);
    if (!finding) {
      planted = null;
      $('composer-result').replaceChildren();
      return null;
    }
    const { title } = findingText(finding, toSnapshot(draft), report, language());
    const text = node('p');
    const button = node('button', t('status.show'));
    text.append(node('strong', title), ` ${finding.lineIds.map(id => id.replace('line-', 'L')).join(', ')}`);
    button.type = 'button';
    button.id = 'composer-show';
    button.addEventListener('click', () => showFinding(finding));
    $('composer-result').replaceChildren(node('strong', t('status.caught'), fresh ? 'stamp stamp-fresh' : 'stamp'), text, button);
    return finding;
  }

  // A new line starts on the bill's own date and network. The duplicate, pair and unit rules only compare lines from the
  // same day, so a leftover date from another bill would hide the very error someone is adding by hand.
  function matchBill({ keepNetwork = false } = {}) {
    const { lines } = draft;
    const day = $('composer-day');
    if (lines.length && !lines.some(line => line.day === day.value)) day.value = lines.at(-1).day;
    const network = $('composer-network');
    const selfPay = lines.length > 0 && lines.every(line => line.network === 'self');
    if (!keepNetwork || selfPay !== (network.value === 'self')) network.value = selfPay ? 'self' : 'in';
  }

  // Every change lands here. `tag` folds a run of keystrokes in one field into a single undo step.
  function commit(next, { tag = null, typing = false, fresh = false } = {}) {
    if (started && (!tag || undo.at(-1)?.tag !== tag)) {
      undo.push({ draft, tag });
      if (undo.length > UNDO_STEPS) undo.shift();
    }
    draft = next;
    started = true;
    if (openKey !== null && !draft.lines.some(line => line.key === openKey)) openKey = null;
    report = show(toSnapshot(draft), { typing, fresh });
    $('composer-undo').disabled = undo.length === 0;
    paintCaught();
    paintRate();
  }

  function attempt(change, field = null) {
    try {
      change();
      return true;
    } catch (error) {
      if (!(error instanceof ComposerError)) throw error;
      const known = ['code', 'charge', 'units', 'full', 'total', 'modifier'].includes(error.code);
      status(`error.${known ? error.code : 'other'}`, undefined, 'error');
      const input = field ?? $(FIELD_OF[error.code] ?? '');
      input?.setAttribute('aria-invalid', 'true');
      input?.focus();
      return false;
    }
  }

  function plant(kind) {
    return attempt(() => {
      const next = plantError(draft, kind);
      planted = null;
      commit(next.draft);
      planted = next;
      clearStatus();
      const finding = paintCaught({ fresh: true });
      if (finding) showFinding(finding, { quiet: true });
    });
  }

  // Add form -------------------------------------------------------------------------------------------------------

  const facility = () => $('composer-facility').checked;

  function readCharge() {
    return { units: unitsInput.valueAsNumber, billed: readDollars(chargeInput.value) };
  }

  function sampleCharge() {
    if (ownCharge || !chosen) return;
    const units = unitsInput.valueAsNumber;
    chargeInput.value = dollars(CODE_GUIDE[chosen].sample * (Number.isInteger(units) && units >= 1 && units <= MAX_UNITS ? units : 1));
  }

  function paintRate() {
    const rate = chosen && !facility() ? codeRate(chosen, draft.locality) : null;
    const { units, billed } = readCharge();
    const output = $('composer-rate');
    if (!chosen) output.textContent = '';
    else if (facility()) output.textContent = t('why.facility');
    else if (rate === null) output.textContent = t('compose.noRate');
    else if (billed && units >= 1) output.textContent = t('compose.rateMultiple', { rate: usd(rate), multiple: multipleText(Math.round((billed * 10) / (rate * units))) });
    else output.textContent = t('compose.rate', { rate: usd(rate) });
  }

  function choose(code) {
    if (code !== lastChosen) ownCharge = false;
    chosen = code;
    lastChosen = code;
    codeInput.value = label(code);
    codeInput.removeAttribute('aria-invalid');
    closeList();
    sampleCharge();
    paintRate();
  }

  function closeList() {
    codeList.hidden = true;
    codeList.replaceChildren();
    active = -1;
    codeInput.setAttribute('aria-expanded', 'false');
    codeInput.removeAttribute('aria-activedescendant');
  }

  function setActive(index) {
    active = index;
    [...codeList.querySelectorAll('[role=option]')].forEach((item, i) => item.setAttribute('aria-selected', String(i === index)));
    const item = index < 0 ? null : codeList.querySelectorAll('[role=option]')[index];
    if (!item) return codeInput.removeAttribute('aria-activedescendant');
    codeInput.setAttribute('aria-activedescendant', item.id);
    item.scrollIntoView({ block: 'nearest' });
  }

  function openList(query) {
    matches = searchCodes(query);
    codeList.replaceChildren(...matches.map(code => {
      const item = node('li');
      const rate = codeRate(code, draft.locality);
      item.id = `composer-code-${code}`;
      item.dataset.code = code;
      item.setAttribute('role', 'option');
      item.append(node('span', code, 'code'), node('span', codeName(code, language())), node('span', rate === null ? t('compose.noRateShort') : usd(rate), 'money'));
      return item;
    }));
    if (!matches.length) {
      const none = node('li', t('compose.nothing'), 'combo-none');
      none.setAttribute('role', 'presentation');
      codeList.append(none);
    }
    codeList.hidden = false;
    codeInput.setAttribute('aria-expanded', 'true');
    setActive(query ? Math.min(0, matches.length - 1) : matches.indexOf(chosen));
  }

  const settled = () => chosen !== null && codeInput.value === label(chosen);

  codeInput.addEventListener('focus', () => codeInput.select());
  codeInput.addEventListener('click', () => { if (codeList.hidden) openList(settled() ? '' : codeInput.value); });
  codeInput.addEventListener('input', () => {
    codeInput.removeAttribute('aria-invalid');
    chosen = null;
    paintRate();
    openList(codeInput.value);
  });
  codeInput.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (codeList.hidden) openList(settled() ? '' : codeInput.value);
      else if (matches.length) setActive((active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
    } else if (event.key === 'Enter' && !codeList.hidden) {
      event.preventDefault();
      if (active >= 0) choose(matches[active]);
    } else if (event.key === 'Escape' && !codeList.hidden) {
      event.stopPropagation();
      choose(lastChosen);
    }
  });
  codeInput.addEventListener('blur', () => {
    const typed = codeInput.value.trim();
    const [first, second] = searchCodes(typed);
    // Leaving the box settles a full code or the only match. Anything else stays as typed, so Add line can say what is missing.
    if (!typed) choose(lastChosen);
    else if (!settled() && first && (!second || first === typed.toUpperCase())) choose(first);
    else closeList();
  });
  codeList.addEventListener('pointerdown', event => event.preventDefault());
  codeList.addEventListener('click', event => {
    const item = event.target.closest('[data-code]');
    if (item) choose(item.dataset.code);
  });
  chargeInput.addEventListener('input', () => {
    ownCharge = true;
    chargeInput.removeAttribute('aria-invalid');
    paintRate();
  });
  chargeInput.addEventListener('change', () => {
    const { billed } = readCharge();
    if (billed !== null) chargeInput.value = dollars(billed);
  });
  unitsInput.addEventListener('input', () => {
    unitsInput.removeAttribute('aria-invalid');
    sampleCharge();
    paintRate();
  });
  $('composer-facility').addEventListener('change', paintRate);

  $('composer-form').addEventListener('submit', event => {
    event.preventDefault();
    const { units, billed } = readCharge();
    const twice = $('composer-twice').checked;
    const added = attempt(() => {
      commit(addLine(draft, {
        code: chosen ?? '', units, billed, day: $('composer-day').value, network: $('composer-network').value, twice,
        ...(facility() ? { biller: 'hospital' } : {}),
      }));
      const { key } = draft.lines.at(-1);
      const number = numberOf(key);
      status('status.added', () => ({ number, ...counted() }));
    });
    if (added) $('composer-twice').checked = false;
  });
  for (const button of $('composer').querySelectorAll('[data-plant]')) button.addEventListener('click', () => plant(button.dataset.plant));
  $('composer-undo').addEventListener('click', () => {
    const last = undo.pop();
    if (!last) return;
    ({ draft } = last);
    if (openKey !== null && !draft.lines.some(line => line.key === openKey)) openKey = null;
    report = show(toSnapshot(draft));
    $('composer-undo').disabled = undo.length === 0;
    if (undo.length === 0) $('case-title').focus();
    planted = null;
    clearStatus();
    matchBill({ keepNetwork: true });
    paintRate();
    notice('status.undone', counted);
  });
  $('composer-blank').addEventListener('click', () => {
    planted = null;
    commit(blankBill(draft.locality), { fresh: true });
    clearStatus();
    matchBill();
    notice('status.blank');
  });

  // Bill lines -----------------------------------------------------------------------------------------------------

  function field(key, name, tag = 'input') {
    const el = node(tag);
    el.dataset.key = String(key);
    el.dataset.field = name;
    return el;
  }

  function rowInputs(line, number) {
    const units = field(line.key, 'units');
    units.type = 'number';
    units.min = '1';
    units.max = String(MAX_UNITS);
    units.step = '1';
    units.value = String(line.units);
    units.setAttribute('aria-label', t('compose.unitsLine', { number }));
    const charge = field(line.key, 'billed');
    charge.type = 'text';
    charge.inputMode = 'decimal';
    charge.autocomplete = 'off';
    charge.maxLength = 14;
    charge.value = dollars(line.billed);
    charge.setAttribute('aria-label', t('compose.chargeLine', { number }));
    return { units, charge };
  }

  function rowActions(line, number) {
    const box = node('div', '', 'line-actions');
    const isOpen = openKey === line.key;
    for (const [name, text, name2] of [['edit', isOpen ? 'compose.close' : 'compose.edit', isOpen ? 'compose.closeLine' : 'compose.editLine'], ['remove', 'compose.remove', 'compose.removeLine']]) {
      const button = field(line.key, name, 'button');
      button.type = 'button';
      button.textContent = t(text);
      button.setAttribute('aria-label', t(name2, { number }));
      if (name === 'edit') button.setAttribute('aria-expanded', String(isOpen));
      box.append(button);
    }
    return box;
  }

  const choices = {
    code: () => searchCodes('').map(code => [code, label(code)]),
    biller: () => Object.keys(BILLERS).map(key => [key, t(`biller.${key}`)]),
    network: () => NETWORKS.map(key => [key, t(`network.${key}`)]),
    day: () => SERVICE_DATES.map(day => [day, day]),
    setting: () => SETTINGS.map(key => [key, t(`place.${key}`)]),
    modifiers: line => {
      const current = line.modifiers.join('-');
      return [['', t('compose.none')], ...MODIFIERS.map(key => [key, key]), ...(line.modifiers.length > 1 ? [[current, current]] : [])];
    },
    evidence: () => EVIDENCE.map(key => [key, t(`evidence.${key}`)]),
  };
  const titles = { code: 'service', biller: 'biller', network: 'network', day: 'day', setting: 'place', modifiers: 'modifier', evidence: 'evidence' };

  function rowEditor(line, number) {
    const box = node('div', '', 'line-fields');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', t('compose.editLine', { number }));
    for (const [name, list] of Object.entries(choices)) {
      const wrap = node('div', '', 'field');
      const select = field(line.key, name, 'select');
      const caption = node('label', t(`compose.${titles[name]}`));
      select.id = `line-field-${name}`;
      caption.htmlFor = select.id;
      select.append(...list(line).map(([value, text]) => option(value, text)));
      select.value = name === 'modifiers' ? line.modifiers.join('-') : line[name];
      wrap.dataset.name = name;
      wrap.append(caption, select);
      box.append(wrap);
    }
    const copy = field(line.key, 'duplicate', 'button');
    copy.type = 'button';
    copy.textContent = t('compose.duplicate');
    box.append(copy);
    return box;
  }

  const lineOf = el => draft.lines.find(line => line.key === Number(el.dataset.key));
  const updated = key => {
    const number = numberOf(key);
    status('status.updated', () => ({ number, ...counted() }));
  };

  $('ledger').addEventListener('input', event => {
    const input = event.target.closest('input[data-field]');
    if (!input) return;
    const { key } = lineOf(input);
    const name = input.dataset.field;
    const value = name === 'units' ? input.valueAsNumber : readDollars(input.value);
    input.removeAttribute('aria-invalid');
    try {
      commit(updateLine(draft, key, { [name]: value }), { tag: `${key}/${name}`, typing: true });
      updated(key);
    } catch (error) {
      if (!(error instanceof ComposerError)) throw error;
      // Half typed. The bill keeps its last valid number until this one makes sense.
      input.setAttribute('aria-invalid', 'true');
      status(`error.${error.code === 'total' ? 'total' : name === 'units' ? 'units' : 'charge'}`, undefined, 'error');
    }
  });
  $('ledger').addEventListener('change', event => {
    const el = event.target.closest('[data-field]');
    if (!el) return;
    const line = lineOf(el);
    const name = el.dataset.field;
    if (el.matches('input')) {
      if (undo.length) undo.at(-1).tag = null;
      el.value = name === 'units' ? String(line.units) : dollars(line.billed);
      if (el.getAttribute('aria-invalid') === 'true') {
        el.removeAttribute('aria-invalid');
        updated(line.key);
      }
      return;
    }
    const value = name === 'modifiers' ? el.value.split('-').filter(Boolean) : el.value;
    attempt(() => {
      commit(updateLine(draft, line.key, { [name]: value }));
      updated(line.key);
    }, el);
  });
  $('ledger').addEventListener('click', event => {
    const button = event.target.closest('button[data-field]');
    if (!button) return;
    const { key } = lineOf(button);
    const name = button.dataset.field;
    if (name === 'edit') {
      openKey = openKey === key ? null : key;
      show(toSnapshot(draft));
    } else if (name === 'duplicate') {
      attempt(() => {
        commit(duplicateLine(draft, key));
        const copy = draft.lines[draft.lines.findIndex(line => line.key === key) + 1].key;
        const number = numberOf(copy);
        status('status.added', () => ({ number, ...counted() }));
      }, button);
    } else if (name === 'remove') {
      const index = draft.lines.findIndex(line => line.key === key);
      const number = index + 1;
      commit(removeLine(draft, key));
      const next = draft.lines[Math.min(index, draft.lines.length - 1)];
      (next ? $('ledger').querySelector(`[data-key="${next.key}"][data-field=remove]`) : codeInput)?.focus();
      status('status.removed', () => ({ number, ...counted() }));
    }
  });

  function translateControls() {
    const network = $('composer-network').value || 'in';
    $('composer-network').replaceChildren(...choices.network().map(([value, text]) => option(value, text)));
    $('composer-network').value = network;
    codeInput.value = chosen ? label(chosen) : '';
  }
  $('composer-day').replaceChildren(...choices.day().map(([value, text]) => option(value, text)));
  translateControls();
  sampleCharge();

  return {
    get started() { return started; },
    lineAt: index => draft.lines[index],
    isOpen: key => openKey === key,
    kept: () => keptIds(draft),
    // A tick box on the bill. Accepting a charge is a change like any other, so Undo takes it back.
    accept(id, kept) {
      const { key } = draft.lines.find((_, i) => `line-${i + 1}` === id);
      commit(updateLine(draft, key, { kept }), { typing: true });
    },
    rowInputs, rowActions, rowEditor,
    copy(snapshot, kept, name) {
      openKey = null;
      planted = null;
      commit(cloneBill(snapshot, kept), { fresh: true });
      clearStatus();
      matchBill();
      notice('status.cloned', () => ({ name: name() }));
    },
    open(locality) {
      if (!started) {
        commit(blankBill(locality), { fresh: true });
        notice('status.blank');
      } else {
        report = show(toSnapshot(draft), { fresh: true });
      }
    },
    // The first-screen button: a fresh copy of the clean bill with one classic error in it, a different one each time.
    plantNext() {
      openKey = null;
      planted = null;
      const kinds = Object.keys(CLASSIC_ERRORS);
      // Two steps, so Undo takes the error back off and leaves the clean bill.
      commit(cloneBill(createCase('demo-clean')), { fresh: true });
      matchBill();
      return plant(kinds[nextPlant++ % kinds.length]);
    },
    setLocality(locality) {
      commit(withLocality(draft, locality), { tag: 'locality' });
    },
    repaint() {
      translateControls();
      paintRate();
      paintCaught();
    },
  };
}
