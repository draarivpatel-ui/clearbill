// The money meter in the case header and the fair target simulator below the bill. DOM only: every figure comes from
// fair-target.js. Bars are sized with CSSOM properties, so the strict style-src 'self' policy stays intact.
import { readDollars, usd } from './engine.js';
import { DEFAULT_TARGET, MAX_HOUSEHOLD, TARGETS, charityTier, fairTarget, multipleText, percentText } from './fair-target.js';
import { codeName } from './i18n.js';

const REGIONS = ['contiguous', 'alaska', 'hawaii'];
// The scale runs to 600% so its three tiers are the same width: up to 200%, 200 to 400%, and above.
const SCALE_TENTHS = 6000;
// Left to right on the bar. What a reader can question sits at the right end, under the savings figure.
const PARTS = ['target', 'above', 'flagged'];
const whole = cents => usd(cents).slice(1).replace(/\.00$/, '');
const COUNT_MS = 520;
const CHANGE_MS = 2600;

export function mountFairTarget({ $, node, cell, option, t, language, onHousehold, onTarget, onTrace }) {
  const household = { region: REGIONS[0], size: 3, income: 4_000_000 };
  let percent = DEFAULT_TARGET;
  let bill = null;
  let target = null;
  let tier = charityTier(household);

  const people = count => t(count === 1 ? 'people.one' : 'people.other', { count });
  const partLabel = part => t(`meter.${part}`, { percent });

  // The headline is on the page twice: large in the case header, and in a strip that stays in view further down the bill.
  const headlines = ['meter-head', 'strip-head'].map(name => {
    const line = node('p', '', name);
    const savings = node('strong');
    const ask = node('span', '', 'meter-ask');
    const billed = node('span', '', 'meter-billed');
    const change = node('span', '', 'meter-change');
    const figure = node('span', '', 'meter-savings');
    const words = node('span', '', 'meter-words');
    figure.append(savings);
    words.append(ask, ' ', billed);
    change.setAttribute('aria-hidden', 'true');
    line.append(figure, ' ', words, ' ', change);
    return { line, savings, ask, billed, change };
  });
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let shown = 0;
  let frame = 0;
  let changeFrom = null;
  let changeTimer = 0;

  // The figure counts to its new value, so a change is seen as well as read. With reduced motion it is simply there.
  function countTo(cents) {
    cancelAnimationFrame(frame);
    const from = shown;
    const put = value => {
      shown = value;
      for (const { savings } of headlines) savings.textContent = usd(value);
    };
    if (from === cents || calm.matches || document.hidden) return put(cents);
    put(from);
    const start = performance.now();
    const step = now => {
      const part = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
      put(part === 1 ? cents : Math.round(from + (cents - from) * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  // How much the last change was worth, beside the figure for a moment. A run of keystrokes adds up to one amount.
  function showChange(before, after) {
    clearTimeout(changeTimer);
    if (before !== null) changeFrom ??= before;
    const by = before === null ? 0 : after - changeFrom;
    const settle = () => {
      changeFrom = null;
      for (const { change } of headlines) {
        change.dataset.on = 'false';
        if (before === null) change.textContent = '';
      }
    };
    if (!by) return settle();
    for (const { change } of headlines) {
      change.textContent = `${by > 0 ? '+' : '-'}${usd(Math.abs(by))}`;
      change.dataset.way = by > 0 ? 'up' : 'down';
      change.dataset.on = 'true';
    }
    changeTimer = setTimeout(settle, CHANGE_MS);
  }

  // Meter: one bar as wide as the bill, cut into what is fair, what is above the benchmark and what is flagged.
  const meter = { bar: node('div', '', 'meter-bar'), strip: node('div', '', 'meter-bar'), parts: {} };
  meter.bar.setAttribute('role', 'img');
  const key = node('ul', '', 'meter-key');
  for (const part of PARTS) {
    const segment = node('span', '', 'meter-part');
    const slim = node('span', '', 'meter-part');
    const item = node('li');
    const swatch = node('span', '', 'swatch');
    const label = node('span');
    const value = node('strong');
    segment.dataset.part = part;
    slim.dataset.part = part;
    item.dataset.part = part;
    swatch.setAttribute('aria-hidden', 'true');
    item.append(swatch, label, ' ', value);
    meter.bar.append(segment);
    meter.strip.append(slim);
    key.append(item);
    meter.parts[part] = { segments: [segment, slim], label, value };
    // Pointing at a slice of the bar lights the bill lines it came from.
    for (const el of [segment, item]) {
      el.addEventListener('pointerenter', () => onTrace(part === 'target' ? [] : target.rows.filter(row => row[part] > 0).map(row => row.id)));
      el.addEventListener('pointerleave', () => onTrace([]));
    }
  }
  $('meter').prepend(headlines[0].line, meter.bar, key);
  $('money-strip').append(headlines[1].line, meter.strip);
  const setStrip = past => {
    $('money-strip').dataset.on = String(past);
    document.documentElement.dataset.strip = String(past);
  };
  const syncStrip = () => {
    const box = headlines[0].line.getBoundingClientRect();
    setStrip(box.height > 0 && box.bottom <= 0);
  };
  const stripWatcher = new IntersectionObserver(entries => {
    const { isIntersecting, boundingClientRect: box } = entries.at(-1);
    setStrip(!isIntersecting && box.height > 0 && box.bottom <= 0);
  });
  stripWatcher.observe(headlines[0].line);
  const resyncStrip = () => {
    syncStrip();
    stripWatcher.unobserve(headlines[0].line);
    stripWatcher.observe(headlines[0].line);
  };
  addEventListener('scroll', resyncStrip, { passive: true });
  addEventListener('resize', resyncStrip, { passive: true });
  const auditPanel = $('meter').closest('[data-panel]');
  if (auditPanel) {
    new MutationObserver(() => {
      if (auditPanel.hidden) setStrip(false);
      else resyncStrip();
    }).observe(auditPanel, { attributes: true, attributeFilter: ['hidden'] });
  }

  // Simulator: the same split as ledger rows, each bar starting where the last one ended.
  const ledger = node('dl', '', 'fair-ledger');
  const rows = Object.fromEntries(['billed', 'flagged', 'above', 'target', 'savings'].map(name => {
    const row = node('div', '', 'fair-row');
    const label = node('dt');
    const value = node('dd');
    const bar = node('span', '', 'fair-bar');
    const fill = node('span');
    const amount = node('span', '', 'money');
    row.dataset.part = name;
    bar.setAttribute('aria-hidden', 'true');
    if (name !== 'savings') bar.append(fill);
    value.append(bar, amount);
    row.append(label, value);
    ledger.append(row);
    return [name, { label, fill, amount }];
  }));
  const shareNote = node('p', '', 'ledger-note');
  const coverageNote = node('p', '', 'ledger-note');
  $('fair-math').replaceChildren(ledger, shareNote, coverageNote);

  const fplValue = node('p', '', 'fpl-value');
  const track = node('div', '', 'fpl-track');
  const marker = node('span', '', 'fpl-marker');
  const zones = Object.fromEntries(['full', 'sliding', 'negotiate'].map(name => {
    const zone = node('span', '', 'fpl-zone');
    zone.dataset.tier = name;
    track.append(zone);
    return [name, zone];
  }));
  track.append(marker);
  track.setAttribute('role', 'img');
  const ticks = node('div', '', 'fpl-ticks');
  const [tick200, tick400] = [node('span'), node('span')];
  ticks.append(tick200, tick400);
  ticks.setAttribute('aria-hidden', 'true');
  const tierName = node('p', '', 'fpl-tier');
  const tierText = node('p', '', 'fpl-text');
  const guideline = node('p', '', 'ledger-note');
  $('fair-scale').replaceChildren(fplValue, track, ticks, tierName, tierText, guideline);

  const percentButtons = TARGETS.map(value => {
    const button = node('button');
    button.type = 'button';
    button.dataset.percent = String(value);
    button.addEventListener('click', () => {
      percent = value;
      refresh();
      onTarget();
      onHousehold();
    });
    return button;
  });
  $('fair-percent').replaceChildren(...percentButtons);

  function paintMeter() {
    const share = amount => (target.billed ? (amount / target.billed) * 100 : 0);
    const [before, after] = t('meter.of', { billed: '\u0000' }).split('\u0000');
    for (const { ask, billed } of headlines) {
      ask.textContent = t('meter.ask');
      billed.replaceChildren(before, node('strong', usd(target.billed)), after);
    }
    countTo(target.savings);
    for (const id of ['meter', 'money-strip']) {
      $(id).dataset.empty = String(target.billed === 0);
      $(id).dataset.savings = String(target.savings > 0);
    }
    for (const part of PARTS) {
      const { segments, label, value } = meter.parts[part];
      for (const segment of segments) {
        segment.style.flexGrow = String(share(target[part]));
        segment.dataset.zero = String(target[part] === 0);
      }
      label.textContent = partLabel(part);
      value.textContent = usd(target[part]);
    }
    meter.bar.setAttribute('aria-label', t('meter.summary', { billed: usd(target.billed), flagged: usd(target.flagged), above: usd(target.above), target: usd(target.target) }));
  }

  function paintMath() {
    const share = amount => (target.billed ? `${(amount / target.billed) * 100}%` : '0%');
    const bar = (name, start, amount) => {
      rows[name].fill.style.left = share(start);
      rows[name].fill.style.width = share(amount);
    };
    bar('billed', 0, target.billed);
    bar('flagged', target.billed - target.flagged, target.flagged);
    bar('above', target.target, target.above);
    bar('target', 0, target.target);
    const less = amount => (amount ? `-${usd(amount)}` : usd(0));
    for (const [name, label, text] of [
      ['billed', t('meter.billed'), usd(target.billed)], ['flagged', t('fair.minusFlagged'), less(target.flagged)],
      ['above', t('fair.minusAbove', { percent }), less(target.above)], ['target', t('meter.target'), usd(target.target)],
      ['savings', t('meter.title'), usd(target.savings)],
    ]) {
      rows[name].label.textContent = label;
      rows[name].amount.textContent = text;
    }
    shareNote.textContent = t('fair.share', { patient: usd(target.patient), share: usd(target.patientSavings) });
    coverageNote.textContent = t('fair.coverage', { compared: target.compared, total: target.rows.length });
    percentButtons.forEach((button, index) => {
      button.textContent = t('fair.percentOf', { percent: TARGETS[index] });
      button.setAttribute('aria-pressed', String(TARGETS[index] === percent));
    });
  }

  function paintTier() {
    const figure = percentText(tier);
    const [before, after] = t(tier.justOver ? 'fair.fplOver' : 'fair.fpl', { percent: '\u0000' }).split('\u0000');
    fplValue.replaceChildren(before, node('strong', figure), after);
    for (const [name, zone] of Object.entries(zones)) {
      zone.textContent = t(`tier.${name}Short`);
      zone.dataset.current = String(name === tier.tier);
    }
    marker.style.left = `${Math.min(tier.percentTenths / SCALE_TENTHS, 1) * 100}%`;
    tick200.textContent = `200% $${whole(tier.freeCare)}`;
    tick400.textContent = `400% $${whole(tier.sliding)}`;
    track.setAttribute('aria-label', `${t('fair.scale')}. ${t('fair.scaleValue', { percent: figure, tier: t(`tier.${tier.tier}`), full: usd(tier.freeCare), sliding: usd(tier.sliding) })}`);
    tierName.textContent = t(`tier.${tier.tier}`);
    tierName.dataset.tier = tier.tier;
    tierText.textContent = tier.tier === 'negotiate' ? t('tier.negotiateText') : t(`tier.${tier.tier}Text`, { balance: usd(target?.patient ?? 0) });
    guideline.textContent = t('fair.guideline', { guideline: usd(tier.guideline), people: people(tier.size) });
  }

  function why(row) {
    if (row.reason) return t(`why.${row.reason}`, row.reason === 'network' ? { percent } : {});
    if (row.basis !== 'benchmark') return t(`why.${row.basis}`);
    return t(row.above > 0 ? 'why.benchmark' : 'why.below', { percent });
  }

  function paintLines() {
    const table = node('table');
    const headers = ['fair.line', 'fair.billed', 'fair.rate', 'fair.times', 'fair.target', 'fair.why'].map(name => t(name));
    table.setAttribute('aria-label', t('fair.lines'));
    table.setAttribute('role', 'table');
    const headRow = table.createTHead().insertRow();
    headRow.parentElement.setAttribute('role', 'rowgroup');
    headRow.setAttribute('role', 'row');
    headers.forEach(text => {
      const th = node('th', text);
      th.scope = 'col';
      th.setAttribute('role', 'columnheader');
      headRow.append(th);
    });
    const body = table.createTBody();
    body.setAttribute('role', 'rowgroup');
    for (const row of target.rows) {
      const tr = body.insertRow();
      tr.setAttribute('role', 'row');
      const name = node('span');
      name.append(node('span', `${row.id.replace('line-', 'L')} `, 'code'), codeName(row.code, language()));
      cell(tr, headers[0], name);
      cell(tr, headers[1], usd(row.billed), 'money');
      cell(tr, headers[2], row.rate === null ? t('bill.none') : usd(row.rate * row.units), row.rate === null ? 'money rate-unavailable' : 'money');
      cell(tr, headers[3], row.multipleTenths === null ? t('bill.none') : multipleText(row.multipleTenths), row.multipleTenths === null ? 'money rate-unavailable' : 'money');
      cell(tr, headers[4], usd(row.target), 'money');
      cell(tr, headers[5], why(row), 'fair-why');
    }
    const wrap = node('div', '', 'table-wrap');
    wrap.append(table);
    $('fair-lines-table').replaceChildren(wrap);
  }

  function refresh() {
    const before = target?.savings ?? null;
    target = fairTarget(bill.snapshot, bill.report, percent, bill.kept);
    if (before !== target.savings) showChange(before, target.savings);
    paintMeter();
    paintMath();
    paintTier();
    paintLines();
  }

  function setHousehold(change) {
    try {
      const next = { ...household, ...change };
      tier = charityTier(next);
      Object.assign(household, next);
    } catch { return false; }
    paintTier();
    onHousehold();
    return true;
  }

  function setSize(size) {
    const valid = setHousehold({ size });
    $('fair-size').setAttribute('aria-invalid', String(!valid));
    if (valid) syncSize();
  }

  function syncSlider() {
    const slider = $('fair-slider');
    slider.value = household.income / 100;
    slider.style.setProperty('--fill', `${(slider.valueAsNumber / Number(slider.max)) * 100}%`);
  }

  function syncSize() {
    if (document.activeElement !== $('fair-size')) $('fair-size').value = household.size;
    $('fair-fewer').disabled = household.size === 1;
    $('fair-more').disabled = household.size === MAX_HOUSEHOLD;
  }

  $('fair-size').max = MAX_HOUSEHOLD;
  $('fair-size').addEventListener('input', () => setSize($('fair-size').valueAsNumber));
  $('fair-size').addEventListener('change', () => {
    $('fair-size').value = household.size;
    $('fair-size').setAttribute('aria-invalid', 'false');
  });
  for (const [id, step] of [['fair-fewer', -1], ['fair-more', 1]]) $(id).addEventListener('click', () => {
    setSize(household.size + step);
    $('fair-size').value = household.size;
  });
  $('fair-region').addEventListener('change', () => setHousehold({ region: $('fair-region').value }));
  $('fair-income').addEventListener('input', () => {
    const income = readDollars($('fair-income').value);
    const valid = income !== null && setHousehold({ income });
    $('fair-income').setAttribute('aria-invalid', String(!valid));
    if (valid) syncSlider();
    else fplValue.replaceChildren(t('fair.badIncome'));
  });
  $('fair-income').addEventListener('change', () => {
    $('fair-income').value = whole(household.income);
    $('fair-income').setAttribute('aria-invalid', 'false');
    paintTier();
  });
  $('fair-slider').addEventListener('input', () => {
    setHousehold({ income: $('fair-slider').valueAsNumber * 100 });
    $('fair-income').value = whole(household.income);
    $('fair-income').setAttribute('aria-invalid', 'false');
    syncSlider();
  });
  $('fair-form').addEventListener('submit', event => event.preventDefault());

  function translateControls() {
    $('fair-region').replaceChildren(...REGIONS.map(name => option(name, t(name === 'contiguous' ? 'region.contiguousShort' : `region.${name}`))));
    $('fair-region').value = household.region;
    syncSize();
    syncSlider();
  }
  translateControls();

  return {
    // `fresh` means a different bill: the figure counts up from zero, and there is no earlier amount to compare it with.
    update(snapshot, report, { kept, fresh = false }) {
      bill = { snapshot, report, kept };
      if (fresh) {
        target = null;
        shown = 0;
      }
      refresh();
    },
    target: () => target,
    repaint() {
      translateControls();
      refresh();
    },
    assistance: () => ({ tier, target }),
    percentLabel: () => percentText(tier),
  };
}
