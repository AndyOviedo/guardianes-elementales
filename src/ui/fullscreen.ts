import { assetUrl } from '../render/assets';
import { root } from './common';
import { isTouch } from './touch';

/** Safari de iPhone no deja poner una página a pantalla completa. */
const able = !!document.fullscreenEnabled;
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const on = () => !!document.fullscreenElement;

/** Se quiere seguir a pantalla completa hasta que se sale con el botón. */
let wanted = false;

/** Entra o sale. En Android además gira la pantalla sola. */
async function toggle(): Promise<void> {
  try {
    wanted = !on();
    if (on()) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (isTouch()) await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock('landscape');
  } catch { /* Sin permiso o sin giro automático: se gira a mano. */ }
}

const ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 7V2h5M13 2h5v5M18 13v5h-5M7 18H2v-5"/></svg>';
const label = () => (on() ? 'Salir de pantalla completa' : 'Pantalla completa');
export const fullButton = (cls: string) => (able && !installed ? `<button class="${cls} full" title="${label()}" aria-label="${label()}">${ICON}<span>${label()}</span></button>` : '');
document.addEventListener('fullscreenchange', () => document.querySelectorAll('button.full:not(.turn button)').forEach((b) => { b.querySelector('span')!.textContent = b.ariaLabel = (b as HTMLElement).title = label(); }));
root.addEventListener('click', (e) => { if ((e.target as Element).closest('button.full')) void toggle(); });
// Un roce en el borde (el gesto de «atrás») saca de la pantalla completa y suelta el giro: el siguiente toque la recupera.
addEventListener('pointerup', (e) => { if (wanted && !on() && isTouch() && !(e.target as Element).closest?.('button.full')) void toggle(); }, true);
// Mantener pulsado un botón no abre el menú del navegador.
addEventListener('contextmenu', (e) => { if (isTouch() && !(e.target as Element).closest?.('input')) e.preventDefault(); });

/** En un celular de pie tapa el juego y pide girarlo. */
export function askToTurn(onChange: (blocked: boolean) => void): () => boolean {
  const upright = matchMedia('(orientation: portrait)');
  const el = document.createElement('section');
  el.className = 'turn';
  el.setAttribute('role', 'alert');
  const art = assetUrl('personajes/rayo/retrato');
  el.innerHTML = `<div class="phone">${art ? `<img src="${art}" alt="">` : ''}</div><h2>Gira el celular</h2><p>Elemental Warriors: Survivors se juega en horizontal.</p>
    ${able ? '<button class="go full">Girar y jugar a pantalla completa</button>' : ''}<p class="hint">Si no gira, quita el bloqueo de rotación del celular.</p>`;
  const blocked = () => isTouch() && upright.matches;
  let was = false;
  const check = () => {
    if (blocked() === was) return;
    was = !was;
    if (was) root.append(el); else el.remove();
    onChange(was);
  };
  upright.addEventListener('change', check);
  addEventListener('pointerdown', check);
  check();
  return blocked;
}
