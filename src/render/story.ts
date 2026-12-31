import * as Phaser from 'phaser';
import { FOOT } from '../core/world';
import { pieceOf } from '../story/pieces';
import type { Zone } from '../story/types';
import { BLAST_R, HOLD_R, type StoryWorld } from '../story/world';
import { assetUrl } from './assets';
import { artKeys, drawArt } from './story-art';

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
  const used = new Set([...artKeys, ...more.arts, ...(zone.wood ?? WOOD), ...zone.paved.map((p) => p.art ?? 'suelo_plaza'), zone.road ?? 'camino', ...(zone.lakes ?? []).map((l) => `lago_${l.kind}`), ...(zone.decks?.length ? ['tablas'] : []), ...FLAMES, ...zone.structures.map((s) => s.art), ...zone.animals.map((a) => a.art), ...zone.finds.map((f) => f.art ?? f.item)]);
  // Quienes caminan contigo tienen sus pasos dibujados: ocho cuadros por vista.
  const strides = [...looks].flatMap((l) => VIEWS.map((v) => `habitantes/${l}${v}_anda`)).filter((n) => custom(n) && !scene.textures.exists(`h:${n}`));
  await Promise.all(strides.map(async (n) => { try { const i = await loadImage(custom(n)!); scene.textures.addSpriteSheet(`h:${n}`, i, { frameWidth: i.width / 8, frameHeight: i.height }); } catch { /* camina con el dibujo quieto */ } }));
  await Promise.all([...[...used].map((n) => make(`h:${n}`, n, () => drawArt(n))), ...[...looks].flatMap((l) => VIEWS.map((v) => `habitantes/${l}${v}`)).filter(custom).map((n) => make(`h:${n}`, n, () => drawArt(n)))]);
}
const PERSON = 88;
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
  private flock: Img[] = [];
  /** Aros, mechas y lo que se escucha. */
  private marks: Phaser.GameObjects.Graphics;
  private motes: Img[] = [];
  private champions: { name: Phaser.GameObjects.Text; glow: Img }[] = [];
  private rift: Img;
  private halos: Img[] = [];
  private ring: Img;
  private mate: Phaser.GameObjects.Sprite;
  private mateName: Phaser.GameObjects.Text;
  private beast?: Img;
  /** Bocadillos de las charlas entre vecinos. */
  private bubble: Phaser.GameObjects.Text;
  private bubbleBack: Phaser.GameObjects.Graphics;
  private riftGlow: Img;
  private t = 0;

  constructor(private scene: Phaser.Scene, private w: StoryWorld) {
    this.marks = scene.add.graphics().setDepth(GROUND + 3);
    const c = w.zone, add = (key: string, x: number, y: number) => scene.add.image(x, y, `h:${key}`);
    const keep = (img: Img, r = 160) => { this.fixed.push({ img, x: img.x, y: img.y, r }); return img; };
    for (const l of c.lakes ?? []) { const img = add(`lago_${l.kind}`, l.x, l.y).setDepth(GROUND + 0.2).setFlipX(!!l.flip); keep(img.setScale(l.rx / (img.width * 0.45), l.ry / (img.height * 0.43)), Math.max(l.rx, l.ry) * 1.2); }
    for (const d of c.decks ?? []) {
      const w0 = d.x1 - d.x0, h0 = d.y1 - d.y0, across = w0 > h0;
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
    for (const s of c.structures) { const img = this.stand(s.art, s.x, s.y, s.scale, s.flip, s.dim); if (s.lit || s.glow) this.lamps.push({ img, lit: s.lit, glow: s.glow }); if (s.gone) this.rubble.push({ img, gone: s.gone }); }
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
  }

  private stand(art: string, x: number, y: number, scale = 1, flip = false, dim = false): Img {
    const img = this.scene.add.image(x, y, `h:${art}`).setOrigin(0.5, 0.985).setFlipX(flip);
    img.setScale(pieceOf(art).s * scale).setDepth(y - FOOT);
    if (dim) img.setTint(0x6a6488);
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
    const g = this.marks.clear();
    for (const q of w.chapter.sides) if ('rings' in q.goal && w.trial?.q === q) {
      // El aro que toca brilla; el siguiente se adivina.
      q.goal.rings.slice(w.run.sides[q.id], w.run.sides[q.id] + 2).forEach((p, i) => { for (let k = 0; k < 3; k++) { const a = t * (3 + k) + k * 2; g.lineStyle(i ? 3 : 7 - k * 2, i ? 0x9fd8c8 : [0xe9fff4, 0x9ff5cf, 0x4fc79a][k], i ? 0.35 : 0.95).beginPath(); g.arc(p.x, p.y, 58 - k * 11 + Math.sin(t * 5 + k) * 2, a, a + 4.6).strokePath(); } if (!i) spots.push({ ...p, side: true }); });
    }
    // Lo que se escucha tarda siempre lo mismo.
    if (w.hush > 0) g.lineStyle(9, 0x1a0f1e, 0.6).strokeCircle(w.x, w.y + FOOT, 46).lineStyle(6, 0xaef4d8, 1).beginPath().arc(w.x, w.y + FOOT, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, w.hush / 4)).strokePath();
    for (const f of w.fuses) { const k = Math.max(0, f.left), on = Math.sin(t * (14 + 30 / (k + 0.5))) > 0; g.fillStyle(0xff5a20, on ? 0.26 : 0.13).fillCircle(f.x, f.y, BLAST_R).lineStyle(5, 0xffc04a, 0.9).strokeCircle(f.x, f.y, BLAST_R); }
    spots.forEach((p, i) => {
      const h = this.halos[i] ??= this.scene.add.image(0, 0, 'h:brillo').setBlendMode('ADD').setDepth(GROUND + 2.5);
      h.setVisible(true).setTint(p.side ? 0x8fe8ff : 0xffd75a).setPosition(p.x, p.y + 4).setScale(0.95 + Math.sin(t * 3 + i) * 0.12, 0.42 + Math.sin(t * 3 + i) * 0.05).setAlpha(0.95);
    });
    for (let i = spots.length; i < this.halos.length; i++) this.halos[i].setVisible(false);
    this.ring.setVisible(w.holding);
    if (w.holding && s?.kind === 'hold') this.ring.setPosition(s.at.x, s.at.y).setScale((HOLD_R * 2.3) / this.ring.width * (1 + 0.02 * Math.sin(t * 3)), (HOLD_R * 1.8) / this.ring.width).setTint(0xaef4ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.85);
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
      shadows.fillEllipse(p.x, p.y, 44 - hop * 0.6, 12, 12);
    }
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
      if (!words || w.near?.kind === 'villager') break;
      const age = t % turn, x = v.x, y = v.y - (v.small ? 92 : 114);
      this.bubble.setText(words).setPosition(x, y - 8).setAlpha(Math.min(1, age * 6, (turn - age) * 6)).setVisible(shown = true);
      const W = this.bubble.width + 22, H = this.bubble.height + 14;
      this.bubbleBack.setAlpha(this.bubble.alpha).fillStyle(0x2a1c18, 1).fillRoundedRect(x - W / 2 - 2, y - H - 3, W + 4, H + 4, 11).fillTriangle(x - 10, y - 1, x + 10, y - 1, x, y + 13)
        .fillStyle(0xfff6de, 1).fillRoundedRect(x - W / 2, y - H - 1, W, H, 9).fillTriangle(x - 7, y - 2, x + 7, y - 2, x, y + 9);
      break;
    }
    if (!shown) this.bubble.setVisible(false);
  }

  update(shadows: Phaser.GameObjects.Graphics): void {
    const w = this.w, { x, y } = w, t = (this.t += 1 / 60), vw = w.view.w, vh = w.view.h;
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
      const breathe = 1 + Math.sin(t * 2.6 + v.x) * 0.014, k = (PERSON * (v.small ? 0.82 : 1.02)) / f.img.height;
      f.img.setScale(k * ((want === '_lado' || (want && key === base)) && left ? -1 : 1), k * breathe);
      const top = v.y - (v.small ? 72 : 92);
      f.mark.setVisible(!!mark).setTexture(mark === '?' ? 'h:espera' : 'h:aviso').setPosition(v.x, top - 26 + Math.sin(t * 4) * 3);
      f.name.setVisible(on && Math.hypot(x - v.x, y - v.y) < 230).setPosition(v.x, top);
      if (on) shadows.fillEllipse(v.x, v.y, 40, 14, 14);
    }
    const wanted = new Set(w.chapter.sides.flatMap((q) => ('item' in q.goal && w.pending(q) ? [q.goal.item] : [])));
    for (const f of w.zone.finds) this.finds.get(f.id)!.setVisible(wanted.has(f.item) && !w.run.found.includes(f.id)).setPosition(f.x, f.y - Math.abs(Math.sin(t * 3)) * 4);
    for (const q of this.chests) { const open = w.run.found.includes(q.id); q.img.setFrame(open ? Math.min(6, q.img.texture.frameTotal - 2) : 0).setAlpha(open ? 0.55 : 1); }
    const passed = ([s, i]: [number, number]) => w.run.step > s || (w.run.step === s && w.run.seen.includes(i));
    for (const r of this.rubble) if (passed(r.gone)) r.img.setVisible(false);
    for (const l of this.lamps) { const on = l.lit ? passed(l.lit) : w.run.sides[l.glow![0]] === -1 || w.run.found.includes(l.glow!.join(':')); if (on) l.img.clearTint(); else l.img.setTint(0x585468); }
    this.guides(t);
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
      this.opening = Math.min(1, this.opening + 1 / 28);
      const grow = this.opening * (1.15 - 0.15 * this.opening);
      this.rift.setRotation(-0.42 + Math.sin(t * 1.3) * 0.03).setPosition(at.x, at.y - 84 * size + Math.sin(t * 2) * 3).setDepth(at.y - FOOT).setScale(size * 0.95 * grow, size * (1.12 + Math.sin(t * 5) * 0.02));
      this.riftGlow.setPosition(at.x, at.y + 4).setScale(size * (2.3 + Math.sin(t * 4) * 0.2), size * 0.9).setAlpha(0.75);
      shadows.fillEllipse(at.x, at.y + 6, 120 * size, 30 * size, 20);
    }
  }
}
