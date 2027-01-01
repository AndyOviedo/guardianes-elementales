import { tr } from '../i18n/idioma';
import { SONGS, boxState, choices, choose, playSong, seekSong, setVolume, volumes, type Song } from '../audio/audio';
import { PLACES, type Place } from '../audio/lugares';
import { CHARACTERS, ELEMENTS, type Element } from '../data/characters';
import { backdrop, click, css, panel } from './common';

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const USES: Record<string, string> = { menu: 'Menú', tienda: 'Tienda', combate: 'Combate', jefe: 'Jefes', calma: 'Calma', victoria: 'Victoria',
  aldea: 'Alborada', pradera: 'Pradera', forja: 'Forja Brasa', ceniza: 'Camino de ceniza', puerto: 'Puerto Bruma', marisma: 'Marisma', raizalta: 'Raízalta', callado: 'Bosque callado', encrucijada: 'La Encrucijada', llanura: 'Llanura Rota', hondo: 'Cuevas y ruinas', fogata: 'Hoguera' };
const isHero = (u: string): u is Element => ELEMENTS.includes(u as Element);
const origin = (s: Song) => (isHero(s.uso) ? `Tema de ${CHARACTERS[s.uso].title}` : USES[s.uso] ?? s.uso);
const tone = (s: Song) => (isHero(s.uso) ? css(CHARACTERS[s.uso].color) : ({ menu: '#b48cff', tienda: '#ffc95a', combate: '#ff6a5a', jefe: '#ff3f7a', calma: '#7fd6ff', victoria: '#ffe08a' } as Record<string, string>)[s.uso] ?? '#8fe0a8');
const title = (id?: string) => SONGS.find((s) => s.id === id)?.titulo ?? 'Automática';

/** Todas las canciones, para oírlas y decidir cuál suena en cada lugar. */
export function showJukebox(onBack: () => void): void {
  let chosen = SONGS[0].id;
  const el = panel('jukebox', `
    <header><button class="plain back">← Volver</button><h2>Caja de música</h2><span>${SONGS.length} canciones</span></header>
    <div class="two">
      <div class="framed-box"><ol class="scroll">${SONGS.map((s) => `<li style="--t:${tone(s)}"><button data-song="${s.id}"><i aria-hidden="true"></i><span><b>${s.titulo}</b><small>${origin(s)}. ${s.animo}</small></span><time>${time(s.segundos)}</time></button></li>`).join('')}</ol></div>
      <div class="framed-box player">
        <div class="now"><i class="disc" aria-hidden="true"></i><div><h3></h3><p></p></div></div>
        <div class="seek"><time></time><input type="range" min="0" max="1000" value="0" aria-label="Avance de la canción"><time></time></div>
        <div class="keys-row"><button class="side" data-do="prev">Anterior</button><button class="go" data-do="play"></button><button class="side" data-do="next">Siguiente</button></div>
        <label class="vol">Volumen<input type="range" min="0" max="100" step="5" value="${Math.round(volumes.music * 100)}"></label>
        <h4>Dónde suena</h4>
        <ul class="places">${PLACES.map(([p, n]) => `<li><span>${n}<small></small></span><button class="side" data-place="${p}"></button></li>`).join('')}</ul>
      </div>
    </div>`);
  backdrop(el);
  const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const seek = $<HTMLInputElement>('.seek input'), [at, of] = el.querySelectorAll<HTMLElement>('.seek time');
  let dragging = false;
  const put = (n: HTMLElement, s: string) => { const t = tr(s); if (n.textContent !== t) n.textContent = t; };
  const paint = () => {
    const now = boxState(), s = SONGS.find((x) => x.id === chosen)!, on = now.id === chosen && !now.held;
    el.classList.toggle('sounding', on);
    el.style.setProperty('--t', tone(s));
    put($('.now h3'), s.titulo);
    put($('.now p'), `${origin(s)}. ${s.animo}. ${s.bpm} pulsos por minuto`);
    put($('[data-do=play]'), on ? 'Pausar' : 'Escuchar');
    const p = now.id === chosen ? now.at : 0;
    put(at, time(p)); put(of, time(s.segundos));
    if (!dragging) seek.value = String(Math.round(p / s.segundos * 1000));
    el.querySelectorAll<HTMLElement>('[data-song]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.song === chosen)); b.classList.toggle('on', on && b.dataset.song === chosen); });
    el.querySelectorAll<HTMLElement>('[data-place]').forEach((b) => {
      const place = b.dataset.place as Place, mine = choices[place] === chosen;
      put(b, mine ? 'Quitar' : 'Poner aquí');
      b.setAttribute('aria-pressed', String(mine));
      put(b.parentElement!.querySelector('small')!, title(choices[place]));
    });
  };
  const play = (id: string) => { chosen = id; playSong(id); paint(); };
  const step = (by: number) => { play(SONGS[(SONGS.findIndex((s) => s.id === chosen) + by + SONGS.length) % SONGS.length].id); $(`[data-song="${chosen}"]`).scrollIntoView({ block: 'nearest' }); };
  el.querySelectorAll<HTMLElement>('[data-song]').forEach((b) => b.addEventListener('click', () => play(b.dataset.song!)));
  el.querySelectorAll<HTMLElement>('[data-place]').forEach((b) => b.addEventListener('click', () => {
    const place = b.dataset.place as Place;
    choose(place, choices[place] === chosen ? undefined : chosen);
    paint();
  }));
  click(el, '[data-do=play]', () => play(chosen));
  click(el, '[data-do=prev]', () => step(-1));
  click(el, '[data-do=next]', () => step(1));
  seek.addEventListener('input', () => { dragging = true; });
  seek.addEventListener('change', () => { dragging = false; seekSong(seek.valueAsNumber / 1000); });
  $<HTMLInputElement>('.vol input').addEventListener('input', (e) => setVolume('music', (e.target as HTMLInputElement).valueAsNumber / 100));
  click(el, '.back', onBack);
  // Al acabar una sigue la siguiente de la lista, y la pantalla la acompaña.
  let heard = boxState().id;
  const tick = setInterval(() => {
    if (!el.isConnected) return clearInterval(tick);
    const { id } = boxState();
    if (id && id !== heard) chosen = id;
    heard = id;
    paint();
  }, 250);
  paint();
}
