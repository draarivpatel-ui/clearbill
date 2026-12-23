// Guided first-run onboarding companion. A 1-click walkthrough that
// spotlights each workbench region in order. Positioning uses CSSOM style
// properties only, so the strict style-src 'self' policy stays intact.
export const TOUR_STEPS = Object.freeze([
  Object.freeze({
    target: '#case-list',
    title: 'Pick a fictional bill',
    body: 'Every scenario in this rail is invented. Start with "Out-of-network ER & imaging" to see a duplicate facility fee, an unbundled code pair and a surprise out-of-network charge.',
    caseId: 'demo-surprise',
  }),
  Object.freeze({
    target: '#findings',
    title: 'Read the audit flags',
    body: 'Each flag is a question to ask the billing office, not a confirmed error. Point at a flag to light up the exact bill lines it cites.',
  }),
  Object.freeze({
    target: '[data-view="letter"]',
    title: 'Open the letter builder',
    body: 'The Letter view turns the flagged lines into a plain-language itemized-bill and billing-review request you can copy, edit, download or print.',
  }),
  Object.freeze({
    target: '#export-details',
    title: 'Export or share the audit',
    body: 'Download the audit summary card as Markdown or JSON, export the ledger as CSV, or seal a share link. Nothing leaves this browser.',
  }),
]);

export function mountTour(root, { returnFocus = null, onStep = null } = {}) {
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
    const width = Math.min(360, window.innerWidth - margin * 2);
    card.style.width = `${width}px`;
    const height = card.offsetHeight;
    let left = margin;
    let top = margin;
    if (rect) {
      left = Math.min(Math.max(rect.left, margin), Math.max(margin, window.innerWidth - width - margin));
      const below = rect.bottom + margin;
      top = below + height <= window.innerHeight - margin
        ? below
        : Math.max(margin, rect.top - height - margin);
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
    count.textContent = `Step ${index + 1} of ${TOUR_STEPS.length}`;
    title.textContent = step.title;
    body.textContent = step.body;
    prev.disabled = index === 0;
    next.textContent = index === TOUR_STEPS.length - 1 ? 'Finish' : 'Next';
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
