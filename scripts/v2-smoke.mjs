// v2 headless Chromium smoke test at desktop (1280x800) and mobile (390x844): the
// scenario switcher, planted errors, the practice bill composer, the fair target and
// charity care simulator, the dispute letter, both languages, What's new, the guided
// tour and the summary card. New features are driven with real pointer and keyboard
// input. Zero console or page errors, external requests or horizontal overflow.
// Run: node scripts/v2-smoke.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { UI } from '../src/i18n.js';
import { verifyBundle } from '../src/exchange.js';
import { serve } from './serve.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const scratchRoot = join(root, '.browser-scratch');
const chromeBin = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

class Session {
  id = 0;
  pending = new Map();
  handlers = new Map();

  constructor(socket) {
    this.socket = socket;
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      const pending = this.pending.get(message.id);
      if (pending) {
        clearTimeout(pending.timer);
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result);
      } else {
        for (const handler of this.handlers.get(message.method) || []) handler(message.params, message.sessionId);
      }
    });
    socket.addEventListener('close', () => {
      for (const { timer, reject } of this.pending.values()) {
        clearTimeout(timer);
        reject(new Error('Chrome disconnected'));
      }
      this.pending.clear();
    });
  }

  command(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timed out: ${method}`));
      }, 12_000);
      this.pending.set(id, { timer, resolve, reject, method });
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, new Set());
    this.handlers.get(method).add(handler);
    return () => this.handlers.get(method).delete(handler);
  }
}

async function waitFor(read, description) {
  const end = Date.now() + 10_000;
  let last;
  do {
    try {
      const value = await read();
      if (value) return value;
    } catch (error) { last = error; }
    await delay(60);
  } while (Date.now() < end);
  throw new Error(`No ${description}${last ? ` (${last.message})` : ''}`);
}

function mark(name) { console.log(`PASS ${name}`); }

async function runViewport(cdp, app, scratch, width, height) {
  const { browserContextId } = await cdp.command('Target.createBrowserContext');
  const { targetId } = await cdp.command('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp.command('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.command(method, params, sessionId);
  const targetSessions = new Set([sessionId]);
  const unsub = [];
  const events = { console: [], page: [], external: [] };
  unsub.push(cdp.on('Network.requestWillBeSent', (event, id) => {
    if (!targetSessions.has(id)) return;
    const url = new URL(event.request.url);
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== app.origin) events.external.push(url.href);
  }));
  unsub.push(cdp.on('Log.entryAdded', ({ entry }, id) => {
    if (targetSessions.has(id) && entry.level === 'error') events.console.push(entry.text);
  }));
  unsub.push(cdp.on('Runtime.consoleAPICalled', ({ type, args }, id) => {
    if (targetSessions.has(id) && ['error', 'assert'].includes(type)) events.console.push(args.map(arg => arg.value || arg.description).join(' '));
  }));
  unsub.push(cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }, id) => {
    if (targetSessions.has(id)) events.page.push(exceptionDetails.exception?.description || exceptionDetails.text);
  }));
  unsub.push(cdp.on('Target.attachedToTarget', ({ sessionId: worker, targetInfo, waitingForDebugger }, parent) => {
    if (parent !== sessionId) return;
    targetSessions.add(worker);
    void (async () => {
      try {
        if (waitingForDebugger) await cdp.command('Runtime.runIfWaitingForDebugger', {}, worker);
        await Promise.allSettled(['Network.enable', 'Runtime.enable', 'Log.enable'].map(method => cdp.command(method, {}, worker)));
      } catch (error) { events.page.push(error.message); }
    })();
  }));

  async function evaluate(expression) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  }
  const wait = (expression, label) => waitFor(() => evaluate(expression), label);
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const text = selector => evaluate(`${q(selector)}?.textContent`);
  const value = selector => evaluate(`${q(selector)}?.value`);
  const click = selector => evaluate(`${q(selector)}.click()`);
  const route = `${app.origin}/clearbill/`;
  const downloads = join(scratch, `downloads-${width}`);

  // Real input: scroll to the control, let the page come to rest, prove the control is what sits under the pointer,
  // press it, and prove the press reached it. A page that starts moving in between is aimed at again, as a person would.
  async function press(selector) {
    const aim = () => evaluate(`(async () => {
      const el = ${q(selector)};
      if (!el || el.disabled) return null;
      const box = el.getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const spot = () => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
      const first = spot();
      for (let look = 0; look < 4; look += 1) {
        await new Promise(resolve => setTimeout(resolve, 25));
        const now = spot();
        if (now.x !== first.x || now.y !== first.y) return null;
      }
      if (!el.contains(document.elementFromPoint(first.x, first.y))) return null;
      window.pressLanded = false;
      el.addEventListener('click', () => { window.pressLanded = true; }, { capture: true, once: true });
      return first;
    })()`);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const point = await waitFor(aim, `clickable ${selector}`);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', { type, ...point, ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }) });
      }
      for (let look = 0; look < 10; look += 1) {
        if (await evaluate('window.pressLanded')) return;
        await delay(40);
      }
    }
    throw new Error(`Pressing ${selector} never reached it`);
  }
  const keys = { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27, Tab: 9 };
  async function key(name) {
    const event = { key: name, code: name, windowsVirtualKeyCode: keys[name] };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event, ...(name === 'Enter' ? { text: '\r' } : {}) });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  }
  // Replace what is in a field the way a person would: click it, select it, type over it.
  async function type(selector, value) {
    await press(selector);
    await evaluate(`${q(selector)}.select()`);
    if (value) await send('Input.insertText', { text: value });
    else await evaluate(`(() => { const el = ${q(selector)}; el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  }
  async function select(selector, value) {
    await evaluate(`(() => { const el = ${q(selector)}; el.focus(); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    assert.equal(await evaluate(`${q(selector)}?.value`), value, `${selector} offers ${value}`);
  }
  const kinds = () => evaluate(`[...document.querySelectorAll('#findings .finding')].map(el => el.dataset.kind)`);
  const rowCount = () => evaluate(`document.querySelectorAll('#ledger tbody tr:not(.line-editor)').length`);
  const inView = selector => evaluate(`(() => { const r = ${q(selector)}?.getBoundingClientRect(); return Boolean(r && r.width && r.top >= 0 && r.bottom <= innerHeight); })()`);
  const settled = async (selector, label) => wait(`(() => { const r = ${q(selector)}?.getBoundingClientRect(); return Boolean(r && r.width && r.top >= 0 && r.top < innerHeight); })()`, `${label} on screen`);

  // On screen and not under the money strip, which lets clicks through and so never blocks a press.
  const uncovered = (selector, label) => wait(`(() => {
    const strip = ${q('#money-strip')}, r = ${q(selector)}.getBoundingClientRect();
    return r.height > 0 && r.top >= (strip.dataset.on === 'true' ? strip.getBoundingClientRect().bottom : 0) && r.top < innerHeight;
  })()`, `${label} in clear view`);

  // The pictures in the README and the patch notes come from a passing run at the size a laptop shows.
  async function picture(name) {
    if (width !== 1280) return;
    await delay(900);
    const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(root, 'docs', `${name}.png`), Buffer.from(data, 'base64'));
  }

  async function fit(label) {
    const { scroll, client } = await evaluate('({scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth})');
    assert(scroll <= client && width - client >= 0 && width - client <= 24,
      `${label}: document width ${scroll}, layout viewport ${client}, emulated width ${width}`);
  }

  try {
    await Promise.all(['Page.enable', 'Network.enable', 'Runtime.enable', 'Log.enable'].map(method => send(method)));
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await mkdir(downloads, { recursive: true });
    await cdp.command('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId, downloadPath: downloads });
    await send('Page.navigate', { url: route });
    await wait(`${q('#case-title')}?.textContent && document.readyState === 'complete'`, 'ready ClearBill document');
    await wait(`${q('.meter-savings strong')}.textContent === '$567.76'`, 'the headline counted up to its amount');
    await picture('first-screen');
    // Nobody should have to scroll to find the money, on a laptop or a phone, in either language.
    for (const language of ['es', 'en']) {
      await press(`[data-ui-language=${language}]`);
      const { scrolled, bottom } = await evaluate(`({ scrolled: scrollY, bottom: Math.round(${q('.meter-head')}.getBoundingClientRect().bottom) })`);
      assert.equal(scrolled, 0);
      assert(bottom <= height - 24, `${language}: the amount to question ends at ${bottom} of ${height}`);
      await fit(`${language} first screen`);
    }

    // 1. Scenario switcher: all four fictional bills with their live flag counts.
    const expected = [['demo-er', 'ER visit', '4'], ['demo-imaging', 'Outpatient imaging', '1'],
      ['demo-clean', 'Routine follow-up', '0'], ['demo-surprise', 'Out-of-network ER & imaging', '3']];
    for (const [id, name, count] of expected) {
      await click(`[data-case=${id}]`);
      await wait(`${q('#case-title')}.textContent === ${JSON.stringify(name)}`, `case ${id}`);
      assert.equal(await text('#finding-count'), count, `${id} flag count`);
      assert.equal(await evaluate(`${q(`[data-case=${id}]`)}.getAttribute('aria-pressed')`), 'true');
      await fit(`${id} audit`);
    }
    assert.equal(await evaluate('document.querySelectorAll("#case-list [data-case]").length'), 4);
    assert.match(await text('#findings'), /Possible surprise out-of-network charge/);
    assert.match(await text('#findings'), /No Surprises Act/);
    mark(`${width}x${height} scenario switcher: 4 fictional bills with live flag counts 4/1/0/3`);

    // 2. Dispute letter builder on the surprise bill.
    await click('[data-view=letter]');
    await wait(`!${q('#letter-panel')}.hidden`, 'letter panel');
    const letter = await value('#letter-output');
    assert.match(letter, /^\[Your name\]/);
    assert.match(letter, /Dear Billing Office,/);
    assert.match(await text('#letter-panel .caveat'), /Educational template, not legal or medical advice\./);
    assert.match(letter, /Possible surprise out-of-network charge \(lines L3\)/);
    assert.match(letter, /Repeated charge \(lines L1, L2\)/);
    assert.match(letter, /Possible unbundling \(lines L5, L6\)/);
    assert.match(letter, /Out-of-network provider \/ \$1,150\.00/);
    await fit('letter view');
    await click('#letter-download');
    const letterFile = await waitFor(() => readFile(join(downloads, 'clearbill-demo-surprise-letter.txt'), 'utf8').catch(() => null), 'letter download');
    assert.equal(letterFile.trimEnd(), letter.trimEnd());
    await click('#letter-copy');
    await wait(`${q('#letter-status')}.textContent.length > 0`, 'letter copy status');
    await evaluate(`(() => { const el = ${q('#letter-output')}; el.value = 'Custom draft note\\n' + el.value; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    assert.match(await value('#letter-output'), /^Custom draft note/);
    await click('[data-view=audit]');
    await click('[data-view=letter]');
    await wait(`!${q('#letter-panel')}.hidden`, 'letter panel after tab switch');
    assert.match(await value('#letter-output'), /^Custom draft note/);
    await click('#letter-reset');
    assert.equal((await value('#letter-output')).trimEnd(), letter.trimEnd());
    assert.match(await text('#letter-status'), /Letter reset/);
    mark(`${width}x${height} letter builder: deterministic letter, live edit + reset, download matches preview, copy status shown`);

    // The letter follows the scenario switcher.
    await click('[data-view=audit]');
    await click('[data-case=demo-clean]');
    await click('[data-view=letter]');
    await wait(`!${q('#letter-panel')}.hidden`, 'letter panel again');
    assert.match(await value('#letter-output'), /No line was flagged by the fictional audit screens/);
    await click('[data-case=demo-surprise]');
    await click('[data-view=audit]');
    mark(`${width}x${height} letter rebuilds from the selected scenario`);

    // 3. Guided tour: start, step through all six steps, finish; then Esc.
    await click('#tour-start');
    await wait(`!${q('#tour')}.hidden`, 'tour open');
    assert.equal(await text('#tour-count'), 'Step 1 of 6');
    assert.equal(await text('#tour-title'), 'Pick a fictional bill');
    assert.equal(await evaluate(`document.activeElement.id`), 'tour-title');
    assert.equal(await evaluate(`Boolean(${q('.tour-spotlight')})`), true);
    await fit('tour step 1');
    const covers = () => evaluate(`(() => {
      const card = ${q('.tour-card')}.getBoundingClientRect(), target = ${q('.tour-spotlight')}.getBoundingClientRect();
      return card.left < target.right && target.left < card.right && card.top < target.bottom && target.top < card.bottom;
    })()`);
    assert.equal(await covers(), false, 'the first card leaves the bills visible');
    for (const [step, title] of [[2, 'Read the audit flags'], [3, 'Make the bill your own'], [4, 'Know what to ask for'], [5, 'Open the letter builder'], [6, 'Export or share the audit']]) {
      await click('#tour-next');
      assert.equal(await text('#tour-count'), `Step ${step} of 6`);
      assert.equal(await text('#tour-title'), title);
      assert.equal(await evaluate(`Boolean(${q('.tour-spotlight')})`), true, `step ${step} spotlight`);
      if (step >= 3 && step <= 5) assert.equal(await covers(), false, `the step ${step} card leaves its target visible`);
      await fit(`tour step ${step}`);
    }
    assert.equal(await text('#tour-next'), 'Finish');
    await click('#tour-next');
    await wait(`${q('#tour')}.hidden`, 'tour closed after finish');
    assert.equal(await evaluate('document.activeElement.id'), 'tour-start');
    assert.equal(await evaluate(`Boolean(${q('.tour-spotlight')})`), false);
    await click('#tour-start');
    await wait(`!${q('#tour')}.hidden`, 'tour reopen');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await wait(`${q('#tour')}.hidden`, 'tour closed by Escape');
    assert.equal(await evaluate('document.activeElement.id'), 'tour-start');
    mark(`${width}x${height} guided tour: 6 steps, every target found and left visible, finish and Escape both restore focus`);

    // 4. Shareable audit summary card exports (Markdown + JSON).
    await click('#export-details summary');
    await click('#export-summary-md');
    const md = await waitFor(() => readFile(join(downloads, 'clearbill-demo-surprise-summary-card.md'), 'utf8').catch(() => null), 'markdown card download');
    assert.match(md, /^# ClearBill audit summary card/);
    assert.match(md, /\*\*Out-of-network ER & imaging\*\* \(demo-surprise\)/);
    assert.match(md, /Review flags: 3 - Balance checks: 4 of 4 match/);
    assert.match(md, /\| Patient responsibility \| \$1,477\.00 \|/);
    await click('#export-summary-json');
    const json = await waitFor(() => readFile(join(downloads, 'clearbill-demo-surprise-summary-card.json'), 'utf8').catch(() => null), 'json card download');
    const doc = JSON.parse(json);
    assert.equal(doc.schema, 'clearbill-summary-card-v1');
    assert.equal(doc.ruleVersion, 'clearbill-2026q4-v2');
    assert.equal(doc.reviewCount, 3);
    assert.equal(doc.findings.length, 3);
    assert.equal(doc.findings.find(row => row.kind === 'out-of-network').source, 'nsa');
    assert(doc.balances.every(row => row.matches));
    assert.match(await text('#export-status'), /JSON summary card downloaded/);
    await fit('export panel');
    mark(`${width}x${height} summary card: Markdown and JSON downloads verified against the live audit`);

    // 5. Worksheet still renders the new scenario in both languages.
    await click('[data-view=worksheet]');
    await wait(`!${q('#worksheet-panel')}.hidden`, 'worksheet panel');
    assert.match(await text('#worksheet-body'), /out of network|fuera de la red/i);
    await click('[data-language=es]');
    assert.match(await text('#worksheet-title'), /factura detallada/);
    await fit('worksheet');
    await click('[data-language=en]');
    assert.match(await text('#worksheet-title'), /itemized/i);
    await click('[data-view=audit]');
    mark(`${width}x${height} worksheet renders the new scenario in English and Spanish`);

    // 6. The first screen's one button: a clean bill with one classic error in it, caught and in view inside three seconds.
    await evaluate(`${q('.masthead')}.scrollIntoView({ behavior: 'instant' })`);
    for (const [index, [kind, title]] of [['ptp-pair-review', 'Possible unbundling'], ['exact-duplicate', 'Repeated charge'], ['mue-units', 'Units above the reference'], ['out-of-network', 'Possible surprise out-of-network charge']].entries()) {
      const started = Date.now();
      await press('#hero-plant');
      await wait(`${q('#composer-result .stamp')}?.textContent === 'Caught' && ${q('#composer-result p')}.textContent.startsWith(${JSON.stringify(title)})`, `${kind} caught`);
      await settled('#composer-result .stamp', 'the stamp');
      const took = Date.now() - started;
      assert(took < 3000, `${kind} took ${took} ms`);
      assert.deepEqual(await kinds(), [kind], 'one mistake, one flag');
      assert.equal(await text('#finding-count'), '1');
      assert.equal(await text('#case-title'), 'Practice bill');
      assert.equal(await evaluate(`${q('[data-part=flagged].meter-part')}.dataset.zero`), 'false', 'the meter shows a flagged slice');
      if (index) continue;
      // The add form has to start on this bill's own date: the pair, unit and repeat rules only compare lines from one day.
      assert.equal(await value('#composer-day'), '2026-11-03', 'a new line starts on the date of the bill just opened');
      await wait(`${q('.meter-savings strong')}.textContent === '$2,713.40'`, 'the headline counted up to the planted error');
      assert.equal(await text('.meter-head .meter-change'), '+$2,713.40');
      await picture('planted-error');
      assert.deepEqual(await evaluate(`[...document.querySelectorAll('#ledger tr.line-highlight')].map(row => row.id)`), ['bill-line-4', 'bill-line-5']);
      await fit('planted error');
    }
    assert.equal(await inView('#meter .meter-bar'), true, 'the meter is on screen with the stamp');
    await press('#composer-show');
    await wait(`document.activeElement.dataset.kind === 'out-of-network'`, 'focus on the flag');
    await uncovered('#findings .finding', 'the flag');
    await press('#composer-undo');
    assert.equal(await text('#finding-count'), '0', 'Undo takes the planted error back off');
    assert.equal(await evaluate(`Boolean(${q('.stamp')})`), false);
    // An error added by hand, with nothing but a code and a price, is caught against the lines already there.
    await type('#composer-code', '36415');
    await key('Enter');
    await type('#composer-charge', '11');
    await press('#composer-add');
    assert.deepEqual(await kinds(), ['exact-duplicate'], 'the same blood draw billed again by hand');
    await press('#composer-undo');
    assert.equal(await text('#finding-count'), '0');
    // The timing above ran with the page's real motion. From here on motion is reduced, which every scroll must also respect.
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    mark(`${width}x${height} planted errors: four kinds, one flag each, caught and on screen in under 3 seconds, undone in one press`);

    // 7. The red pen: every questioned charge has a box, and unticking one moves the headline, the bar, the letter and the worksheet.
    await click('[data-case=demo-er]');
    const money = async () => [await text('.meter-savings strong'), await text('[data-part=flagged].fair-row .money'), await text('[data-part=above].fair-row .money'), await text('[data-part=target].fair-row .money')];
    const penned = () => evaluate(`Object.fromEntries([...document.querySelectorAll('#ledger tr[data-pen]')].filter(row => row.dataset.pen).map(row => [row.id.slice(-1), row.dataset.pen + ' ' + row.querySelector('.line-target').lastChild.textContent]))`);
    const boxes = () => evaluate(`[...document.querySelectorAll('#ledger [data-ask]')].filter(box => !box.parentElement.hidden).map(box => box.dataset.ask.slice(-1)).join('')`);
    assert.equal((await text('.meter-head')).replace(/\s+/g, ' ').trim(), '$567.76 to question of $2,453.00 billed');
    assert.deepEqual(await penned(), { 2: 'above $246.52', 4: 'flagged $0.00', 5: 'above $20.36', 6: 'flagged $0.00', 7: 'above $20.36' });
    assert.equal(await boxes(), '24567', 'a charge nobody questions has no box');
    await evaluate(`${q('[data-ask=line-4]')}.dataset.probe = 'same box'`);
    await press('[data-ask=line-4]');
    assert.deepEqual(await money(), ['$528.76', '-$120.00', '-$408.76', '$1,924.24'], 'the $39.00 test alone leaves the total');
    assert.equal(await evaluate(`document.activeElement.dataset.probe`), 'same box', 'the box keeps its place and its focus');
    assert.equal((await penned())[4], undefined);
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('.meter-change')].map(el => [el.textContent, el.dataset.way, el.dataset.on].join(' '))`), ['-$39.00 down true', '-$39.00 down true']);
    assert.equal(await text('#finding-count'), '4', 'the audit itself does not change');
    assert.equal(await evaluate(`[...document.querySelectorAll('.finding[data-asked=false]')].map(el => el.dataset.kind).join()`), 'ptp-pair-review');
    assert.match(await text('.finding[data-asked=false]'), /Left out of your letter/);
    await click('[data-view=letter]');
    assert.doesNotMatch(await value('#letter-output'), /unbundling|82947/, 'an accepted charge is never questioned in the letter');
    assert.match(await value('#letter-output'), /3\. Units above the reference/);
    assert.match(await value('#letter-output'), /above 200% of the Medicare clinician rate:[\s\S]*L2 \/ 99284 .* \/ \$460\.00 \/ Medicare rate \$123\.26/, 'a ticked charge no rule flagged is asked about too');
    await click('[data-view=worksheet]');
    assert.doesNotMatch(await text('#worksheet-body'), /already included|bundled/i);
    assert.match(await text('#worksheet-body'), /How was the price set for each clinician charge above the Medicare rate/);
    await click('[data-view=audit]');
    await press('[data-ask=line-2]');
    assert.equal(await text('.meter-savings strong'), '$315.28', '$528.76 less the $213.48 above the benchmark on line 2');
    await click('[data-view=letter]');
    assert.doesNotMatch(await value('#letter-output'), /L2 \//, 'an accepted price leaves the letter');
    await click('[data-view=audit]');
    // One accepted film leaves its group: the other two stay in the letter, and two are within the unit limit.
    await click('[data-case=demo-er]');
    await press('[data-ask=line-6]');
    assert.equal(await text('.meter-savings strong'), '$447.76');
    assert.equal(await evaluate(`[...document.querySelectorAll('.finding[data-asked=false]')].map(el => el.dataset.kind).join()`), 'exact-duplicate,mue-units');
    await click('[data-view=letter]');
    assert.match(await value('#letter-output'), /Similar same-day charges \(lines L5, L7\)/);
    assert.doesNotMatch(await value('#letter-output'), /\bL6\b|Units above the reference/, 'an accepted charge is not named beside the others');
    // With its one line accepted, the self-pay bill no longer argues with its estimate, in either language.
    const estimate = { en: /written estimate/, es: /estimaci\u00f3n (?:escrita de este|escrita para)/ };
    await click('[data-view=audit]');
    await click('[data-case=demo-imaging]');
    for (const accepted of [false, true]) {
      if (accepted) await press('[data-ask=line-1]');
      await click('[data-view=worksheet]');
      for (const [language, words] of Object.entries(estimate)) {
        await click(`[data-language=${language}]`);
        assert.equal(words.test(await text('#worksheet-body')), !accepted, `${language} worksheet, ${accepted ? 'nothing' : 'everything'} ticked`);
      }
      await click('[data-language=en]');
      await click('[data-view=audit]');
    }
    assert.equal(await text('.meter-savings strong'), '$0.00');
    await click('[data-case=demo-er]');
    await press('[data-ask=line-4]');
    await press('[data-ask=line-2]');
    // Far down the bill the headline has scrolled away, and the strip carries the same figure.
    await wait(`${q('#money-strip')}.dataset.on === String(${q('.meter-head')}.getBoundingClientRect().bottom <= 0)`, 'the strip to match where the headline is');
    await evaluate(`${q('#settlement')}.scrollIntoView({ block: 'end' })`);
    await wait(`${q('#money-strip')}.dataset.on === 'true' && getComputedStyle(${q('#money-strip')}).visibility === 'visible'`, 'the money strip');
    // Returning from a hidden tab straight to below the headline must still turn the strip on.
    await click('[data-view=letter]');
    await wait(`${q('#money-strip')}.dataset.on === 'false'`, 'the strip off outside Audit');
    await evaluate(`(() => { ${q('[data-view=audit]')}.click(); ${q('#settlement')}.scrollIntoView({ block: 'end' }); })()`);
    await wait(`${q('#money-strip')}.dataset.on === 'true' && getComputedStyle(${q('#money-strip')}).visibility === 'visible'`, 'the money strip after returning from a hidden tab');
    assert.match((await text('.strip-head')).replace(/\s+/g, ' '), /^\$315\.28 to question of \$2,453\.00 billed/);
    await press('#customize-bill');
    assert.deepEqual([await text('.meter-savings strong'), Object.keys(await penned()).join('')], ['$315.28', '567'], 'a copy keeps what was accepted');
    await press('[data-ask=line-4]');
    assert.equal(await text('.meter-savings strong'), '$354.28');
    await press('#composer-undo');
    assert.equal(await text('.meter-savings strong'), '$315.28', 'Undo covers a tick');
    await fit('ticked bill');
    await click('[data-case=demo-er]');
    assert.equal(await text('.meter-savings strong'), '$567.76', 'opening the case again starts fresh');
    await click('[data-case=demo-clean]');
    assert.deepEqual([await text('.meter-savings strong'), await boxes(), await evaluate(`${q('#meter')}.dataset.savings`)], ['$0.00', '', 'false']);
    mark(`${width}x${height} red pen: five boxes, exact amounts, letter and worksheet follow, strip on screen, copies and Undo keep it`);

    // 8. Practice bill composer: copy a case, edit it live, add, duplicate, remove, undo.
    await click('[data-case=demo-er]');
    await press('#customize-bill');
    assert.equal(await text('#case-title'), 'Practice bill');
    assert.equal(await text('#finding-count'), '4', 'an untouched copy audits like the original');
    assert.equal(await text('.meter-savings strong'), '$567.76');
    assert.match(await text('#composer-result'), /Copied ER visit\./);
    assert.equal(await evaluate(`${q('#edit-details')}.hidden && ${q('#customize-bill')}.hidden`), true);
    await fit('copied bill');

    const charge = '#bill-line-4 [data-field=billed]';
    await evaluate(`${q(charge)}.dataset.probe = 'same element'`);
    await type(charge, '$1,039');
    assert.equal(await evaluate('document.activeElement.dataset.probe'), 'same element', 'the field being typed in is never rebuilt');
    assert.equal(await value(charge), '$1,039');
    assert.equal(await text('.meter-billed strong'), '$3,453.00', 'totals follow each keystroke');
    assert.equal(await text('[data-part=flagged].fair-row .money'), '-$1,159.00');
    assert.match(await text('#settlement'), /4 of 4 balance checks match/);
    await type(charge, '');
    assert.equal(await evaluate(`${q(charge)}.getAttribute('aria-invalid')`), 'true');
    assert.match(await text('#composer-status'), /Enter a charge from \$0/);
    assert.equal(await text('.meter-billed strong'), '$3,453.00', 'a half typed amount keeps the last valid bill');
    await key('Tab');
    assert.equal(await value(charge), '1,039.00');
    assert.equal(await evaluate(`${q(charge)}.hasAttribute('aria-invalid')`), false);
    await press('#composer-undo');
    assert.equal(await text('.meter-billed strong'), '$2,453.00', 'one Undo takes back the whole edit');

    await type('#bill-line-1 [data-field=units]', '3');
    assert.equal(await evaluate(`JSON.stringify([...document.querySelectorAll('#findings .finding')].map(el => el.dataset.lines))`), '["line-5 line-6","line-5 line-6 line-7","line-3 line-4","line-5 line-6 line-7"]', 'a facility line has no practitioner unit limit');
    await type('#bill-line-2 [data-field=units]', '4');
    assert.equal(await text('#finding-count'), '5', 'units over the reference fire while typing');

    await press('#bill-line-7 [data-field=remove]');
    assert.equal(await rowCount(), 6);
    assert.equal(await evaluate(`document.activeElement.getAttribute('aria-label')`), 'Remove line 6', 'focus stays with the lines');
    assert.match(await text('#composer-status'), /^Line 7 removed\. \d flags?\.$/);

    // Code picker: search by a plain word, choose with the keyboard, see the Medicare rate before adding.
    await press('#composer-code');
    assert.equal(await evaluate(`document.querySelectorAll('#composer-codes [role=option]').length`), 23);
    await send('Input.insertText', { text: 'mri' });
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('#composer-codes [role=option]')].map(el => [...el.children].map(part => part.textContent))`),
      [['70551', 'Brain MRI without contrast', '$196.03'], ['72148', 'Lower-spine MRI without contrast', '$192.38']]);
    assert.equal(await inView('#composer-codes'), true, 'the list opens on screen');
    await fit('open code picker');
    await key('ArrowDown');
    assert.equal(await evaluate(`${q('#composer-code')}.getAttribute('aria-activedescendant')`), 'composer-code-72148');
    await key('Enter');
    assert.equal(await value('#composer-code'), '72148 Lower-spine MRI without contrast');
    assert.equal(await evaluate(`${q('#composer-codes')}.hidden`), true);
    assert.match(await text('#composer-rate'), /^Medicare \$192\.38 per unit\. This charge is 5\.1x\.$/);
    assert.equal(await rowCount(), 6, 'choosing a code does not add it');
    await press('#composer-add');
    assert.equal(await rowCount(), 7);
    assert.match(await text('#bill-line-7'), /Lower-spine MRI without contrast/);
    assert.match(await text('#composer-status'), /^Line 7 added\./);

    await type('#composer-code', 'zebra');
    assert.match(await text('#composer-codes'), /No match/);
    await press('#composer-add');
    assert.equal(await rowCount(), 7, 'nothing is added without a service');
    assert.match(await text('#composer-status'), /Choose a service from the list/);
    assert.equal(await evaluate('document.activeElement.id'), 'composer-code');

    // Out of network, a facility fee and a doubled line, all from the add form.
    const before = await text('#finding-count');
    await type('#composer-code', '36415');
    await key('Tab');
    await select('#composer-network', 'out');
    await press('#composer-facility');
    await press('#composer-twice');
    await press('#composer-add');
    assert.equal(await rowCount(), 9);
    assert.match(await text('#bill-line-9'), /Out-of-network hospital/);
    assert.equal(Number(await text('#finding-count')), Number(before) + 3, 'one repeat and two out-of-network flags');
    assert.equal(await evaluate(`${q('#composer-twice')}.checked`), false);
    await evaluate(`${q('#composer-facility')}.click(); ${q('#composer-network')}.value = 'in'`);

    // The line editor: documentation softens an unbundled pair into a note, and focus stays put.
    await press('#bill-line-4 [data-field=edit]');
    await fit('open line editor');
    await select('.line-editor [data-field=modifiers]', '91');
    assert.equal(await evaluate('document.activeElement.dataset.field'), 'modifiers', 'focus survives the redraw');
    assert((await kinds()).includes('ptp-modifier-unverified'));
    await select('.line-editor [data-field=evidence]', 'repeat-lab');
    assert((await kinds()).includes('ptp-documented-review'));
    await select('.line-editor [data-field=day]', '2026-11-03');
    assert(!(await kinds()).some(kind => kind.startsWith('ptp-')), 'another date is another visit');
    assert.match(await text('#bill-id'), /2026-10-08, 2026-11-03/);
    await press('.line-editor [data-field=duplicate]');
    assert.equal(await rowCount(), 10);
    await press('#bill-line-4 [data-field=edit]');
    assert.equal(await evaluate(`Boolean(${q('.line-editor')})`), false);
    mark(`${width}x${height} composer: copy, live typing, invalid input, units, code picker by keyboard, add, facility, network, line editor, duplicate, remove, undo`);

    // A practice bill works everywhere a preset does, and is never put in a sealed link.
    await evaluate(`${q('#export-details')}.open = true`);
    await press('#export-json');
    const practice = await waitFor(() => readFile(join(downloads, 'clearbill-custom-insured.json'), 'utf8').catch(() => null), 'practice bundle download');
    const replay = await verifyBundle(practice);
    assert.equal(replay.ok, true, replay.reason);
    assert.equal(String(replay.reviewCount), await text('#finding-count'), 'the bundle replays to the flags on screen');
    await press('#share-seal');
    assert.match(await text('#export-status'), /A sealed link carries one of the four built-in cases/);
    assert.equal(await evaluate(`${q('#share-output')}.hidden`), true);
    await click('[data-view=worksheet]');
    assert.match(await text('#worksheet-body'), /Practice bill/);
    await click('[data-language=es]');
    assert.match(await text('#worksheet-body'), /Factura de pr\u00e1ctica/);
    await click('[data-language=en]');
    const clean = async (panel, label) => assert.doesNotMatch(await evaluate(`${q(panel)}.outerHTML`), /undefined|NaN|\[object/, label);
    await clean('#worksheet-panel', 'practice worksheet');
    await click('[data-view=reasoning]');
    await wait(`${q('#reason-trace')}.childElementCount === 4`, 'AI Lab on a practice bill');
    await clean('#reasoning-panel', 'AI Lab on a practice bill');
    await click('[data-view=audit]');
    await click('[data-case=demo-clean]');
    assert.equal(await text('#finding-count'), '0');
    await click('#practice-open');
    assert.equal(await rowCount(), 10, 'the practice bill waits while you look at a case');

    // Blank bill, everywhere.
    await press('#composer-blank');
    assert.equal(await text('#finding-count'), '0');
    assert.match(await text('#ledger'), /No lines yet/);
    assert.match(await text('#findings'), /Nothing to check yet/);
    assert.equal(await text('.meter-savings strong'), '$0.00');
    await fit('blank bill');
    for (const view of ['reasoning', 'worksheet', 'letter', 'reference']) {
      await click(`[data-view=${view}]`);
      await clean(`[data-panel=${view}]`, `${view} on a blank bill`);
      assert.doesNotMatch(await value('#letter-output') ?? '', /undefined|NaN/);
    }
    await click('[data-view=audit]');
    await press('[data-plant=surprise]');
    assert.deepEqual(await kinds(), ['out-of-network']);
    await press('#composer-undo');
    // One film breaks no rule. Its price is still the whole headline, so the letter has to ask about it.
    await type('#composer-code', 'xray');
    await key('Enter');
    await press('#composer-add');
    assert.deepEqual([await text('.meter-savings strong'), await text('#finding-count')], ['$53.60', '0']);
    await click('[data-view=letter]');
    assert.match(await value('#letter-output'), /Questions about price[\s\S]*L1 \/ 71046 .* \/ \$120\.00 \/ Medicare rate \$33\.20/);
    assert.doesNotMatch(await value('#letter-output'), /No line was flagged/);
    // Paying for the only line yourself changes what kind of bill it is, never what the reader typed.
    await evaluate(`(() => { const el = ${q('#letter-output')}; el.value = el.value.replace('Dear Billing Office,', 'Dear Ms. Example,'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click('[data-view=audit]');
    await press('#ledger [data-field=edit]');
    await select('#ledger .line-editor [data-field=network]', 'self');
    await click('[data-view=letter]');
    assert.match(await value('#letter-output'), /Dear Ms\. Example,/, 'a bill turned to self-pay keeps the letter');
    await click('[data-view=audit]');
    await press('#composer-undo');
    await press('#composer-undo');
    await press('#composer-undo');
    assert.equal(await rowCount(), 10, 'Undo brings the earlier bill back');
    mark(`${width}x${height} practice bill: replayable bundle, no sealing, worksheet, AI Lab and letter with 0 to 10 lines`);

    // 9. Fair target and charity care on the ER bill, against figures worked out by hand.
    await click('[data-case=demo-er]');
    await press('#meter-adjust');
    await uncovered('#fair-title', 'the simulator heading');
    const figure = name => text(`.fair-row[data-part=${name}] .money`);
    for (const [percent, savings, target] of [['150', '$639.57', '$1,813.43'], ['250', '$495.95', '$1,957.05'], ['200', '$567.76', '$1,885.24']]) {
      await press(`#fair-percent [data-percent="${percent}"]`);
      assert.equal(await figure('savings'), savings, `${percent}% savings`);
      assert.equal(await figure('target'), target, `${percent}% target`);
      assert.equal(await text('.meter-savings strong'), savings, 'the meter agrees');
    }
    assert.deepEqual([await figure('billed'), await figure('flagged'), await figure('above')], ['$2,453.00', '-$159.00', '-$408.76']);
    const bars = await evaluate(`Object.fromEntries([...document.querySelectorAll('.fair-row')].filter(row => row.dataset.part !== 'savings').map(row => { const s = row.querySelector('.fair-bar span').style; return [row.dataset.part, [parseFloat(s.left), parseFloat(s.left) + parseFloat(s.width)]]; }))`);
    assert(Math.abs(bars.target[1] - bars.above[0]) < 0.01 && Math.abs(bars.above[1] - bars.flagged[0]) < 0.01 && Math.abs(bars.flagged[1] - 100) < 0.01, 'the bars meet end to end');

    assert.match(await text('.fpl-value'), /^146\.4% of the 2026 poverty guideline$/);
    assert.equal(await text('.fpl-tier'), 'Full charity care tier');
    await press('#fair-more');
    assert.match(await text('.fpl-value'), /^121\.2%/, '$40,000 for four people');
    await type('#fair-income', '$90,000');
    assert.match(await text('.fpl-value'), /^272\.7%/);
    assert.equal(await text('.fpl-tier'), 'Sliding-scale discount tier');
    assert.equal(await value('#fair-slider'), '90000');
    await type('#fair-income', 'lots');
    assert.match(await text('.fpl-value'), /Enter an income/);
    await key('Tab');
    assert.equal(await value('#fair-income'), '90,000');
    assert.match(await text('.fpl-value'), /^272\.7%/);
    await evaluate(`(() => { const el = ${q('#fair-slider')}; el.value = 150000; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    assert.equal(await value('#fair-income'), '150,000');
    assert.equal(await text('.fpl-tier'), 'Benchmark negotiation tier');
    await select('#fair-region', 'alaska');
    assert.match(await text('.fpl-value'), /^363\.6%/, 'Alaska has its own guideline');
    await select('#fair-region', 'contiguous');
    await type('#fair-size', '9');
    assert.equal(await evaluate(`${q('#fair-size')}.getAttribute('aria-invalid')`), 'true');
    await key('Tab');
    assert.equal(await value('#fair-size'), '4');
    await press('#fair-fewer');
    await type('#fair-income', '40000');
    assert.match(await text('.fpl-value'), /^146\.4%/);
    await key('Tab');
    await evaluate(`${q('#fair-target')}.scrollIntoView({ block: 'start' }); document.activeElement.blur()`);
    await picture('fair-target');
    await press('#fair-lines summary');
    assert.equal(await evaluate(`document.querySelectorAll('#fair-lines-table tbody tr').length`), 7);
    assert.match(await text('#fair-lines-table'), /Already in its paired code/);
    await fit('simulator');
    mark(`${width}x${height} fair target at 150, 200 and 250 percent and charity care tiers match hand-worked figures`);

    // 10. The assistance request in the letter: exact numbers in, the reader's own edits untouched.
    await press('#fair-include');
    await press('#fair-letter-open');
    const withRequest = await value('#letter-output');
    assert.match(withRequest, /which is 146\.4% of the\n2026 federal poverty guideline/);
    assert.match(withRequest, /Fair target total \$1,885\.24\. Estimated disputable savings \$567\.76\./);
    assert.equal(await evaluate(`(() => { const el = ${q('#letter-output')}; return el.scrollTop > 0; })()`), true, 'the letter opens at the request');
    assert.equal(await evaluate(`${q('#letter-include')}.checked`), true);
    await evaluate(`(() => { const el = ${q('#letter-output')}; el.value = el.value.replace('Dear Billing Office,', 'Dear Ms. Example,'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click('[data-view=audit]');
    await press('#fair-percent [data-percent="250"]');
    await click('[data-view=letter]');
    assert.match(await value('#letter-output'), /Dear Ms\. Example,[\s\S]*Fair target total \$1,957\.05/, 'new figures, same edits');
    assert.match(await value('#letter-output'), /for charges above 250% of the Medicare clinician rate/, 'the price question follows the benchmark');
    const typed = await value('#letter-output');
    const tickLine4 = async () => {
      await click('[data-view=audit]');
      await press('[data-ask=line-4]');
      await click('[data-view=letter]');
      return value('#letter-output');
    };
    const accepted = await tickLine4();
    assert.match(accepted, /Dear Ms\. Example,/, 'unticking a charge keeps what the reader typed');
    assert.doesNotMatch(accepted, /Possible unbundling/, 'and still drops the question');
    assert.match(accepted, /billed \$39\.00 \/ target \$39\.00 \(kept as billed\)/);
    assert.match(await text('#letter-status'), /What you typed is still here/);
    assert.equal(await tickLine4(), typed, 'ticking it again brings the same letter back');
    await press('#letter-include');
    assert.match(await value('#letter-output'), /Dear Ms\. Example,/);
    assert.doesNotMatch(await value('#letter-output'), /poverty guideline/);
    assert.match(await text('#letter-status'), /request removed/);
    await press('#letter-include');
    assert.match(await text('#letter-status'), /added at 146\.4%/);
    await evaluate(`(() => { const el = ${q('#letter-output')}; el.value = el.value.replace('My household', 'Our household'); })()`);
    await press('#letter-include');
    assert.match(await value('#letter-output'), /Our household/, 'a request the reader rewrote is never overwritten');
    assert.match(await text('#letter-status'), /You edited the financial assistance request/);
    const rewritten = await tickLine4();
    assert(rewritten.includes('Our household') && !rewritten.includes('Possible unbundling'), 'their part stays and the questions follow the bill');
    assert.match(await text('#letter-status'), /A part you rewrote stays/);
    await press('#letter-include');
    assert.equal((await value('#letter-output')).split('Financial assistance request:').length, 2, 'asking again never adds a second request');
    await press('#letter-include');
    await tickLine4();
    await press('#letter-reset');
    assert.doesNotMatch(await value('#letter-output'), /Our household|poverty guideline/);
    await fit('letter with request');
    await click('[data-view=audit]');
    await press('#fair-percent [data-percent="200"]');
    mark(`${width}x${height} assistance request: exact percent and figures, live updates, reader edits kept`);

    // 11. One switch puts the whole workbench in Spanish without touching the bill or the letter.
    await press('#hero-plant');
    const amounts = () => evaluate(`[...document.querySelectorAll('#meter strong, #fair-math .money, #ledger input, #settlement dd')].map(el => el.value ?? el.textContent)`);
    const english = await amounts();
    await select('#composer-day', '2026-10-21');
    await select('#composer-network', 'out');
    await press('[data-ui-language=es]');
    assert.deepEqual([await value('#composer-day'), await value('#composer-network')], ['2026-10-21', 'out'], 'the add form keeps what was chosen');
    assert.equal(await evaluate('document.documentElement.lang'), 'es');
    assert.equal(await text('#case-title'), 'Factura de pr\u00e1ctica');
    assert.equal(await text('.stamp'), 'Detectado');
    assert.deepEqual(await amounts(), english, 'no amount changes with the language');
    const leftovers = Object.keys(UI.en).filter(key => UI.en[key] !== UI.es[key] && UI.en[key].length > 3 && !UI.en[key].includes('{')).map(key => UI.en[key]);
    const showing = panel => evaluate(`(() => {
      const texts = new Set();
      const walk = document.createTreeWalker(${q(panel)}, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) if (walk.currentNode.parentElement.closest('[lang=en]') === null) texts.add(walk.currentNode.textContent.trim());
      for (const el of ${q(panel)}.querySelectorAll('[aria-label]')) if (!el.closest('[lang=en]')) texts.add(el.getAttribute('aria-label'));
      return [...texts];
    })()`);
    for (const view of ['audit', 'reference', 'letter', 'worksheet', 'lab']) {
      await click(`[data-view=${view}]`);
      await fit(`Spanish ${view}`);
      const seen = new Set([...await showing('.masthead'), ...await showing('.judge-demo'), ...await showing('.case-rail'), ...await showing(`[data-panel=${view}]`)]);
      assert.deepEqual(leftovers.filter(copy => seen.has(copy)), [], `English left in the Spanish ${view} view`);
    }
    await click('[data-view=audit]');
    await press('[data-ui-language=en]');
    assert.deepEqual(await amounts(), english);
    assert.equal(await text('.stamp'), 'Caught');
    mark(`${width}x${height} Spanish switch: five views with no English left over, every amount unchanged`);

    // 12. What's new: it opens, its claims run, and each button goes where it says.
    await press('#whats-new-open');
    await wait(`${q('#whats-new')}.open`, 'the dialog');
    assert.equal(await evaluate('document.activeElement.id'), 'whats-new-title');
    assert.equal(await evaluate(`${q('#whats-new')}.scrollWidth <= ${q('#whats-new')}.clientWidth`), true);
    await press('#whats-new-run');
    assert.match(await text('#whats-new-checks p'), /^8 of 8 checks passed just now/);
    await key('Escape');
    await wait(`!${q('#whats-new')}.open`, 'the dialog closed');
    assert.equal(await evaluate('document.activeElement.id'), 'whats-new-open');
    for (const [name, arrived] of [
      ['network', `${q('#case-title')}.textContent === 'Out-of-network ER & imaging' && document.activeElement.dataset.kind === 'out-of-network'`],
      ['bill', `${q('#case-title')}.textContent === 'Practice bill' && ${q('#finding-count')}.textContent === '3'`],
      ['error', `Boolean(${q('.stamp')})`],
      ['fair', `document.activeElement.id === 'fair-title' && ${q('#fair-title')}.getBoundingClientRect().top >= ${q('#money-strip')}.getBoundingClientRect().bottom`],
      ['letter', `!${q('#letter-panel')}.hidden && ${q('#letter-output')}.value.includes('poverty guideline')`],
      ['language', `document.documentElement.lang === 'es'`],
    ]) {
      await press('#whats-new-open');
      await press(`[data-try=${name}]`);
      await wait(`!${q('#whats-new')}.open && ${arrived}`, `What's new, ${name}`);
    }
    await press('[data-ui-language=en]');
    await fit('after What is new');
    mark(`${width}x${height} What's new: 8 of 8 live checks pass and all six buttons arrive`);

    assert.deepEqual(events.console, [], 'Console errors');
    assert.deepEqual(events.page, [], 'Page errors');
    assert.deepEqual(events.external, [], 'External requests');
    mark(`${width}x${height} 0 console errors, 0 page errors, 0 external requests, no horizontal overflow`);
  } finally {
    unsub.forEach(fn => fn());
    await cdp.command('Target.disposeBrowserContext', { browserContextId });
  }
}

let app, chrome, socket, scratch;
try {
  await mkdir(scratchRoot, { recursive: true });
  scratch = await mkdtemp(join(scratchRoot, 'v2-run-'));
  const profile = join(scratch, 'profile');
  app = await serve(0);
  const response = await fetch(`${app.origin}/clearbill/`);
  assert.equal(response.status, 200);
  chrome = spawn(chromeBin, ['--headless=new', '--mute-audio', '--disable-background-networking', '--disable-extensions',
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
  let exitError;
  chrome.on('error', error => { exitError = error; });
  const port = await waitFor(async () => {
    if (exitError) throw exitError;
    return readFile(join(profile, 'DevToolsActivePort'), 'utf8');
  }, 'Chrome CDP port');
  const [number, endpoint] = port.trim().split('\n');
  socket = new WebSocket(`ws://127.0.0.1:${number}${endpoint}`);
  await once(socket, 'open');
  const cdp = new Session(socket);
  // Both sizes run side by side, each in its own browser context, so one run reports everything that is wrong at either.
  const runs = await Promise.allSettled([[1280, 800], [390, 844]].map(([width, height]) => runViewport(cdp, app, scratch, width, height)
    .catch(error => { throw new Error(`${width}x${height}: ${error.stack || error.message}`); })));
  const failures = runs.filter(run => run.status === 'rejected').map(run => run.reason.message);
  if (failures.length) throw new Error(failures.join('\n\n'));
  console.log('Saved docs/first-screen.png, docs/planted-error.png and docs/fair-target.png');
  console.log('v2 smoke test passed at 1280x800 and 390x844');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  socket?.close();
  if (chrome && chrome.exitCode === null && chrome.pid) {
    const closed = once(chrome, 'exit');
    chrome.kill();
    const stopped = await Promise.race([closed.then(() => true), delay(2000, false, { ref: false })]);
    if (!stopped) { chrome.kill('SIGKILL'); await closed; }
  }
  if (app) await app.close();
  if (scratch) await rm(scratch, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
}
