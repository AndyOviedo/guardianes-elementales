import * as Phaser from 'phaser';
import { FOOT, type Fx } from '../core/world';
import { BOSSES, LORDS } from '../data/enemies';
import { pieceOf } from '../story/pieces';
import type { Zone } from '../story/types';
import { BLAST_R, BOLT, CHARGE, HOLD_R, PACK, ROCK, ROOT, type StoryWorld } from '../story/world';
import { assetUrl, HERO_HEIGHT, spriteConfig, want } from './assets';
import { artKeys, drawArt } from './story-art';
import { Daylight } from './daylight';
import { look } from './quality';
import { Sky } from './weather';
import { feeling } from '../story/emotion';

const GROUND = -1e6, OVER = 1e6;
type Img = Phaser.GameObjects.Image;

const custom = (name: string) => assetUrl(`historia/${name}`);
const loadImage = async (url: string) => { const i = new Image(); i.src = url; await i.decode(); return i; };

/** Prepara los dibujos: los propios si están en `assets/historia/` y, si no, los provisionales. */
export async function prepareStory(scene: Phaser.Scene, zone: Zone, more: { looks: string[]; arts: string[] } = { looks: [], arts: [] }): Promise<void> {
  const make = async (key: string, name: string, draw: () => HTMLCanvasElement) => {
    if (scene.textures.exists(key)) return;
    const url = custom(name);
    if (url) try { scene.textures.addImage(key, await loadImage(url)); return; } catch { /* queda el provisional */ }
    scene.textures.addCanvas(key, draw());
  };
  // De cada habitante, sus vistas: de frente siempre; de espaldas y de perfil, si las hay.
  const looks = new Set([...zone.villagers.map((v) => v.look), ...more.looks]);
  // La grieta es la de Desgarro, el ataque de Oscuridad: un cuadro por paso, para que se mueva.
  const rift = assetUrl('efectos/desgarro3d_oscuridad');
  if (rift && !scene.textures.exists('h:rasgon')) try { scene.textures.addSpriteSheet('h:rasgon', await loadImage(rift), { frameWidth: 224, frameHeight: 224 }); } catch { /* queda la provisional */ }
  const used = new Set([...artKeys, ...more.arts, ...(zone.wood ?? WOOD), ...zone.paved.map((p) => p.art ?? 'suelo_plaza'), zone.road ?? 'camino', ...(zone.lakes ?? []).map((l) => `lago_${l.kind}`), ...(zone.decks?.length ? [zone.decks.some((d) => d.grown) ? 'losa_hielo' : 'tablas'] : []), ...FLAMES, ...zone.structures.map((s) => s.art), ...zone.animals.map((a) => a.art), ...zone.finds.map((f) => f.art ?? f.item)]);
  // Quienes caminan contigo tienen sus pasos dibujados: ocho cuadros por vista.
  await Promise.all(MOODS.filter((m) => !scene.textures.exists(`h:globos/${m}`)).map(async (m) => { const url = assetUrl(`interfaz/globos/${m}`); if (url) try { scene.textures.addImage(`h:globos/${m}`, await loadImage(url)); } catch { /* sin globo */ } }));
  const strides = [...looks].flatMap((l) => VIEWS.map((v) => `habitantes/${l}${v}_anda`)).filter((n) => custom(n) && !scene.textures.exists(`h:${n}`));
  await Promise.all(strides.map(async (n) => { try { const i = await loadImage(custom(n)!); scene.textures.addSpriteSheet(`h:${n}`, i, { frameWidth: i.width / 8, frameHeight: i.height }); } catch { /* camina con el dibujo quieto */ } }));
  await Promise.all([...[...used].map((n) => make(`h:${n}`, n, () => drawArt(n))), ...[...looks].flatMap((l) => VIEWS.map((v) => `habitantes/${l}${v}`)).filter(custom).map((n) => make(`h:${n}`, n, () => drawArt(n)))]);
}
const PERSON = 88;
/** Los personajes del grupo miden lo mismo que cuando se juega con ellos: se agranda el dibujo, no la caja, porque en la caja entran armas y llamas. */
const bodyOf = (who: string): number => { const c = spriteConfig(`personajes/${who}`); return (HERO_HEIGHT * (c.escala ?? 1)) / (c.alto ?? 192); };
const LEAFY = /arbol|pino|roble|cerezo|sauce|mangle|v_sagrado|v_plata|arbusto|hierba|flores|junco/;
const MOODS = ['globo', 'sorpresa', 'duda', 'silencio', 'enfado', 'alegria', 'risa', 'amor', 'idea', 'sudor', 'miedo', 'sueno', 'musica', 'triste', 'animo', 'brillo'];
const VIEWS = ['', '_espalda', '_lado'];
/** Lo que flota en el aire de cada región: color, tamaño y cuánto sube. */
const AIR = { brasas: { tint: 0xff8a30, size: 0.05, rise: -34, drift: 14, n: 34, alpha: 0.9 }, niebla: { tint: 0xbfe0e4, size: 2.6, rise: 0, drift: 16, n: 9, alpha: 0.13 }, hojas: { tint: 0x9be0a0, size: 0.06, rise: 22, drift: 40, n: 26, alpha: 0.85 } };
const FLAMES = [1, 2, 3, 4, 5, 6, 7].map((n) => `hoguera_${n}`);
/** Árboles del bosque que cierra el mapa. */
const WOOD = ['pino', 'roble', 'pino', 'pino', 'sauce'];

/** Lo que Historia añade al combate: caminos, casas, habitantes, hogueras y la grieta. */
export class StoryLayer {
  private fixed: { img: Img; x: number; y: number; r: number }[] = [];
  private tall: { img: Img; footY: number }[] = [];
  private folk = new Map<string, { img: Img; mark: Img; name: Phaser.GameObjects.Text }>();
  private flames: Img[] = [];
  private pets: { img: Img; x: number; y: number; roam: number; s: number }[] = [];
  private finds = new Map<string, Img>();
  private chests: { id: string; img: Phaser.GameObjects.Sprite }[] = [];
  private lamps: { img: Img; lit?: [number, number]; glow?: [string, number] }[] = [];
  private rubble: { img: Img; gone: [number, number] }[] = [];
  /** Lo que aparece al atender algo, y los hilos de la cueva. */
  private sprouts: { img: Img; grown: [number, number]; k: number }[] = [];
  private cords: Phaser.GameObjects.TileSprite[] = [];
  /** Losas de hielo, calles de la manada y sus lobos. */
  private floes: { img: Img; grown: [number, number]; sx: number; sy: number; k: number }[] = [];
  private tracks: Phaser.GameObjects.TileSprite[] = [];
  private wolves: Phaser.GameObjects.Sprite[] = [];
  private flock: Img[] = [];
  /** Campanas que flotan y se mecen. */
  private bells: { img: Img; y: number; n: number }[] = [];
  /** Por dónde va a embestir el Minotauro. */
  private lane: Phaser.GameObjects.TileSprite;
  private motes: Img[] = [];
  private champions: { name: Phaser.GameObjects.Text; glow: Img }[] = [];
  private rift: Img;
  private halos: Img[] = [];
  private ring: Img;
  private mate: Phaser.GameObjects.Sprite;
  private mateName: Phaser.GameObjects.Text;
  private beast?: Img;
  /** El jefe que mira su prueba, y cuándo se fijó en la última oleada. */
  private host?: Phaser.GameObjects.Sprite;
  private roar = { n: -1, t: -9 };
  /** Bocadillos de las charlas entre vecinos. */
  private bubble: Phaser.GameObjects.Text;
  private bubbleBack: Phaser.GameObjects.Graphics;
  private riftGlow: Img;
  private day: Daylight;
  private sky: Sky;
  /** Plantas que se mecen con el viento. */
  private sway: { img: Img; n: number; k: number }[] = [];
  private globe: Img;
  private sign: Img;
  private seen?: { id: string; t: number };
  flare(f: Fx): void { this.day.flare(f); }
  private t = 0;

  constructor(private scene: Phaser.Scene, private w: StoryWorld) {
    this.lane = scene.add.tileSprite(0, 0, 10, 10, scene.textures.exists('efectos/embestida') ? 'efectos/embestida' : 'h:brillo').setOrigin(0, 0.5).setDepth(GROUND + 4.35).setBlendMode('ADD').setVisible(false);
    const c = w.zone, add = (key: string, x: number, y: number) => scene.add.image(x, y, `h:${key}`);
    const keep = (img: Img, r = 160) => { this.fixed.push({ img, x: img.x, y: img.y, r }); return img; };
    for (const l of c.lakes ?? []) { const img = add(`lago_${l.kind}`, l.x, l.y).setDepth(GROUND + 0.2).setFlipX(!!l.flip); keep(img.setScale(l.rx / (img.width * 0.45), l.ry / (img.height * 0.43)), Math.max(l.rx, l.ry) * 1.2); }
    for (const d of c.decks ?? []) {
      const w0 = d.x1 - d.x0, h0 = d.y1 - d.y0, across = w0 > h0;
      if (d.grown) { const img = add('losa_hielo', (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2 + 10).setDepth(GROUND + 0.32 + d.x0 / 1e5), sx = (w0 + 34) / img.width, sy = (h0 + 44) / img.height; this.floes.push({ img: img.setVisible(false), grown: d.grown, sx, sy, k: -1 }); continue; }
      scene.add.tileSprite((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, across ? w0 : h0, across ? h0 : w0, 'h:tablas').setTileScale(0.62).setAngle(across ? 0 : 90).setDepth(GROUND + 0.32);
      const rim = scene.add.graphics().setDepth(GROUND + 0.33);
      rim.fillStyle(0x2a1c18, 0.5).fillRect(d.x0, d.y1, w0, 9).lineStyle(4, 0x3a261e).strokeRect(d.x0, d.y0, w0, h0);
    }
    const out = c.structures.some((s) => s.art === 'arco_norte') ? [{ width: c.roads[0].width, points: [{ x: c.bounds.x1 - 40, y: 0 }, { x: c.bounds.x1 + 460, y: -50 }, { x: c.bounds.x1 + 1000, y: 20 }] }] : [];
    for (const road of [...c.roads, ...out]) for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 34);
      for (let k = 0; k <= n; k++) keep(add(c.road ?? 'camino', a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n).setDepth(GROUND + 0.3).setScale(road.width / 130).setRotation((k * 2.4) % 6.28).setAlpha(0.62));
    }
    for (const p of c.paved) keep(add(p.art ?? 'suelo_plaza', p.x, p.y).setDepth(GROUND + 0.35).setScale(p.size * 0.75), 500);
    const trees = c.wood ?? WOOD;
    // El borde del mapa es un bosque cerrado; solo se abre donde está la salida.
    const b = c.bounds, gates = [...c.gates, ...c.structures.filter((s) => s.art === 'arco_norte').map((s) => ({ x: s.x, y: 0, way: true }))];
    const wood = (x: number, y: number) => { const n = Math.abs(Math.round(x * 3 + y * 7)); if (!gates.some((g) => Math.abs(y - g.y - 40) < ('way' in g ? 128 : 170) && Math.abs(x - g.x) < ('way' in g ? 2000 : 420))) this.stand(trees[n % trees.length], x + ((x * 7 + y * 3) % 40), y + ((x * 5 + y) % 30), 0.78 + (n % 30) / 100); };
    for (let x = b.x0 - 40; x <= b.x1 + 60; x += 128) { wood(x, b.y0 - 6); wood(x + 62, b.y0 - 84); wood(x, b.y1 + 120); wood(x + 62, b.y1 + 190); }
    for (let y = b.y0 + 60; y < b.y1; y += 104) { wood(b.x0 - 80, y); wood(b.x0 - 190, y + 50); wood(b.x1 + 80, y); wood(b.x1 + 190, y + 50); }
    // Tras la salida, el camino se adentra en el bosque.
    if (gates.some((g) => 'way' in g)) for (let x = b.x1 + 300; x < b.x1 + 980; x += 118) for (let y = -620; y <= 700; y += 104) if (Math.abs(y - 60) > 110) wood(x + ((y / 104) % 2) * 50, y);
    for (const s of c.structures) { const img = this.stand(s.art, s.x, s.y, s.scale, s.flip, s.dim); if (s.lit || s.glow) this.lamps.push({ img, lit: s.lit, glow: s.glow }); if (s.gone) this.rubble.push({ img, gone: s.gone }); if (s.grown) this.sprouts.push({ img, grown: s.grown, k: -1 }); }
    for (const q of c.chests ?? []) { const img = scene.add.sprite(q.x, q.y, 'efectos/cofre3d_raro', 0).setOrigin(0.5, 0.86).setDepth(q.y - FOOT); this.chests.push({ id: q.id, img: img.setScale(96 / img.height) }); }
    for (const a of c.animals) { const img = add(a.art, a.x, a.y).setOrigin(0.5, 0.95).setScale(pieceOf(a.art).s); this.pets.push({ img, x: a.x, y: a.y, roam: a.roam ?? 0, s: pieceOf(a.art).s }); }
    for (const f of c.fires) {
      const glow = scene.add.image(f.x, f.y, 'h:brillo').setTint(0xffa040).setBlendMode('ADD').setDepth(GROUND + 2);
      const fire = add('hoguera_1', f.x, f.y + 26).setOrigin(0.5, 1).setScale(0.62).setDepth(f.y - FOOT + 10);
      keep(glow, 260); keep(fire);
      this.flames.push(fire, glow);
    }
    for (const f of c.finds) this.finds.set(f.id, add(f.art ?? f.item, f.x, f.y).setOrigin(0.5, 0.9).setScale(pieceOf(f.art ?? f.item).s * 1.1).setDepth(f.y).setVisible(false));
    const label = (size: number, color: string) => scene.add.text(0, 0, '', { fontFamily: 'Bahnschrift, "Arial Narrow", sans-serif', fontSize: `${size}px`, color, stroke: '#12101c', strokeThickness: size > 20 ? 5 : 3, resolution: 2 }).setOrigin(0.5).setDepth(OVER);
    for (const v of c.villagers) {
      const img = add(`habitantes/${v.look}`, v.x, v.y).setOrigin(0.5, 0.98);
      img.setScale(PERSON / img.height).setDepth(v.y - FOOT);
      this.folk.set(v.id, { img, mark: add('aviso', v.x, v.y).setDepth(OVER).setScale(0.46), name: label(14, '#fff').setText(v.name) });
    }
    const air = c.air && AIR[c.air];
    if (air) for (let i = 0; i < air.n; i++) this.motes.push(scene.add.image(0, 0, 'h:brillo').setTint(air.tint).setAlpha(air.alpha).setBlendMode(c.air === 'niebla' ? 'NORMAL' : 'ADD').setDepth(OVER - 2).setScale(air.size * (0.7 + (i % 5) * 0.18)));
    this.riftGlow = scene.add.image(0, 0, 'h:brillo').setTint(0x9a4dff).setBlendMode('ADD').setDepth(GROUND + 2).setVisible(false);
    this.rift = scene.textures.exists('h:rasgon') ? scene.add.sprite(0, 0, 'h:rasgon', 5).setVisible(false) : add('grieta', 0, 0).setVisible(false);
    this.ring = scene.add.image(0, 0, 'h:brillo').setTint(0xffe08a).setBlendMode('ADD').setDepth(GROUND + 1.5).setVisible(false);
    this.mate = scene.add.sprite(0, 0, 'h:aviso').setOrigin(0.5, 0.98).setVisible(false);
    this.mateName = label(14, '#ffe9a8').setVisible(false);
    this.bubble = scene.add.text(0, 0, '', { fontFamily: 'Bahnschrift, "Arial Narrow", sans-serif', fontSize: '15px', color: '#2a1c18', align: 'center', wordWrap: { width: 190 }, resolution: 2 }).setOrigin(0.5, 1).setDepth(OVER + 1).setVisible(false);
    this.bubbleBack = scene.add.graphics().setDepth(OVER);
    this.day = new Daylight(scene, w);
    this.sky = new Sky(scene, w);
    this.globe = scene.add.image(0, 0, 'h:globos/globo').setOrigin(0.08, 0.97).setDepth(OVER + 1).setVisible(false);
    this.sign = scene.add.image(0, 0, 'h:globos/alegria').setDepth(OVER + 2).setVisible(false);
  }

  private stand(art: string, x: number, y: number, scale = 1, flip = false, dim = false): Img {
    const img = this.scene.add.image(x, y, `h:${art}`).setOrigin(0.5, 0.985).setFlipX(flip);
    img.setScale(pieceOf(art).s * scale).setDepth(y - FOOT);
    if (dim) img.setTint(0x6a6488);
    if (art.startsWith('campana_')) this.bells.push({ img, y, n: x * 0.02 });
    if (LEAFY.test(art)) this.sway.push({ img, n: x * 0.013 + y * 0.007, k: /arbusto|hierba|flor|junco/.test(art) ? 1.8 : 1 });
    this.fixed.push({ img, x, y: y - img.displayHeight / 2, r: Math.max(img.displayWidth, img.displayHeight) });
    if (img.displayHeight > 90) this.tall.push({ img, footY: y });
    return img;
  }

  private riftX = NaN;
  private opening = 0;

  /** Resplandor en el suelo bajo lo que hay que recoger, atender o defender: así no se confunde con los adornos. */
  private guides(t: number): void {
    const w = this.w, s = w.onSite ? w.task : undefined, spots: { x: number; y: number; side?: boolean }[] = [...w.spotsLeft(s)];
    for (const q of w.chapter.sides) if ('item' in q.goal && w.pending(q)) { const { item } = q.goal; spots.push(...w.zone.finds.filter((f) => f.item === item && !w.run.found.includes(f.id)).map((f) => ({ x: f.x, y: f.y, side: true }))); }
    if (s?.kind === 'hold' && !w.holding) spots.push(s.at);
    for (const q of w.chapter.sides) if ('spots' in q.goal && !q.goal.hints) spots.push(...w.sideSpots(q).map((p) => ({ x: p.x, y: p.y, side: true })));
    this.decals = 0;
    for (const q of w.chapter.sides) if ('rings' in q.goal && w.trial?.q === q) {
      // El aro que toca es un remolino que gira; el siguiente se adivina.
      q.goal.rings.slice(w.run.sides[q.id], w.run.sides[q.id] + 2).forEach((p, i) => { this.decal('vortice_viento', p.x, p.y - 30, i ? 104 : 142 + Math.sin(t * 5) * 6, { tint: i ? 0x8fb8b0 : 0xffffff, alpha: i ? 0.35 : 1, turn: t * 1.5, over: true, t }); if (!i) { this.decal('vortice_viento', p.x, p.y - 30, 104, { tint: 0xd8fff0, alpha: 0.6, turn: -t * 2.2, over: true, add: true, t }); this.decal('circulo_viento', p.x, p.y + 12, 190, { flat: 0.5, turn: t * 0.6, alpha: 0.8 }); spots.push({ ...p, side: true }); } });
    }
    // Lo que se escucha tarda siempre lo mismo: el círculo interior crece hasta llenar el de fuera.
    if (w.hush > 0) { const k = Math.min(1, w.hush / 4); this.decal('circulo_viento', w.x, w.y + FOOT, 190, { flat: 0.56, turn: t * 0.3, alpha: 0.45 }); this.decal('circulo_viento', w.x, w.y + FOOT, 30 + 160 * k, { flat: 0.56, turn: -t * 0.9, alpha: 1, add: true }); }
    // La mecha: un círculo fija hasta dónde llega y otro se cierra con el tiempo que queda.
    for (const f of w.fuses) { const k = Math.max(0, Math.min(1, f.left / f.full)), on = 0.6 + 0.4 * Math.sin(t * (10 + 26 * (1 - k))); this.decal('zona_fuego', f.x, f.y, BLAST_R * 2, { alpha: 0.32 + 0.3 * (1 - k), t }); this.decal('circulo_fuego', f.x, f.y, BLAST_R * 2.05, { turn: t * 0.4, alpha: 0.75 + 0.25 * on }); this.decal('circulo_fuego', f.x, f.y, BLAST_R * 2 * (0.18 + 0.82 * k), { turn: -t * 1.1, alpha: on, add: true }); }
    spots.forEach((p, i) => {
      const h = this.halos[i] ??= this.scene.add.image(0, 0, 'h:brillo').setBlendMode('ADD').setDepth(GROUND + 2.5);
      h.setVisible(true).setTint(p.side ? 0x8fe8ff : 0xffd75a).setPosition(p.x, p.y + 4).setScale(0.95 + Math.sin(t * 3 + i) * 0.12, 0.42 + Math.sin(t * 3 + i) * 0.05).setAlpha(0.95);
    });
    for (let i = spots.length; i < this.halos.length; i++) this.halos[i].setVisible(false);
    this.ring.setVisible(w.holding);
    if (w.holding && s?.kind === 'hold') this.ring.setPosition(s.at.x, s.at.y).setScale((HOLD_R * 2.3) / this.ring.width * (1 + 0.02 * Math.sin(t * 3)), (HOLD_R * 1.8) / this.ring.width).setTint(0xaef4ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.85);
  }

  private pals: Phaser.GameObjects.Sprite[] = [];
  /** El resto del grupo. En combate se aparta. */
  private party(shadows: Phaser.GameObjects.Graphics, t: number, dt: number): void {
    const w = this.w, fade = w.fighting && !w.bull ? 0 : 1;
    w.mates.forEach((m, i) => {
      const p = this.pals[i] ??= this.scene.add.sprite(m.x, m.y, 'h:aviso').setOrigin(0.5, 0.98).setAlpha(0);
      p.setAlpha(p.alpha + Math.max(-dt * 4, Math.min(dt * 3, (w.bull ? 0.5 : fade) - p.alpha))).setVisible(p.alpha > 0.02);
      if (!p.visible) return;
      const view = Math.abs(m.dx) > Math.abs(m.dy) * 0.9 ? '_lado' : m.dy < 0 ? '_espalda' : '', key = `h:habitantes/h_${m.who}${view}`, walk = m.moving && this.scene.textures.exists(`${key}_anda`), use = walk ? `${key}_anda` : key;
      if (!this.scene.textures.exists(use)) { p.setVisible(false); return; }
      if (p.texture.key !== use) p.setTexture(use);
      if (walk) p.setFrame(Math.floor(t * 13 + i * 3) % 8);
      const k = bodyOf(m.who);
      p.setPosition(m.x, m.y + FOOT).setDepth(m.y).setScale(k * (view === '_lado' && m.dx < 0 ? -1 : 1), k * (m.moving ? 1 : 1 + Math.sin(t * 2.4 + i) * 0.014));
      if (p.alpha > 0.5) shadows.fillEllipse(m.x, m.y + FOOT, 38, 13, 14);
    });
    for (let i = w.mates.length; i < this.pals.length; i++) this.pals[i].setVisible(false);
  }

  /** Por dónde va a embestir y dónde va a caer cada rayo. */
  private warnings(t: number): void {
    const w = this.w, b = w.bull, s = w.task;
    if (s?.kind === 'lure' && w.onSite) s.pillars.forEach((p, i) => { if (!w.run.seen.includes(i)) { this.decal('circulo_rayo', p.x, p.y - 12, 250 + Math.sin(t * 3 + i) * 8, { flat: 0.5, turn: t * 0.7 + i, alpha: 0.9 }); this.decal('brillo', p.x, p.y - 268, 150 + Math.sin(t * 5 + i) * 16, { tint: 0x6fc4ff, alpha: 0.75, add: true, over: true }); } });
    this.lane.setVisible(!!b && b.mode === 'apunta');
    if (b) {
      const x = b.e.x, y = b.e.y + b.e.r * 0.6;
      if (b.mode === 'apunta') {
        // El suelo se abre en la dirección de la embestida. Cuando fija el rumbo, se enciende del todo y corre más deprisa.
        const locked = b.t < CHARGE.lock, k = Math.min(1, 1 - (b.t - CHARGE.lock) / (CHARGE.aim - CHARGE.lock)), L = CHARGE.reach * Math.max(0.12, Math.min(1, k)), wide = b.e.r * 2.3;
        this.lane.setPosition(x, y).setRotation(Math.atan2(b.dy, b.dx)).setSize(L, wide).setTileScale(wide / this.lane.frame.height).setAlpha(locked ? 1 : 0.5 + 0.12 * Math.sin(t * 9)).setTint(locked ? 0xffffff : 0xff8a6a);
        this.lane.tilePositionX -= (locked ? 15 : 4);
        this.decal('circulo_rayo', x, y, b.e.r * (locked ? 5.2 : 4.2), { flat: 0.5, turn: -t * (locked ? 5 : 1.6), tint: 0xff9a7a, alpha: 0.95, add: true });
      } else if (b.mode === 'aturdido') for (let i = 0; i < 5; i++) { const a = t * 3.4 + i * 1.257, back = Math.sin(a) < 0; this.decal('estrella3d_astral', b.e.x + Math.cos(a) * 54, b.e.y - b.e.r * 1.9 + Math.sin(a) * 15, back ? 24 : 32, { tint: 0xffe07a, alpha: back ? 0.7 : 1, over: true, t: t + i * 0.2 }); }
    }
    // El círculo del rayo se cierra hacia el centro: cuando llega, cae.
    for (const z of w.bolts) if (z.t > 0) { const k = 1 - z.t / BOLT.warn; this.decal('brillo', z.x, z.y + 8, BOLT.r * 2.6, { flat: 0.62, tint: 0x3f7dff, alpha: 0.35 + 0.5 * k, add: true }); for (const add of [false, true]) this.decal('circulo_rayo', z.x, z.y + 8, BOLT.r * 2.1, { flat: 0.62, turn: t * 1.2, alpha: 0.7 + 0.3 * k, add }); this.decal('circulo_rayo', z.x, z.y + 8, BOLT.r * 2.1 * (1.5 - 1.3 * k), { flat: 0.62, turn: -t * 3, tint: 0xdff0ff, alpha: 0.4 + 0.6 * k, add: true }); }
    for (let i = this.decals; i < this.sheet.length; i++) this.sheet[i].setVisible(false);
  }

  /** Raíces que brotan, el odre a la espalda, las mariposas del claro y los hilos de seda. */
  private forest(t: number): void {
    const w = this.w, s = w.onSite ? w.task : undefined;
    for (const r of w.roots) {
      if (r.t > 0) { const k = 1 - Math.min(1, r.t / ROOT.warn); this.decal('circulo_flora', r.x, r.y, ROOT.r * 2.3, { flat: 0.55, turn: t * 1.4 + r.x, alpha: 0.35 + 0.65 * k, add: true }); this.decal('circulo_flora', r.x, r.y, ROOT.r * 2.3 * (1.5 - 1.2 * k), { flat: 0.55, turn: -t * 2, tint: 0xffd27a, alpha: 0.3 + 0.7 * k, add: true }); }
      else { const k = -r.t / ROOT.up, odd = Math.round(r.x + r.y) % 2; this.decal(odd ? 'rama_a_flora' : 'rama_b_flora', r.x, r.y - 50, 150, { z: r.y + 8, frame: Math.min(13, Math.floor(k * 14)) }); }
    }
    if (w.sap > 0) { const k = pieceOf('').s, full = s?.kind === 'search' && s.carry ? w.sap / s.carry.secs : 1; this.decal('burbuja3d_agua', w.x - 20, w.y - 26 + Math.sin(t * 7) * 2, 30 + 24 * full * k, { z: w.y + 3, tint: 0xb8ffd8, t }); if (Math.sin(t * 6) > 0.2) this.decal('burbuja3d_agua', w.x - 22, w.y - 8 + ((t * 60) % 26), 9, { z: w.y + 2, tint: 0xb8ffd8, alpha: 0.8 }); }
    if (s?.kind === 'lost') {
      const go = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] } as const, n = w.run.count, right = s.route[n], others = (['n', 'e', 's', 'o'] as const).filter((d) => d !== right), lie = others[(n * 2 + 1) % 3];
      const near = Math.hypot(s.at.x - w.x, s.at.y - w.y) < 900;
      // Las mariposas van del centro a la salida buena. Las luces, desde el segundo claro, a otra.
      if (near) for (let i = 0; i < 9; i++) {
        const k = (t * 0.13 + i / 9) % 1, [dx, dy] = go[right], wob = Math.sin(t * 2.1 + i * 2) * 34, x = s.at.x + dx * k * (s.half.x + 30) + (dy ? wob : 0), y = s.at.y + dy * k * (s.half.y + 30) + (dx ? wob : 0) - 40 - Math.abs(Math.sin(t * 3 + i)) * 12, f = this.wings[i] ??= this.scene.add.image(0, 0, 'h:mariposa').setDepth(OVER - 2);
        f.setVisible(true).setTexture(i % 2 ? 'h:mariposa' : 'h:mariposa_b').setPosition(x, y).setScale((i % 2 ? 0.34 : 0.29) * (0.45 + 0.55 * Math.abs(Math.sin(t * 9 + i * 1.7))) * (dx < 0 ? -1 : 1), i % 2 ? 0.34 : 0.29).setRotation(Math.sin(t * 2 + i) * 0.25).setAlpha(Math.min(1, k * 6, (1 - k) * 6));
        this.decal('brillo', x, y, 74, { tint: 0x7dffe0, alpha: 0.55 * Math.min(1, k * 6, (1 - k) * 6), add: true, over: true });
        if (!n) continue;
        const [lx, ly] = go[lie]; this.decal('brillo', s.at.x + lx * k * s.half.x + (ly ? -wob : 0), s.at.y + ly * k * s.half.y + (lx ? -wob : 0) - 30, 44 + 12 * Math.sin(t * 5 + i), { tint: 0xffb45a, alpha: Math.min(0.9, k * 5, (1 - k) * 5), add: true, over: true });
      }
      else for (const f of this.wings) f.setVisible(false);
    } else for (const f of this.wings) f.setVisible(false);
    const web = s?.kind === 'search' ? s.threads : undefined;
    if (web && !this.scene.textures.exists('efectos/hilo_seda')) want(this.scene, 'efectos/hilo_seda');
    else if (web) web.forEach(([a, b], i) => {
      const c = this.cords[i] ??= this.scene.add.tileSprite(0, 0, 10, 40, 'efectos/hilo_seda').setOrigin(0, 0.5).setDepth(OVER - 3), k = w.silk(i), on = Math.abs((a.x + b.x) / 2 - w.x) < w.view.w + Math.abs(a.x - b.x) + 60, shake = k >= 1 ? Math.sin(t * 46 + i) * 1.6 : 0;
      // Flojo se ve apagado y fino; tenso brilla, vibra y se pone rojizo.
      c.setVisible(on).setPosition(a.x + shake, a.y).setSize(Math.hypot(b.x - a.x, b.y - a.y), 40).setRotation(Math.atan2(b.y - a.y, b.x - a.x)).setScale(1, 0.4 + 0.36 * k).setAlpha(0.42 + 0.58 * k).setTint(k >= 1 ? 0xff9ab8 : 0xdfe4ff);
      if (on && k > 0) for (let q = 0; q < 9; q++) { const m = (q + 0.5) / 9; this.decal('brillo', a.x + (b.x - a.x) * m, a.y + (b.y - a.y) * m, 210, { tint: 0xff3f7c, alpha: 0.6 * k, add: true, over: true }); }
    });
    else for (const c of this.cords) c.setVisible(false);
  }
  private wings: Img[] = [];
  /** La roca que rueda, las piedras que caen y la manada. */
  private perils(shadows: Phaser.GameObjects.Graphics, t: number): void {
    const w = this.w, r = w.rock;
    if (r) { shadows.fillEllipse(r.x, r.y + 78, 190, 54, 26); this.decal('penasco3d', r.x, r.y - 14 - Math.abs(Math.sin(r.roll / 61)) * 9, ROCK.r * 2.5, { z: r.y + 60, frame: Math.floor(r.roll / ((6.283 * ROCK.r) / 16)) % 16 }); }
    for (const b of w.rubble) {
      if (b.t <= 0) continue;
      const k = 1 - b.t / ROCK.warn, h = 620 * Math.max(0, b.t) ** 1.4;
      this.decal('circulo_tierra', b.x, b.y, ROCK.fall * 2.3, { flat: 0.6, turn: t, alpha: 0.5 + 0.5 * k, add: true }); this.decal('circulo_tierra', b.x, b.y, ROCK.fall * 2.3 * (1.6 - 1.35 * k), { flat: 0.6, turn: -t * 1.6, tint: 0xff8a5a, alpha: 0.35 + 0.65 * k, add: true });
      shadows.fillEllipse(b.x, b.y, 74 * k, 26 * k, 16); this.decal('penasco3d', b.x, b.y - 20 - h, 78, { z: h > 90 ? OVER - 2 : b.y + 20, frame: Math.floor(t * 22 + b.x) % 16 });
    }
    const sheet = 'monstruos/lobo/cuadros', cfg = spriteConfig('monstruos/lobo'), run = (cfg.animaciones as Record<string, number[]> | undefined)?.caminar_izquierda;
    let n = 0;
    w.runs.forEach((q, i) => {
      const g = this.tracks[i] ??= this.scene.add.tileSprite(0, 0, 10, 10, this.lane.texture.key).setOrigin(0, 0.5).setDepth(GROUND + 4.35).setBlendMode('ADD');
      const k = Math.min(1, 1 - q.t / PACK.warn), wide = PACK.half * 2.2, L = 1900, x0 = w.x + 950;
      // La calle se llena desde la derecha, que es por donde vienen.
      g.setVisible(true).setPosition(x0, q.y + 16).setRotation(Math.PI).setSize(q.t > 0 ? L * Math.min(1, k * 1.6) : Math.max(10, L), wide).setTileScale(wide / g.frame.height).setAlpha(q.t > 0 ? 0.35 + 0.6 * k : Math.max(0, 0.55 - (x0 - q.x) / 2600)).setTint(k > 0.75 ? 0xffffff : 0xffa05a);
      g.tilePositionX -= 5 + 9 * k;
      if (q.t > 0 || !run || !this.scene.textures.exists(sheet)) return;
      for (let j = 0; j < PACK.n; j++) {
        const x = q.x + j * PACK.gap, y = q.y + Math.sin(q.seed + j * 2.3) * 15;
        if (Math.abs(x - w.x) > 1000) continue;
        const s = this.wolves[n++] ??= this.scene.add.sprite(0, 0, sheet), f = t * 34 + j * 3.7 + q.seed, size = ((18 * 2.7) / s.frame.height) * (cfg.escala ?? 1) * 1.45;
        s.setVisible(true).setTexture(sheet, run[Math.floor(f) % run.length]).setOrigin(0.5, cfg.pie! / cfg.alto!).setPosition(x, y + 18 - Math.abs(Math.sin(f * 0.26)) * 8).setScale(size).setDepth(y);
        shadows.fillEllipse(x, y + 18, 62, 16, 14);
      }
    });
    for (let i = w.runs.length; i < this.tracks.length; i++) this.tracks[i].setVisible(false);
    for (let i = n; i < this.wolves.length; i++) this.wolves[i].setVisible(false);
  }

  private sheet: Phaser.GameObjects.Container[] = [];
  private decals = 0;
  /** Dibujo de un solo cuadro de juego: se pide cada vez y se reutiliza. `flat` lo tumba en el suelo, también al girar. */
  private decal(key: string, x: number, y: number, size: number, o: { flat?: number; turn?: number; tint?: number; alpha?: number; add?: boolean; over?: boolean; t?: number; /** Altura a la que se dibuja, si va entre los personajes. */ z?: number; frame?: number } = {}): void {
    const id = `efectos/${key}`;
    if (!this.scene.textures.exists(id)) { want(this.scene, id); return; }
    const n = this.decals++, c = this.sheet[n] ??= this.scene.add.container(0, 0, [this.scene.add.sprite(0, 0, id)]), s = c.first as Phaser.GameObjects.Sprite;
    if (s.texture.key !== id) s.setTexture(id, 0);
    const frames = s.texture.frameTotal - 1;
    if (frames > 1) s.setFrame(o.frame ?? Math.floor((o.t ?? this.t) * 16) % frames);
    s.setScale(size / s.frame.width, size / s.frame.height).setRotation(o.turn ?? 0).setTint(o.tint ?? 0xffffff).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    c.setVisible(true).setPosition(x, y).setScale(1, o.flat ?? 1).setAlpha(o.alpha ?? 1).setDepth(o.z ?? (o.over ? OVER - 1 : GROUND + 4.4));
  }

  /** Quien camina contigo, y el animal que se persigue. */
  private company(shadows: Phaser.GameObjects.Graphics, t: number): void {
    const w = this.w, b = w.buddy, p = w.prey;
    this.mate.setVisible(!!b); this.mateName.setVisible(!!b);
    if (b) {
      const dx = b.mode === 'vuelve' ? b.who.x - b.x : w.x - b.x, dy = b.mode === 'vuelve' ? b.who.y - b.y : w.y - b.y, want = Math.abs(dx) > Math.abs(dy) ? '_lado' : dy < 0 ? '_espalda' : '', base = `h:habitantes/${b.who.look}`, view = this.scene.textures.exists(base + want) ? base + want : base, steps = b.moving && this.scene.textures.exists(`${view}_anda`), key = steps ? `${view}_anda` : view;
      if (this.mate.texture.key !== key) this.mate.setTexture(key);
      if (steps) this.mate.setFrame(Math.floor(t * 13) % 8);
      // La hoja de pasos deja 12 píxeles de aire arriba y abajo.
      const k = (PERSON * (b.who.small ? 0.82 : 1.02)) / (this.mate.height - (steps ? 12 : 0)), hop = b.moving && !steps ? Math.abs(Math.sin(t * 11)) * 6 : 0;
      this.mate.setPosition(b.x, b.y + FOOT - hop).setDepth(b.y).setScale(k * (want === '_lado' && dx < 0 ? -1 : 1), k * (b.moving ? 1 : 1 + Math.sin(t * 2.6) * 0.014)).setRotation(b.moving && !steps ? Math.sin(t * 11) * 0.05 : 0);
      this.mateName.setText(b.who.name).setPosition(b.x, b.y + FOOT - (b.who.small ? 78 : 98));
      shadows.fillEllipse(b.x, b.y + FOOT, 38, 13, 14);
    }
    // Quien pone la prueba la mira de pie, y golpea el suelo al empezar cada oleada.
    const h = w.host, sheet = h && `jefes/${h.type}/cuadros`;
    this.host?.setVisible(false);
    if (h && sheet && this.scene.textures.exists(sheet)) {
      const s = this.host ??= this.scene.add.sprite(0, 0, sheet), cfg = spriteConfig(`jefes/${h.type}`), all = cfg.animaciones as Record<string, number[]>, r = [...BOSSES, ...LORDS].find((b) => b.id === h.type)!.radius;
      const n = w.danger ? w.run.count : -1;
      if (n !== this.roar.n) this.roar = { n, t: n < 0 ? -9 : t };
      const hit = Math.floor((t - this.roar.t) * 11), act = all.atacar_abajo, k = ((r * 2.7) / s.frame.height) * (cfg.escala ?? 1);
      s.setVisible(true).setTexture(sheet, hit >= 0 && hit < act.length ? act[hit] : all.caminar_abajo[0]).setOrigin(0.5, cfg.pie! / cfg.alto!).setPosition(h.at.x, h.at.y + r * 0.85).setDepth(h.at.y).setScale(k, k * (1 + Math.sin(t * 2) * 0.012));
      shadows.fillEllipse(h.at.x, h.at.y + r * 0.85, r * 2, r * 0.6, 18);
    }
    // Gallinas, cangrejos y demás fugitivos.
    w.flock.forEach((a, i) => {
      const m = this.flock[i] ??= this.scene.add.image(0, 0, `h:${a.art}`).setOrigin(0.5, 0.95), k = pieceOf(a.art).s * 1.15, hop = a.moving ? Math.abs(Math.sin(t * 16 + i)) * 7 : 0;
      // En brazos: una a cada lado, moviendo la cabeza.
      if (a.held) { const right = w.carried.indexOf(a) === 0; m.setVisible(true).setPosition(w.x + (right ? 21 : -21), w.y + 12 + Math.sin(t * 9 + i) * 1.5).setDepth(w.y + 2).setScale(k * 0.86 * (right ? -1 : 1), k * 0.86).setRotation(Math.sin(t * 7 + i * 2) * 0.09); return; }
      if (m.texture.key !== `h:${a.art}`) m.setTexture(`h:${a.art}`);
      m.setVisible(true).setPosition(a.x, a.y - hop).setDepth(a.y - FOOT).setScale(k * (a.left ? 1 : -1), k * (1 + Math.sin(t * 5 + i) * 0.02)).setRotation(a.moving ? Math.sin(t * 16 + i) * 0.12 : 0);
      shadows.fillEllipse(a.x, a.y, 34, 10, 12);
    });
    for (let i = w.flock.length; i < this.flock.length; i++) this.flock[i].setVisible(false);
    this.beast?.setVisible(!!p);
    if (p) {
      const m = this.beast ??= this.scene.add.image(0, 0, `h:${p.art}`).setOrigin(0.5, 0.95), k = pieceOf(p.art).s * 1.25, hop = p.moving ? Math.abs(Math.sin(t * 13)) * 22 : 0;
      // Está dibujado mirando a la derecha.
      m.setVisible(true).setPosition(p.x, p.y - hop).setDepth(p.y - FOOT + 8).setScale(k * (p.left ? -1 : 1), k * (p.moving ? 1.04 : 1 + Math.sin(t * 4) * 0.03)).setRotation(p.moving ? Math.cos(t * 13) * 0.16 * (p.left ? -1 : 1) : 0);
      // La hoja no anda: flota, se mece y nunca se voltea, que lleva algo escrito.
      if (p.art === 'hoja_carta') m.setY(p.y - 34 + Math.sin(t * 2.4) * 9 - hop * 0.5).setScale(k * 1.15).setRotation(Math.sin(t * (p.moving ? 6 : 1.7)) * 0.2);
      shadows.fillEllipse(p.x, p.y, 44 - hop * 0.6, 12, 12);
    }
  }

  /** Al acercarse a alguien, un globo enseña de qué humor está. */
  private greet(t: number): void {
    const n = this.w.near, v = n?.kind === 'villager' ? n.who : undefined;
    if (v?.id !== this.seen?.id) this.seen = v && { id: v.id, t };
    const mood = v && !this.w.danger && !this.w.mark(v) ? feeling(v.idle[0]?.[1] ?? '') : undefined, age = this.seen ? t - this.seen.t : 9, on = !!mood && age < 2.6 && this.scene.textures.exists(`h:globos/${mood}`) && this.scene.textures.exists('h:globos/globo');
    this.globe.setVisible(on); this.sign.setVisible(on);
    if (!on) return;
    const k = Math.min(1, age * 5) * (age < 0.3 ? 1 + Math.sin(age * 10.5) * 0.18 : 1) * Math.min(1, (2.6 - age) * 6), s = (54 / this.globe.height) * k, x = v!.x + 17, y = v!.y - (v!.small ? 74 : 92) - 10 + Math.sin(t * 3) * 1.5;
    this.globe.setPosition(x, y).setScale(s);
    this.sign.setTexture(`h:globos/${mood}`).setPosition(x + this.globe.width * 0.43 * s, y - this.globe.height * 0.55 * s).setScale((27 / Math.max(this.sign.width, this.sign.height)) * k * (1 + Math.sin(t * 5) * 0.05)).setRotation(Math.sin(t * 4) * 0.08);
  }

  /** Al pasar cerca de dos vecinos que charlan, se les oye por turnos. */
  private chat(t: number): void {
    const w = this.w, list = w.zone.chats ?? [], here = w.villagers;
    let shown = false;
    this.bubbleBack.clear();
    if (!w.danger) for (const c of list) {
      const all = c.who.map((id) => here.find((v) => v.id === id));
      if (all.some((v) => !v) || !all.some((v) => Math.hypot(v!.x - w.x, v!.y - w.y) < 240)) continue;
      // Tras la última frase, un rato de silencio.
      const turn = 2.8, k = Math.floor(t / turn) % (c.lines.length + 2), words = c.lines[k], v = all[k % all.length]!;
      if (!words || w.near) break;
      const age = t % turn, x = v.x, y = v.y - (v.small ? 92 : 114);
      this.bubble.setText(words).setPosition(x, y - 8).setAlpha(Math.min(1, age * 6, (turn - age) * 6)).setVisible(shown = true);
      const W = this.bubble.width + 22, H = this.bubble.height + 14;
      this.bubbleBack.setAlpha(this.bubble.alpha).fillStyle(0x2a1c18, 1).fillRoundedRect(x - W / 2 - 2, y - H - 3, W + 4, H + 4, 11).fillTriangle(x - 10, y - 1, x + 10, y - 1, x, y + 13)
        .fillStyle(0xfff6de, 1).fillRoundedRect(x - W / 2, y - H - 1, W, H, 9).fillTriangle(x - 7, y - 2, x + 7, y - 2, x, y + 9);
      break;
    }
    if (!shown) this.bubble.setVisible(false);
  }

  update(shadows: Phaser.GameObjects.Graphics, dt: number): void {
    const w = this.w, { x, y } = w, t = (this.t += Math.min(0.05, dt)), vw = w.view.w, vh = w.view.h;
    // Solo se dibuja lo que cae en pantalla.
    for (const f of this.fixed) f.img.setVisible(Math.abs(f.x - x) < vw + f.r && Math.abs(f.y - y) < vh + f.r);
    for (const o of this.tall) if (o.img.visible) {
      const b = o.img, hides = y + FOOT < o.footY && y > o.footY - b.displayHeight && Math.abs(x - b.x) < b.displayWidth * 0.46;
      b.setAlpha(b.alpha + Math.max(-0.07, Math.min(0.07, (hides ? 0.45 : 1) - b.alpha)));
      shadows.fillEllipse(b.x, o.footY - 4, b.displayWidth * 0.6, 26, 20);
    }
    this.flames.forEach((f, i) => { if (i % 2) f.setScale(1.5 + Math.sin(t * 11 + i) * 0.1).setAlpha(0.5); else f.setTexture(`h:${FLAMES[1 + (Math.floor(t * 9 + i) % 6)]}`); });
    // Los animales dan paseos cortos y se paran a ratos.
    for (const p of this.pets) {
      const on = Math.abs(p.x - x) < vw + 140 && Math.abs(p.y - y) < vh + 140;
      p.img.setVisible(on);
      if (!on) continue;
      const k = t * 0.32 + p.x * 0.7, go = p.roam ? Math.max(-1, Math.min(1, Math.sin(k) * 1.7)) : 0, moving = p.roam > 0 && Math.abs(Math.sin(k) * 1.7) < 1;
      const px = p.x + go * p.roam, py = p.y + Math.sin(k * 2) * p.roam * 0.12, breathe = 1 + Math.sin(t * 3 + p.x) * 0.018;
      p.img.setPosition(px, py - (moving ? Math.abs(Math.sin(t * 9)) * 5 : 0)).setDepth(py - FOOT).setScale(p.s * (p.roam && Math.cos(k) > 0 ? -1 : 1), p.s * breathe);
      shadows.fillEllipse(px, py, p.img.width * p.s * 0.7, 9, 12);
    }
    const here = new Set(w.villagers.map((v) => v.id));
    for (const v of w.zone.villagers) {
      const f = this.folk.get(v.id)!, on = here.has(v.id), mark = on ? w.mark(v) : undefined;
      f.img.setVisible(on && Math.abs(v.x - x) < vw + 80 && Math.abs(v.y - y) < vh + 120);
      // Mira a quien se le acerca; si no hay nadie, de vez en cuando echa un vistazo a los lados.
      const dx = x - v.x, dy = y - v.y, close = Math.hypot(dx, dy) < 260, mood = Math.sin(t * 0.21 + v.x * 1.7 + v.y);
      const want = close ? (Math.abs(dx) > Math.abs(dy) * 1.15 ? '_lado' : dy < 0 ? '_espalda' : '') : Math.abs(mood) > 0.72 ? '_lado' : '';
      const base = `h:habitantes/${v.look}`, key = this.scene.textures.exists(base + want) ? base + want : base, left = close ? dx < 0 : mood < 0;
      if (f.img.texture.key !== key) f.img.setTexture(key);
      const breathe = 1 + Math.sin(t * 2.6 + v.x) * 0.014, k = v.look.startsWith('h_') ? bodyOf(v.look.slice(2)) : (PERSON * (v.small ? 0.82 : 1.02)) / f.img.height;
      f.img.setScale(k * ((want === '_lado' || (want && key === base)) && left ? -1 : 1), k * breathe);
      const top = v.y - (v.small ? 72 : 92);
      f.mark.setVisible(!!mark).setTexture(mark === '?' ? 'h:espera' : 'h:aviso').setPosition(v.x, top - 26 + Math.sin(t * 4) * 3);
      f.name.setVisible(on && Math.hypot(x - v.x, y - v.y) < 230).setPosition(v.x, top);
      if (on) shadows.fillEllipse(v.x, v.y, 40, 14, 14);
    }
    const wanted = new Set(w.chapter.sides.flatMap((q) => ('item' in q.goal && w.pending(q) ? [q.goal.item] : [])));
    for (const f of w.zone.finds) this.finds.get(f.id)!.setVisible(wanted.has(f.item) && !w.run.found.includes(f.id)).setPosition(f.x, f.item === 'carta' ? f.y - 30 + Math.sin(t * 1.3 + f.x) * 12 : f.y - Math.abs(Math.sin(t * 3)) * 4).setRotation(f.item === 'carta' ? Math.sin(t * 0.9 + f.y) * 0.3 : 0);
    for (const q of this.chests) { const open = w.run.found.includes(q.id); q.img.setFrame(open ? Math.min(6, q.img.texture.frameTotal - 2) : 0).setAlpha(open ? 0.55 : 1); }
    const passed = ([s, i]: [number, number]) => w.run.step > s || (w.run.step === s && w.run.seen.includes(i));
    for (const r of this.rubble) if (passed(r.gone)) r.img.setVisible(false);
    // El árbol sano asoma detrás del enfermo: crece un poco de más y se asienta.
    for (const g of this.sprouts) { const on = passed(g.grown); if (!on) { g.img.setVisible(false); g.k = 0; continue; } if (g.k < 0) g.k = 1; else if (g.k < 1) { g.k = Math.min(1, g.k + dt * 0.9); const e = g.k, s = pieceOf('v_sagrado').s * 1.05 * (0.86 + 0.14 * (1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2)); g.img.setScale(s); g.img.setTint(Phaser.Display.Color.GetColor(200 + 55 * e, 255, 190 + 65 * e)); } }
    for (const f of this.floes) { const on = passed(f.grown); f.img.setVisible(on); if (!on) { f.k = 0; continue; } f.k = f.k < 0 ? 1 : Math.min(1, f.k + dt * 1.8); const e = 1 + 2.4 * (f.k - 1) ** 3 + 1.4 * (f.k - 1) ** 2; f.img.setScale(f.sx * e, f.sy * (0.5 + 0.5 * e)).setAlpha(Math.min(1, f.k * 2)); }
    for (const l of this.lamps) { const on = l.lit ? passed(l.lit) : w.run.sides[l.glow![0]] === -1 || w.run.found.includes(l.glow!.join(':')); if (on) l.img.clearTint(); else l.img.setTint(0x585468); }
    Object.assign(this.day.gloom, this.sky.update(t, dt));
    const gale = this.sky.gale;
    for (const b of this.bells) { b.img.setY(b.y - 16 + Math.sin(t * 1.7 + b.n) * 5).setRotation(Math.sin(t * 1.3 + b.n) * 0.05); shadows.fillEllipse(b.img.x, b.y - 4, 46, 14, 14); }
    for (const s of this.sway) if (s.img.visible) s.img.setRotation(s.k * (gale * (0.022 + 0.02 * Math.sin(t * 3.1 + s.n) + 0.012 * Math.sin(t * 7.3 + s.n * 2)) + 0.006 * Math.sin(t * 1.1 + s.n)));
    this.day.update(t);
    this.greet(t);
    this.guides(t);
    this.forest(t);
    this.perils(shadows, t);
    this.warnings(t);
    this.party(shadows, t, dt);
    this.company(shadows, t);
    this.chat(t);
    // Los de élite llevan su nombre y un resplandor a los pies.
    const elites = [...w.elites].filter(([e]) => !e.dead);
    elites.forEach(([e, name], i) => {
      const c = (this.champions[i] ??= { name: this.scene.add.text(0, 0, '', { fontFamily: 'Bahnschrift, "Arial Narrow", sans-serif', fontSize: '17px', color: '#ffc46a', stroke: '#12101c', strokeThickness: 5, resolution: 2 }).setOrigin(0.5).setDepth(OVER), glow: this.scene.add.image(0, 0, 'h:brillo').setTint(0xff5a30).setBlendMode('ADD').setDepth(GROUND + 2) });
      c.name.setVisible(true).setText(name).setPosition(e.x, e.y - e.r * 2.3);
      c.glow.setVisible(true).setPosition(e.x, e.y + e.r * 0.8).setScale(e.r / 46, e.r / 100).setAlpha(0.7 + Math.sin(t * 4) * 0.2);
    });
    for (let i = elites.length; i < this.champions.length; i++) { this.champions[i].name.setVisible(false); this.champions[i].glow.setVisible(false); }
    // Brasas, niebla u hojas: siempre alrededor de la cámara, pero quietas respecto al suelo.
    const air = w.zone.air && AIR[w.zone.air];
    if (air) this.motes.forEach((m, i) => {
      // Sin partículas quedan unas pocas: son parte del sitio.
      m.setVisible(look.motes || i % 4 === 0);
      if (!m.visible) return;
      const W = vw * 2 + 300, H = vh * 2 + 300, wrap = (v: number, n: number) => ((v % n) + n) % n;
      m.setPosition(x - W / 2 + wrap(i * 397 + t * air.drift * (1 + (i % 3) * 0.4) + Math.sin(t + i) * 24 - x, W), y - H / 2 + wrap(i * 613 + t * air.rise * (1 + (i % 4) * 0.3) - y, H));
    });
    const s = w.onSite ? w.task : undefined, open = s?.kind === 'rift' || s?.kind === 'boss' ? s : undefined;
    const size = open?.kind === 'boss' ? 1.35 : w.rift > 0 ? 1.1 : 0.7;
    this.rift.setVisible(!!open); this.riftGlow.setVisible(!!open);
    if (open) {
      const at = open.kind === 'rift' ? w.riftAt(open) : open.at;
      // El desgarro está dibujado en diagonal: se pone de pie, y sus cristales van y vienen.
      if (this.rift.texture.key === 'h:rasgon') this.rift.setFrame(4 + Math.round(4 + 4 * Math.sin(t * 1.9)));
      if (at.x !== this.riftX) { this.riftX = at.x; this.opening = 0; }
      this.opening = Math.min(1, this.opening + dt * 2.1);
      const grow = this.opening * (1.15 - 0.15 * this.opening);
      this.rift.setRotation(-0.42 + Math.sin(t * 1.3) * 0.03).setPosition(at.x, at.y - 84 * size + Math.sin(t * 2) * 3).setDepth(at.y - FOOT).setScale(size * 0.95 * grow, size * (1.12 + Math.sin(t * 5) * 0.02));
      this.riftGlow.setPosition(at.x, at.y + 4).setScale(size * (2.3 + Math.sin(t * 4) * 0.2), size * 0.9).setAlpha(0.75);
      shadows.fillEllipse(at.x, at.y + 6, 120 * size, 30 * size, 20);
    }
  }
}
