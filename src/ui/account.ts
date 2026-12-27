import type { Status } from '../core/cloud';
import type { SaveData } from '../core/save';
import { CHARACTERS, ELEMENTS } from '../data/characters';
import { click, esc, fmt, panel } from './common';

const PRIVACY = '<a class="privacy" href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a>';

export const STATUS_TEXT: Record<Status, string> = {
  invitado: 'Iniciar sesión', sincronizando: 'Guardando en la nube', guardado: 'Guardado en la nube', pendiente: 'Pendiente de subir',
};

export interface AccountActions {
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  google: () => Promise<void>;
  reset: (email: string) => Promise<void>;
  explain: (e: unknown) => string;
  back: () => void;
}

export function showSignIn(go: AccountActions): void {
  const el = panel('naming alone account', `<form><h2>Tu cuenta</h2>
    <p>Guarda tu progreso en la nube y síguelo en otro equipo. Si ya jugaste como invitado, no lo pierdes.</p>
    <button type="button" class="google">Continuar con Google</button>
    <label>Correo<input name="email" type="email" autocomplete="email" required></label>
    <label>Contraseña<input name="password" type="password" autocomplete="current-password" minlength="6" required></label>
    <p class="note" role="status"></p>
    <div><button class="go">Entrar</button><button type="button" class="side" data-go="new">Crear cuenta</button></div>
    <div><button type="button" class="plain" data-go="reset">Olvidé mi contraseña</button><button type="button" class="plain" data-go="back">Seguir como invitado</button>${PRIVACY}</div></form>`);
  const form = el.querySelector('form')!, note = el.querySelector('.note')!;
  const [email, password] = [...form.querySelectorAll('input')];
  const say = (text: string, bad = false) => { note.textContent = text; note.classList.toggle('bad', bad); };
  const attempt = async (wait: string, job: () => Promise<void>, done: string) => {
    const buttons = [...form.querySelectorAll('button')].filter((b) => b.dataset.go !== 'back');
    buttons.forEach((b) => { b.disabled = true; });
    say(wait);
    try { await job(); say(done); } catch (e) { say(go.explain(e), true); }
    buttons.forEach((b) => { b.disabled = false; });
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); void attempt('Entrando', () => go.signIn(email.value.trim(), password.value), 'Cargando tu progreso'); });
  click(el, '[data-go=new]', () => { if (form.reportValidity()) void attempt('Creando tu cuenta', () => go.signUp(email.value.trim(), password.value), 'Cuenta creada'); });
  click(el, '.google', () => void attempt('Termina de entrar en la ventana de Google', go.google, 'Cargando tu progreso'));
  click(el, '[data-go=reset]', () => {
    if (email.reportValidity()) void attempt('Enviando', () => go.reset(email.value.trim()), 'Si ese correo tiene cuenta, te llegará un enlace para cambiar la contraseña.');
  });
  click(el, '[data-go=back]', go.back);
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') go.back(); });
  email.focus();
}

export function showAccount(email: string, status: Status, leave: () => Promise<boolean>, erase: () => void, back: () => void): void {
  const el = panel('naming alone account', `<div class="form"><h2>Tu cuenta</h2><p>${esc(email)}</p><p class="cloud">${STATUS_TEXT[status]}</p>
    <p>Al cerrar sesión, tu progreso sigue en tu cuenta y este equipo empieza de cero como invitado.</p><p class="note" role="status"></p>
    <div><button class="go">Volver</button><button class="side">Cerrar sesión</button></div>
    <div><button class="plain" data-go="erase">Borrar mi cuenta</button>${PRIVACY}</div></div>`);
  click(el, '.go', back);
  click(el, '[data-go=erase]', erase);
  const out = el.querySelector<HTMLButtonElement>('.side')!, note = el.querySelector('.note')!;
  out.addEventListener('click', async () => {
    out.disabled = true;
    note.classList.remove('bad');
    note.textContent = 'Guardando antes de salir';
    if (await leave().catch(() => false)) return;
    out.disabled = false;
    note.classList.add('bad');
    note.textContent = 'No se pudo subir tu último progreso, así que la sesión sigue abierta. Revisa la conexión e inténtalo de nuevo.';
  });
}

export interface EraseActions {
  method: 'google' | 'password';
  erase: (password?: string) => Promise<void>;
  explain: (e: unknown) => string;
  back: () => void;
  done: () => void;
}

export function showErase(email: string, go: EraseActions): void {
  const google = go.method === 'google';
  const el = panel('naming alone account', `<form><h2>¿Borrar tu cuenta?</h2>
    <p>Se borrarán la cuenta ${esc(email)} y todo tu progreso: niveles, monedas y equipo, en la nube y en este dispositivo. No se puede deshacer.</p>
    ${google ? '<p>Para confirmar que eres tú, Google te pedirá elegir esa misma cuenta.</p>'
    : '<label>Escribe tu contraseña para confirmar<input name="password" type="password" autocomplete="current-password" required></label>'}
    <p class="note" role="status"></p>
    <div><button type="button" class="go">Conservar mi cuenta</button><button class="side danger">Borrar para siempre</button></div></form>`);
  const form = el.querySelector('form')!, note = el.querySelector('.note')!, input = form.querySelector('input');
  const buttons = [...form.querySelectorAll('button')];
  let busy = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    buttons.forEach((b) => { b.disabled = true; });
    note.classList.remove('bad');
    note.textContent = google ? 'Confirma en la ventana de Google' : 'Borrando tu cuenta';
    try { await go.erase(input?.value); return showErased(go.done); } catch (err) {
      const wrong = !google && /invalid-credential|wrong-password/.test(String((err as { code?: unknown })?.code));
      note.textContent = wrong ? 'La contraseña no es correcta.' : go.explain(err);
      note.classList.add('bad');
    }
    busy = false;
    buttons.forEach((b) => { b.disabled = false; });
  });
  click(el, '.go', go.back);
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !busy) go.back(); });
  (input ?? buttons[0]).focus();
}

function showErased(done: () => void): void {
  const el = panel('naming alone account', `<div class="form"><h2>Cuenta borrada</h2>
    <p>Tu cuenta y tu progreso ya no existen. Si quieres, puedes empezar de nuevo como invitado.</p><div><button class="go">Volver al juego</button></div></div>`);
  click(el, '.go', done);
}

/** Solo se ve con `npm run dev`, mientras falta la configuración. */
export function showSetup(back: () => void): void {
  const el = panel('naming alone account', `<div class="form"><h2>Falta conectar Firebase</h2>
    <p>Las cuentas ya están programadas. Para activarlas, sigue docs/CUENTAS.md y pega los datos de tu proyecto en src/cloud/firebase.config.ts.</p>
    <p>Este aviso no aparece en la versión publicada.</p><div><button class="go">Volver</button></div></div>`);
  click(el, '.go', back);
}

const summary = (d: SaveData | null) => (d ? `<dl>${ELEMENTS.map((e) => `<dt>${CHARACTERS[e].title}</dt><dd>${d.characters[e].level}</dd>`).join('')}
  <dt>Monedas</dt><dd>${fmt(d.coins)}</dd><dt>Piezas de equipo</dt><dd>${d.items.reduce((t, i) => t + i.n, 0)}</dd></dl>` : '<p>Una partida nueva, sin progreso.</p>');

/** Los dos progresos son distintos y solo puede quedar uno. */
export function askWhich(local: SaveData, remote: SaveData | null): Promise<'equipo' | 'nube'> {
  return new Promise((resolve) => {
    const el = panel('box which', `<h2>¿Con qué progreso sigues?</h2><p>El que elijas reemplaza al otro.</p><div class="row">
      <div><h3>Este equipo</h3>${summary(local)}<button class="go" data-keep="equipo">Usar este</button></div>
      <div><h3>${remote ? 'Tu cuenta' : 'Empezar de cero'}</h3>${summary(remote)}<button class="go" data-keep="nube">Usar este</button></div></div>`);
    el.querySelectorAll<HTMLElement>('[data-keep]').forEach((b) => b.addEventListener('click', () => {
      el.remove();
      resolve(b.dataset.keep as 'equipo' | 'nube');
    }));
  });
}
