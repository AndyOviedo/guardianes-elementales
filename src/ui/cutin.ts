import { SPECIAL_EVOLVED } from '../core/cards';
import { CHARACTERS, type Element } from '../data/characters';
import { assetUrl } from '../render/assets';
import { css, esc, portraits, root } from './common';

const DURATION = 1500;

/** Viñeta de cómic que anuncia el especial. Llama a `onDone` al terminar. */
export function showCutIn(who: Element, name: string, level: number, evolved: boolean, onDone: () => void): void {
  const c = CHARACTERS[who];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = 'cutin';
  // Con dos dibujos, cada vez sale uno al azar.
  const art = [`personajes/${who}/especial`, `personajes/${who}/especial_b`].map(assetUrl).filter((u) => u !== undefined);
  el.style.setProperty('--c', css(c.color));
  el.innerHTML = `<div class="band"><div class="art"><i class="lines"></i><i class="dots"></i><img src="${art[Math.floor(Math.random() * art.length)] ?? portraits[who]}" alt=""></div></div>
    <p><small>${esc(name)}, especial nivel ${level}${evolved ? ', evolución máxima' : ''}</small><strong>¡${evolved ? SPECIAL_EVOLVED[who] : c.special.name}!</strong><em lang="ja">${c.special.japanese}</em></p>`;
  root.append(el);
  el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: DURATION, fill: 'both' });
  if (!calm) {
    const ease = 'cubic-bezier(.16, 1, .3, 1)';
    el.querySelector('.band')!.animate([{ transform: 'translateX(-105%)' }, { transform: 'none' }], { duration: 280, easing: ease, fill: 'both' });
    el.querySelector('img')!.animate([{ transform: 'translateX(-55%) scale(1.25)' }, { transform: 'translateX(0) scale(1)', offset: 0.28, easing: 'linear' }, { transform: 'translateX(3%) scale(1.04)' }], { duration: DURATION, easing: ease, fill: 'both' });
    el.querySelector('.lines')!.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(8deg)' }], { duration: DURATION });
    el.querySelector('p')!.animate([{ transform: 'rotate(-5deg) scale(2.4)', opacity: 0 }, { transform: 'rotate(-5deg) scale(1)', opacity: 1 }], { duration: 220, delay: 240, easing: 'cubic-bezier(.2, 1.2, .4, 1)', fill: 'both' });
  }
  setTimeout(() => { el.remove(); onDone(); }, DURATION);
}
