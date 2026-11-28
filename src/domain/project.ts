import { OBJECT_KINDS, TERRAIN_IDS } from "./catalog.ts";
import { LIMITS, type MapDoc } from "./types.ts";

export const MAX_PROJECT_SIZE = 5_000_000;
type Obj = Record<string, unknown>;
const object = (x: unknown): x is Obj =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const int = (x: unknown, min: number, max: number) =>
  typeof x === "number" && Number.isInteger(x) && x >= min && x <= max;
const id = (x: unknown) => typeof x === "string" && x.length > 0 && x.length <= 100;

export function serializeProject(doc: MapDoc): string {
  return JSON.stringify(doc);
}

/** Liest eine Kartenwerk-Projektdatei und prüft sie vollständig. Ungültige Dateien werfen einen verständlichen Fehler. */
export function parseProject(raw: string): MapDoc {
  if (raw.length > MAX_PROJECT_SIZE) throw new Error("Die Projektdatei ist zu groß (maximal 5 MB).");
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    throw new Error("Die Datei enthält kein gültiges JSON.");
  }
  if (object(x) && x.schemaVersion === 1 && object(x.campaign))
    throw new Error(
      "Das ist ein Würfelwerk-Spielstand, keine Karte. Nutze dafür „In Spielstand einbauen“.",
    );
  if (!object(x) || x.format !== "kartenwerk" || x.version !== 1)
    throw new Error("Keine Kartenwerk-Projektdatei (erwartet: Format kartenwerk, Version 1).");
  const { width, height } = x;
  if (
    !int(width, LIMITS.minSize, LIMITS.maxSize) ||
    !int(height, LIMITS.minSize, LIMITS.maxSize)
  )
    throw new Error(`Die Kartengröße muss zwischen ${LIMITS.minSize} und ${LIMITS.maxSize} Feldern liegen.`);
  const w = width as number,
    h = height as number;
  const inside = (o: Obj) => int(o.x, 0, w - 1) && int(o.y, 0, h - 1);
  const valid =
    typeof x.name === "string" &&
    x.name.length <= LIMITS.maxNameLength &&
    Array.isArray(x.terrain) &&
    x.terrain.length === w * h &&
    x.terrain.every((t) => TERRAIN_IDS.includes(t)) &&
    Array.isArray(x.objects) &&
    x.objects.length <= LIMITS.maxObjects &&
    x.objects.every(
      (o) =>
        object(o) &&
        id(o.id) &&
        OBJECT_KINDS.includes(o.kind as never) &&
        inside(o) &&
        [0, 90, 180, 270].includes(o.rotation as number),
    ) &&
    Array.isArray(x.labels) &&
    x.labels.length <= LIMITS.maxLabels &&
    x.labels.every(
      (l) =>
        object(l) &&
        id(l.id) &&
        typeof l.text === "string" &&
        l.text.trim().length > 0 &&
        l.text.length <= LIMITS.maxLabelLength &&
        inside(l),
    );
  if (!valid) throw new Error("Die Projektdatei enthält fehlende oder ungültige Werte.");
  const doc = x as unknown as MapDoc;
  const ids = [...doc.objects, ...doc.labels].map((e) => e.id);
  if (new Set(ids).size !== ids.length) throw new Error("Die Projektdatei enthält doppelte IDs.");
  const cells = doc.objects.map((o) => o.x + "," + o.y);
  if (new Set(cells).size !== cells.length)
    throw new Error("Die Projektdatei enthält mehrere Objekte auf demselben Feld.");
  return {
    format: "kartenwerk",
    version: 1,
    name: doc.name,
    width: doc.width,
    height: doc.height,
    terrain: doc.terrain.slice(),
    objects: doc.objects.map(({ id, kind, x, y, rotation }) => ({ id, kind, x, y, rotation })),
    labels: doc.labels.map(({ id, text, x, y }) => ({ id, text, x, y })),
  };
}

export const fileSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "karte";
