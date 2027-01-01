import { SLOTS, type ItemRoll } from '../core/gear';
import { addItems, equipAll, ownedBy, wornBy, type SaveData } from '../core/save';
import type { Element } from '../data/characters';

/** Con lo que llega cualquiera: un conjunto normal completo. */
const KIT: ItemRoll[] = SLOTS.map((slot) => ({ slot, family: 'guardian', rarity: 0 }));

/**
 * Nadie del grupo va con las manos vacías: quien aún no lo ha recibido se lleva su equipo normal, una sola vez.
 * Quien ya lleva algo puesto se queda como está: así no se mezclan conjuntos.
 */
export function outfit(save: SaveData, party: readonly Element[]): SaveData {
  const due = party.filter((e) => !save.story.kits.includes(e));
  if (!due.length) return save;
  let d: SaveData = { ...save, ...save.story.gear };
  for (const e of due) {
    if (wornBy(d, e).length) continue;
    d = addItems(d, KIT, e);
    d = equipAll(d, e, KIT.map((k) => ownedBy(d, e).find((i) => i.slot === k.slot && i.family === k.family && i.rarity === k.rarity)!.id));
  }
  // Los cofres de la Hidra se perdían al cambiar de personaje: quien ya la venció y no los tiene, los recibe.
  const hydra: ItemRoll[] = (['arma', 'torso', 'cabeza'] as const).map((slot) => ({ slot, family: 'arcano', rarity: 2 }));
  if (due.includes('flora') && save.story.runs.capitulo_2?.done && !hydra.every((h) => d.items.some((i) => i.slot === h.slot && i.family === h.family && i.rarity === h.rarity))) d = addItems(d, hydra, 'flora');
  const { items, equipped, nextId, bag } = d;
  return { ...save, story: { ...save.story, kits: [...save.story.kits, ...due], gear: { items, equipped, nextId, bag } } };
}
