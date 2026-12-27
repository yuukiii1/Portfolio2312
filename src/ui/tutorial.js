import { TOUCH } from '../config.js';

// The visitor slip: four short steps over the board. Shown after the opening
// shot to whoever presses Explore; the index brings it back. `onStep` is told which part is being
// explained, and null when the slip is put away.
const press = TOUCH ? 'Tap' : 'Click';
const STEPS = [
  `Each photograph on the board is a project. ${press} one to see the work.`,
  `${press} the file in the middle to read about the case and who made it.`,
  'Drag any sheet to move it. Reset layout puts it back.',
  'Index, top right, lists work, about, contact and store.'
];

export function createTutorial(onStep) {
  const card = document.querySelector('#tour');
  const next = card.querySelector('#tour-next');
  let at = 0;

  function show(n) {
    at = n;
    card.querySelector('#tour-no').textContent = `Visitor slip, ${n + 1} of ${STEPS.length}`;
    card.querySelector('#tour-text').textContent = STEPS[n];
    next.textContent = n === STEPS.length - 1 ? 'Done' : 'Next';
    card.hidden = false;
    onStep(n, card);
  }
  function close() {
    if (card.hidden) return;
    card.hidden = true;
    onStep(null, card);
  }
  next.addEventListener('click', () => (at === STEPS.length - 1 ? close() : show(at + 1)));
  card.querySelector('#tour-close').addEventListener('click', close);

  return {
    start: () => show(0),
    close,
    refresh: () => show(at),
    get open() { return !card.hidden; }
  };
}
