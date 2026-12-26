// v2 headless Chromium smoke test: scenario switcher, dispute letter builder,
// guided tour and summary-card exports at desktop (1280x800) and mobile
// (390x844), with zero console/page errors, zero external requests and zero
// horizontal overflow. Run: node scripts/v2-smoke.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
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

  async function fit(label) {
    const { scroll, client } = await evaluate('({scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth})');
    assert(scroll <= client && width - client >= 0 && width - client <= 24,
      `${label}: document width ${scroll}, layout viewport ${client}, emulated width ${width}`);
  }

  try {
    await Promise.all(['Page.enable', 'Network.enable', 'Runtime.enable', 'Log.enable'].map(method => send(method)));
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await mkdir(downloads, { recursive: true });
    await cdp.command('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId, downloadPath: downloads });
    await send('Page.navigate', { url: route });
    await wait(`${q('#case-title')}?.textContent && document.readyState === 'complete'`, 'ready ClearBill document');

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

    // 3. Guided tour: start, step through all four steps, finish; then Esc.
    await click('#tour-start');
    await wait(`!${q('#tour')}.hidden`, 'tour open');
    assert.equal(await text('#tour-count'), 'Step 1 of 4');
    assert.equal(await text('#tour-title'), 'Pick a fictional bill');
    assert.equal(await evaluate(`document.activeElement.id`), 'tour-title');
    assert.equal(await evaluate(`Boolean(${q('.tour-spotlight')})`), true);
    await fit('tour step 1');
    for (const [step, title] of [[2, 'Read the audit flags'], [3, 'Open the letter builder'], [4, 'Export or share the audit']]) {
      await click('#tour-next');
      assert.equal(await text('#tour-count'), `Step ${step} of 4`);
      assert.equal(await text('#tour-title'), title);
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
    mark(`${width}x${height} guided tour: 4 steps, spotlight, finish and Escape both restore focus`);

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
    await click('[data-view=audit]');
    mark(`${width}x${height} worksheet renders the new scenario in English and Spanish`);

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
  for (const [width, height] of [[1280, 800], [390, 844]]) await runViewport(cdp, app, scratch, width, height);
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
