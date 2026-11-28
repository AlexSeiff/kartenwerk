import { BATTLE_SIZE, type MapDoc } from "./types.ts";

/**
 * Anbindung an den Würfelwerk-Spieltisch (github.com/AlexSeiff/dnd-spieltisch).
 * Würfelwerk nimmt Karten auf zwei Wegen an:
 *  1. Bildimport direkt in der App (Kampfkarte: PNG/JPEG/WebP bis 2 MB, Atlas bis 8 MB).
 *  2. Spielstand-Import (JSON, schemaVersion 1): Kampfkarte in `map.image`, Atlaskarten in `atlas.images`.
 *     Beide Felder sind Data-URLs (png/jpeg/webp) mit höchstens 2,8 Mio. Zeichen.
 */
export type TargetId = "battle" | "world" | "city" | "dungeon";

export interface Target {
  id: TargetId;
  name: string;
  hint: string;
  /** Feste Rastergröße, sonst frei. */
  size?: { width: number; height: number };
}

export const TARGETS: Target[] = [
  {
    id: "battle",
    name: "Kampfkarte (12 × 10 Felder)",
    hint: "Würfelwerk → Karte „Die alte Brücke“ → Bild importieren. Die Felder liegen genau unter den Figuren.",
    size: BATTLE_SIZE,
  },
  { id: "dungeon", name: "Atlas: Dungeon", hint: "Würfelwerk → Atlas → Dungeon → eigenes Bild." },
  { id: "city", name: "Atlas: Stadtplan", hint: "Würfelwerk → Atlas → Stadtplan → eigenes Bild." },
  { id: "world", name: "Atlas: Weltkarte", hint: "Würfelwerk → Atlas → Weltkarte → eigenes Bild." },
];

export const targetInfo = (id: TargetId) => TARGETS.find((t) => t.id === id) ?? TARGETS[0];

/** Größte Datei, die Würfelwerk beim Bildimport der Kampfkarte annimmt. */
export const MAX_IMAGE_BYTES = 2_000_000;
/** Größte Data-URL, die der Würfelwerk-Spielstand erlaubt. */
export const MAX_DATA_URL_LENGTH = 2_800_000;
export const MAX_SAVE_SIZE = 16_000_000;
const DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** Warum passt die Karte nicht zum Ziel? `null` = passt. */
export function targetProblem(doc: MapDoc, target: TargetId): string | null {
  const size = targetInfo(target).size;
  if (size && (doc.width !== size.width || doc.height !== size.height))
    return `Die Kampfkarte in Würfelwerk hat genau ${size.width} × ${size.height} Felder. Deine Karte hat ${doc.width} × ${doc.height}. Passe die Größe an oder wähle ein Atlasziel.`;
  return null;
}

/** Pixel je Feld für den Export: Kampfkarte 100 px (1200 × 1000), Atlas bis 2000 px Kantenlänge. */
export function exportCellSize(doc: MapDoc, target: TargetId): number {
  if (target === "battle") return 100;
  return Math.max(16, Math.min(100, Math.floor(2000 / Math.max(doc.width, doc.height))));
}

type Obj = Record<string, unknown>;
const object = (x: unknown): x is Obj =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Baut ein Kartenbild in einen Würfelwerk-Spielstand ein und gibt den neuen Spielstand als JSON zurück.
 * Alles andere im Spielstand bleibt unverändert.
 */
export function injectIntoSave(raw: string, target: TargetId, dataUrl: string): string {
  if (raw.length > MAX_SAVE_SIZE) throw new Error("Der Spielstand ist zu groß (maximal 16 MB).");
  if (!DATA_URL.test(dataUrl)) throw new Error("Das Kartenbild hat kein gültiges Format.");
  if (dataUrl.length > MAX_DATA_URL_LENGTH)
    throw new Error("Das Kartenbild ist für den Spielstand zu groß. Verkleinere die Karte.");
  let state: unknown;
  try {
    state = JSON.parse(raw);
  } catch {
    throw new Error("Die Datei enthält kein gültiges JSON.");
  }
  if (object(state) && state.format === "kartenwerk")
    throw new Error("Das ist eine Kartenwerk-Projektdatei. Wähle einen Würfelwerk-Spielstand (Export aus der App).");
  if (!object(state) || state.schemaVersion !== 1 || !object(state.campaign) || !object(state.map))
    throw new Error("Kein Würfelwerk-Spielstand (erwartet: schemaVersion 1 mit Kampagne und Karte).");
  let next: Obj;
  if (target === "battle") {
    next = { ...state, map: { ...state.map, image: dataUrl } };
  } else {
    const atlas = object(state.atlas) ? state.atlas : { activeMapId: target, images: {} };
    const images = object(atlas.images) ? atlas.images : {};
    next = { ...state, atlas: { ...atlas, activeMapId: target, images: { ...images, [target]: dataUrl } } };
  }
  const out = JSON.stringify(next);
  if (out.length > MAX_SAVE_SIZE)
    throw new Error("Mit dieser Karte würde der Spielstand größer als 16 MB.");
  return out;
}
