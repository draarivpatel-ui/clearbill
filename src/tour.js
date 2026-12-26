// Guided first-run onboarding companion. A 1-click walkthrough that
// spotlights each workbench region in order. Positioning uses CSSOM style
// properties only, so the strict style-src 'self' policy stays intact.
const translated = (title, body) => Object.freeze({ title, body });

export const TOUR_STEPS = Object.freeze([
  Object.freeze({
    target: '#case-list',
    title: 'Pick a fictional bill',
    body: 'Every scenario in this rail is invented. Start with "Out-of-network ER & imaging" to see a duplicate facility fee, an unbundled code pair and a surprise out-of-network charge.',
    caseId: 'demo-surprise',
    es: translated('Elija una factura ficticia', 'Todos los casos de esta lista son inventados. Empiece con "Urgencias e imagen fuera de red" para ver un cargo de hospital duplicado, un par cobrado por separado y un cargo sorpresa fuera de la red.'),
  }),
  Object.freeze({
    target: '#findings',
    title: 'Read the audit flags',
    body: 'Each flag is a question to ask the billing office, not a confirmed error. Point at a flag to light up the exact bill lines it cites.',
    es: translated('Lea las alertas', 'Cada alerta es una pregunta para la oficina de facturación, no un error confirmado. Apunte a una alerta para iluminar los cargos exactos que cita.'),
  }),
  Object.freeze({
    target: '#customize-bill',
    title: 'Make the bill your own',
    body: 'Copy any case, or start blank, and change it line by line. Every rule, total and letter follows each change, and Undo takes it back.',
    es: translated('Haga suya la factura', 'Copie cualquier caso, o empiece en blanco, y cámbielo cargo por cargo. Todas las reglas, los totales y la carta siguen cada cambio, y Deshacer lo revierte.'),
  }),
  Object.freeze({
    target: '#meter',
    title: 'Know what to ask for',
    body: 'The big figure is how much of this bill is open to question. Untick a crossed-out charge to accept it, and the figure, the bar and the letter follow. Set the Medicare benchmark and the household below the bill.',
    es: translated('Sepa qué pedir', 'La cifra grande es cuánto de esta factura se puede cuestionar. Desmarque un cargo tachado para aceptarlo, y la cifra, la barra y la carta lo siguen. Ajuste la referencia de Medicare y el hogar debajo de la factura.'),
  }),
  Object.freeze({
    target: '[data-view="letter"]',
    title: 'Open the letter builder',
    body: 'The Letter view turns the flagged lines into a plain-language request you can copy, edit, download or print. One checkbox adds your exact poverty guideline percent and the fair target for every line.',
    es: translated('Abra la carta', 'La vista Carta convierte los cargos con alerta en una solicitud clara que puede copiar, editar, descargar o imprimir. Una casilla agrega su porcentaje exacto de la guía de pobreza y el monto justo de cada cargo.'),
  }),
  Object.freeze({
    target: '#export-details',
    title: 'Export or share the audit',
    body: 'Download the audit summary card as Markdown or JSON, export the ledger as CSV, or seal a share link. Nothing leaves this browser.',
    es: translated('Exporte o comparta la revisión', 'Descargue la tarjeta de resumen en Markdown o JSON, exporte el registro como CSV o selle un enlace para compartir. Nada sale de este navegador.'),
  }),
]);

export const tourCopy = (step, language = 'en') => (language === 'es' ? step.es : { title: step.title, body: step.body });

export function mountTour(root, { returnFocus = null, onStep = null, t, language }) {
  const card = root.querySelector('.tour-card');
  const count = root.querySelector('#tour-count');
  const title = root.querySelector('#tour-title');
  const body = root.querySelector('#tour-body');
  const prev = root.querySelector('#tour-prev');
  const next = root.querySelector('#tour-next');
  const skip = root.querySelector('#tour-skip');
  const backdrop = root.querySelector('.tour-backdrop');
  let index = 0;
  let active = false;
  let spotlight = null;

  function clearSpotlight() {
    if (spotlight) spotlight.classList.remove('tour-spotlight');
    spotlight = null;
  }

  function place() {
    const step = TOUR_STEPS[index];
    const target = document.querySelector(step.target);
    const visible = target && target.getClientRects().length > 0;
    if (visible) target.scrollIntoView({ block: 'nearest' });
    const rect = visible ? target.getBoundingClientRect() : null;
    const margin = 16;
    const width = Math.min(384, window.innerWidth - margin * 2);
    card.style.width = `${width}px`;
    const height = card.offsetHeight;
    let left = margin;
    let top = margin;
    if (rect) {
      // Below the target, above it or beside it, whichever leaves it uncovered. Only a target too big for all three is overlapped.
      const lowest = Math.max(margin, window.innerHeight - height - margin);
      left = Math.min(Math.max(rect.left, margin), Math.max(margin, window.innerWidth - width - margin));
      if (rect.bottom + margin <= lowest) top = rect.bottom + margin;
      else if (rect.top - height - margin >= margin) top = rect.top - height - margin;
      else {
        top = lowest;
        if (rect.right + margin * 2 + width <= window.innerWidth) {
          left = rect.right + margin;
          top = Math.min(Math.max(rect.top, margin), lowest);
        }
      }
      clearSpotlight();
      spotlight = target;
      target.classList.add('tour-spotlight');
    } else {
      clearSpotlight();
      top = Math.max(margin, (window.innerHeight - height) / 2);
    }
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  function render() {
    const step = TOUR_STEPS[index];
    const copy = tourCopy(step, language());
    count.textContent = t('tour.count', { step: index + 1, total: TOUR_STEPS.length });
    title.textContent = copy.title;
    body.textContent = copy.body;
    prev.disabled = index === 0;
    next.textContent = t(index === TOUR_STEPS.length - 1 ? 'tour.finish' : 'tour.next');
    if (onStep) onStep(step, index);
    place();
    title.focus({ preventScroll: true });
  }

  function stop() {
    if (!active) return;
    active = false;
    root.hidden = true;
    clearSpotlight();
    window.removeEventListener('scroll', place, true);
    window.removeEventListener('resize', place);
    document.removeEventListener('keydown', onKey, true);
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
  }

  function start() {
    index = 0;
    active = true;
    root.hidden = false;
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('keydown', onKey, true);
    render();
  }

  function onKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      stop();
    }
  }

  prev.addEventListener('click', () => {
    if (index > 0) {
      index--;
      render();
    }
  });
  next.addEventListener('click', () => {
    if (index < TOUR_STEPS.length - 1) {
      index++;
      render();
    } else {
      stop();
    }
  });
  skip.addEventListener('click', stop);
  backdrop.addEventListener('click', stop);

  return {
    start,
    stop,
    get active() { return active; },
    get step() { return index; },
  };
}
