// Practice bill composer. Pure functions over an immutable draft: every edit returns a new draft, so undo is
// simply the previous value. A draft holds codes, numbers and fixed choices only. There is no field for a name,
// a note or any other free text, and nothing here reads the network or touches storage.
import { CATALOG, CODE_ORDER, EVIDENCE, LOCALITIES, MODIFIERS, OUT_OF_NETWORK_BILLERS, SERVICE_DATES } from './data.js';
import { MAX_CENTS, MAX_LINES, MAX_UNITS, audit, calculateReference, isSelfPay } from './engine.js';
import { codeName } from './i18n.js';

export const BILLERS = Object.freeze({
  provider: 'demo-provider', lab: 'demo-lab', imaging: 'demo-imaging', hospital: 'demo-hospital',
});
// Out of network, each kind of biller stays its own biller: a repeat or a pair only counts within one of them.
const OUTSIDE = Object.freeze({
  provider: 'demo-oono', lab: 'demo-oono-lab', imaging: 'demo-oono-imaging', hospital: 'demo-oonh',
});
export const NETWORKS = Object.freeze(['in', 'out', 'self']);
export const SETTINGS = Object.freeze(['office', 'facility']);
export const CLASSIC_ERRORS = Object.freeze({
  unbundled: 'ptp-pair-review', duplicate: 'exact-duplicate', units: 'mue-units', surprise: 'out-of-network',
});

// Who usually bills each code, where, an invented sample price in cents, and everyday words people search with.
const guide = {
  99281: ['provider', 'facility', 9500, 'er emergency room visit minor urgencias emergencia visita leve'],
  99282: ['provider', 'facility', 18000, 'er emergency room visit urgencias emergencia visita'],
  99283: ['provider', 'facility', 29000, 'er emergency room visit moderate urgencias emergencia visita'],
  99284: ['provider', 'facility', 46000, 'er emergency room visit serious urgencias emergencia visita'],
  99285: ['provider', 'facility', 69000, 'er emergency room visit severe critical urgencias emergencia visita grave'],
  99213: ['provider', 'office', 16500, 'doctor clinic appointment checkup medico cita consultorio'],
  71046: ['imaging', 'office', 12000, 'xray x ray scan lungs imaging radiografia rayos pulmon imagen'],
  70551: ['imaging', 'office', 112500, 'scan head magnetic imaging cabeza escaner imagen'],
  72148: ['imaging', 'office', 98000, 'scan back lumbar magnetic imaging espalda columna escaner imagen'],
  74177: ['imaging', 'office', 240000, 'cat scan stomach belly imaging tac estomago escaner imagen'],
  80053: ['lab', 'office', 11800, 'cmp comprehensive lab chemistry laboratorio quimica'],
  80048: ['lab', 'office', 9600, 'bmp lab chemistry laboratorio quimica'],
  80061: ['lab', 'office', 8800, 'cholesterol panel lab colesterol laboratorio'],
  82465: ['lab', 'office', 3200, 'lipid lab blood lipidos laboratorio sangre'],
  84478: ['lab', 'office', 3400, 'lipid fat lab blood lipidos grasa laboratorio sangre'],
  83718: ['lab', 'office', 3600, 'lipid good lab blood lipidos laboratorio sangre'],
  82947: ['lab', 'office', 3900, 'sugar diabetes lab azucar laboratorio'],
  85025: ['lab', 'office', 3400, 'cbc complete count lab hemograma laboratorio sangre'],
  36415: ['lab', 'office', 1100, 'draw venipuncture needle lab puncion aguja laboratorio'],
  45385: ['provider', 'facility', 165000, 'polyp scope procedure surgery polipo procedimiento cirugia'],
  45380: ['provider', 'facility', 148000, 'biopsy scope procedure surgery biopsia procedimiento cirugia'],
  G0514: ['provider', 'office', 14000, 'prevention time prevencion tiempo'],
  G2211: ['provider', 'office', 4500, 'primary care visit add on complemento visita'],
};
export const CODE_GUIDE = Object.freeze(Object.fromEntries(Object.entries(guide).map(([code, [biller, setting, sample, words]]) => [
  code, Object.freeze({ biller, setting, sample, words }),
])));

export class ComposerError extends RangeError {
  constructor(code) {
    super(`Practice bill: ${code}`);
    this.code = code;
  }
}

const need = (valid, code) => { if (!valid) throw new ComposerError(code); };
const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const LINE_KEYS = ['key', 'code', 'day', 'biller', 'network', 'setting', 'units', 'billed', 'modifiers', 'evidence', 'covered', 'kept'];

function checkLine(line) {
  need(Object.keys(line).length === LINE_KEYS.length && LINE_KEYS.every(key => Object.hasOwn(line, key)), 'field');
  need(typeof line.code === 'string' && Object.hasOwn(CODE_GUIDE, line.code), 'code');
  need(SERVICE_DATES.includes(line.day), 'day');
  need(typeof line.biller === 'string' && Object.hasOwn(BILLERS, line.biller), 'biller');
  need(NETWORKS.includes(line.network), 'network');
  need(SETTINGS.includes(line.setting), 'setting');
  need(whole(line.units, 1, MAX_UNITS), 'units');
  need(whole(line.billed, 0, MAX_CENTS), 'charge');
  need(Array.isArray(line.modifiers) && line.modifiers.length <= 4 && new Set(line.modifiers).size === line.modifiers.length
    && line.modifiers.every(modifier => MODIFIERS.includes(modifier))
    && !(line.modifiers.includes('26') && line.modifiers.includes('TC')), 'modifier');
  need(EVIDENCE.includes(line.evidence), 'evidence');
  need(typeof line.kept === 'boolean', 'kept');
  return line;
}

const total = lines => lines.reduce((sum, line) => sum + line.billed, 0);

function commit(draft, lines, nextKey = draft.nextKey) {
  need(lines.length <= MAX_LINES, 'full');
  lines.forEach(checkLine);
  need(total(lines) <= MAX_CENTS, 'total');
  return Object.freeze({ ...draft, lines: Object.freeze(lines.map(line => Object.freeze({ ...line }))), nextKey });
}

const isWhollySelfPay = lines => lines.length > 0 && lines.every(line => line.network === 'self');

function entityFor({ biller, network }) {
  return (network === 'out' ? OUTSIDE : BILLERS)[biller];
}

function billerFor(entity) {
  return Object.keys(BILLERS).find(key => BILLERS[key] === entity || OUTSIDE[key] === entity);
}

export function blankBill(locality = Object.keys(LOCALITIES)[0]) {
  need(Object.hasOwn(LOCALITIES, locality), 'locality');
  return Object.freeze({ origin: 'blank', locality, source: null, lines: Object.freeze([]), gfe: null, nextKey: 1 });
}

// Clone whatever bill is on screen, edits and unticked lines included. An untouched clone audits exactly like its source.
export function cloneBill(snapshot, kept = new Set()) {
  const selfPay = isSelfPay(snapshot);
  const lines = snapshot.lines.map((line, index) => ({
    key: index + 1, code: line.code, day: line.day, biller: billerFor(line.entity),
    network: selfPay ? 'self' : OUT_OF_NETWORK_BILLERS.includes(line.entity) ? 'out' : 'in',
    setting: line.setting, units: line.units, billed: line.billed, modifiers: [...line.modifiers], evidence: line.evidence, covered: true,
    kept: kept.has(line.id),
  }));
  return commit({
    origin: snapshot.id, locality: snapshot.locality, source: Object.freeze({ ...snapshot.totals }),
    lines: [], gfe: snapshot.gfe && Object.freeze({ ...snapshot.gfe }), nextKey: 1,
  }, lines, lines.length + 1);
}

export function withLocality(draft, locality) {
  need(Object.hasOwn(LOCALITIES, locality), 'locality');
  return Object.freeze({ ...draft, locality });
}

function newLine(draft, { code, ...given }) {
  need(typeof code === 'string' && Object.hasOwn(CODE_GUIDE, code), 'code');
  const usual = CODE_GUIDE[code];
  const biller = given.biller ?? usual.biller;
  return {
    code, biller, day: draft.lines.at(-1)?.day ?? SERVICE_DATES[0],
    network: isWhollySelfPay(draft.lines) ? 'self' : 'in',
    setting: biller === 'hospital' ? 'facility' : usual.setting,
    units: 1, billed: usual.sample, modifiers: [], evidence: 'none',
    ...given, key: draft.nextKey, covered: false, kept: false,
  };
}

// `twice` bills the same line two times, the way a duplicate posting would.
export function addLine(draft, { twice = false, ...input }) {
  const line = newLine(draft, input);
  const added = twice ? [line, { ...line, key: line.key + 1 }] : [line];
  return commit(draft, [...draft.lines, ...added], draft.nextKey + added.length);
}

function indexOf(draft, key) {
  const index = draft.lines.findIndex(line => line.key === key);
  need(index >= 0, 'line');
  return index;
}

export function updateLine(draft, key, patch) {
  const index = indexOf(draft, key);
  const line = draft.lines[index];
  const next = { ...line, ...patch, key: line.key, covered: line.covered };
  if (next.code !== line.code && Object.hasOwn(CODE_GUIDE, next.code)) {
    // A different service: start from who usually bills it and where, and drop modifiers that described the old one.
    if (patch.biller === undefined && line.biller !== 'hospital') next.biller = CODE_GUIDE[next.code].biller;
    if (patch.modifiers === undefined) next.modifiers = [];
    if (patch.evidence === undefined) next.evidence = 'none';
    if (patch.kept === undefined) next.kept = false;
  }
  if (patch.setting === undefined && (next.code !== line.code || next.biller !== line.biller)) {
    next.setting = next.biller === 'hospital' ? 'facility' : CODE_GUIDE[next.code]?.setting ?? line.setting;
  }
  return commit(draft, draft.lines.map((row, i) => (i === index ? next : row)));
}

export function removeLine(draft, key) {
  const index = indexOf(draft, key);
  return commit(draft, draft.lines.filter((_, i) => i !== index));
}

export function duplicateLine(draft, key) {
  const index = indexOf(draft, key);
  const copy = { ...draft.lines[index], key: draft.nextKey, covered: false, kept: false };
  return commit(draft, [...draft.lines.slice(0, index + 1), copy, ...draft.lines.slice(index + 1)], draft.nextKey + 1);
}

const share = (amount, part, of) => Number((BigInt(amount) * BigInt(part) * 2n + BigInt(of)) / (BigInt(of) * 2n));

// Cloned lines keep their part of the plan's original payment. A charge added here has not been through any plan,
// so all of it lands on the patient. Every total is derived, so the four balance checks always agree.
export function settle(draft) {
  const billed = total(draft.lines);
  const { source } = draft;
  if (isWhollySelfPay(draft.lines)) {
    return { billed, adjustment: 0, allowed: billed, deductible: 0, coinsurance: 0, copay: 0, insurer: 0, patient: billed };
  }
  const processed = source?.billed > 0 ? total(draft.lines.filter(line => line.covered && line.network !== 'self')) : 0;
  const part = field => (processed > 0 ? share(source[field], processed, source.billed) : 0);
  const adjustment = Math.min(part('adjustment'), processed);
  const insurer = Math.max(0, processed - adjustment - part('patient'));
  const patient = billed - adjustment - insurer;
  const copay = Math.min(patient, part('copay'));
  const coinsurance = Math.min(patient - copay, part('coinsurance'));
  return { billed, adjustment, allowed: billed - adjustment, deductible: patient - copay - coinsurance, coinsurance, copay, insurer, patient };
}

// The engine sees a practice bill in the same shape as a preset. Line numbers follow the order on the page.
export function toSnapshot(draft) {
  const selfPay = isWhollySelfPay(draft.lines);
  return {
    id: selfPay ? 'custom-self-pay' : 'custom-insured',
    locality: draft.locality,
    lines: draft.lines.map((line, index) => ({
      id: `line-${index + 1}`, day: line.day, code: line.code, entity: entityFor(line), setting: line.setting,
      units: line.units, billed: line.billed, modifiers: [...line.modifiers], evidence: line.evidence,
    })),
    totals: settle(draft),
    // A written estimate protects self-pay care, so it only travels with a bill that is self-pay throughout.
    gfe: selfPay && draft.gfe ? { ...draft.gfe } : null,
  };
}

export const lineIdFor = (draft, key) => `line-${indexOf(draft, key) + 1}`;

// The lines the reader accepts as billed, by the number each has on the page right now.
export const keptIds = draft => new Set(draft.lines.flatMap((line, i) => (line.kept ? [`line-${i + 1}`] : [])));

const plain = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const wordsOf = value => plain(value).split(/[^a-z0-9]+/).filter(Boolean);
const index = CODE_ORDER.map(code => ({
  code, id: plain(code), names: [...wordsOf(codeName(code, 'en')), ...wordsOf(codeName(code, 'es'))], words: wordsOf(CODE_GUIDE[code].words),
}));

// Every typed word must start a word in the code, its English or Spanish name, or its everyday synonyms.
export function searchCodes(query) {
  const typed = wordsOf(query);
  const score = (row, word) => (row.id === word ? 0 : row.id.startsWith(word) ? 1
    : row.names.some(name => name.startsWith(word)) ? 2 : row.words.some(name => name.startsWith(word)) ? 3 : Infinity);
  return index.map((row, order) => ({ code: row.code, order, rank: typed.reduce((sum, word) => sum + score(row, word), 0) }))
    .filter(row => Number.isFinite(row.rank))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map(row => row.code);
}

// The Medicare rate shown beside a code before it is added, for the place it is usually done. Null means this schedule has no price for it.
export function codeRate(code, locality) {
  const rate = calculateReference(code, locality, CODE_GUIDE[code].setting);
  return rate.available ? rate.cents : null;
}

const PAIRS = [['45385', '45380'], ['80053', '82947'], ['80061', '82465']];
const REPEATABLE = ['71046', '99213', '85025', '36415', '70551', '74177'];
const COUNTED = ['71046', '72148', '70551', '74177', '85025', '36415', '82947'];
const OUTSIDE_READS = [['74177', ['26'], 64000], ['70551', ['26'], 52000], ['72148', ['26'], 48000], ['71046', ['26'], 21000], ['99285', [], 115000]];

function* candidates(draft, kind) {
  const latest = draft.lines.at(-1)?.day ?? SERVICE_DATES[0];
  const days = [latest, ...SERVICE_DATES.filter(day => day !== latest)];
  const last = (next, count) => ({ draft: next, keys: next.lines.slice(-count).map(line => line.key) });
  if (kind === 'duplicate') {
    for (const line of [...draft.lines].sort((a, b) => b.billed - a.billed)) {
      const copy = duplicateLine(draft, line.key);
      yield { draft: copy, keys: [line.key, copy.nextKey - 1] };
    }
  }
  for (const day of days) {
    if (kind === 'unbundled') {
      for (const [panel, part] of PAIRS) yield last(addLine(addLine(draft, { code: panel, day }), { code: part, day }), 2);
    } else if (kind === 'duplicate') {
      for (const code of REPEATABLE) yield last(addLine(draft, { code, day, twice: true }), 2);
    } else if (kind === 'units') {
      for (const code of COUNTED) {
        const units = CATALOG[code].mue[0] * 3;
        yield last(addLine(draft, { code, day, units, billed: CODE_GUIDE[code].sample * units }), 1);
      }
    } else {
      for (const [code, modifiers, billed] of OUTSIDE_READS) {
        yield last(addLine(draft, { code, day, modifiers, billed, biller: 'provider', network: 'out', setting: 'facility' }), 1);
      }
    }
  }
}

const cites = (finding, ids) => ids.every(id => finding.lineIds.includes(id));

// Put one well known billing error on the bill. Several ways to make each error are tried against the real audit engine,
// and the first that raises exactly one new flag wins, so the learner sees one mistake and one answer.
export function plantError(draft, kind) {
  need(typeof kind === 'string' && Object.hasOwn(CLASSIC_ERRORS, kind), 'kind');
  const expected = CLASSIC_ERRORS[kind];
  const before = audit(toSnapshot(draft)).findings.length;
  let fallback = null;
  let blocked = null;
  const options = candidates(draft, kind);
  for (;;) {
    let option;
    try {
      const { value, done } = options.next();
      if (done) break;
      option = value;
    } catch (error) {
      if (!(error instanceof ComposerError)) throw error;
      blocked = error;
      break;
    }
    const { findings } = audit(toSnapshot(option.draft));
    const ids = option.keys.map(key => lineIdFor(option.draft, key));
    if (!findings.some(finding => finding.kind === expected && cites(finding, ids))) continue;
    if (findings.length === before + 1) return { ...option, kind: expected };
    fallback ??= { ...option, kind: expected };
  }
  if (!fallback) throw blocked ?? new ComposerError('full');
  return fallback;
}

// The finding that answers a planted error, read from a live report. Null means the engine did not catch it.
export function findingFor(report, draft, { kind, keys }) {
  if (!keys.every(key => draft.lines.some(line => line.key === key))) return null;
  const ids = keys.map(key => lineIdFor(draft, key));
  return report.findings.find(finding => finding.kind === kind && cites(finding, ids)) ?? null;
}
