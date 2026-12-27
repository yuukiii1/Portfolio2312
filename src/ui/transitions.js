import gsap from 'gsap';
import { dur } from '../config.js';

// Whatever appears, fades in. Watching the page keeps this in one place instead
// of at every spot that shows something. Opacity only: several of these are
// already placed or slid with transforms.
const fade = (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: dur(0.35), ease: 'power1.out', overwrite: 'auto', clearProps: 'opacity' });

export function watchTransitions() {
  const shown = new MutationObserver((changes) => {
    for (const { target } of changes) if (!target.hidden) fade(target);
  });
  for (const el of document.querySelectorAll('#index, #tour, #tip, #cue, #reset, .doc')) {
    shown.observe(el, { attributeFilter: ['hidden'] });
  }
  // A new step of the slip
  new MutationObserver(() => fade('#tour-text')).observe(document.querySelector('#tour-text'), { childList: true });
  // Controls that come and go with the view, or once the room is entered
  new MutationObserver(() => fade('.hud > *'))
    .observe(document.body, { attributeFilter: ['data-view'] });
}
