import {
  LIMITS,
  type MapDoc,
  type MapObject,
  type ObjectKind,
  type Rotation,
  type TerrainId,
} from "./types.ts";

export type Cell = readonly [number, number];
export type IdFactory = () => string;
const defaultId: IdFactory = () => crypto.randomUUID();

export const clampSize = (n: number) =>
  Math.min(LIMITS.maxSize, Math.max(LIMITS.minSize, Math.round(n) || 0));

export function createMap(
  name: string,
  width: number,
  height: number,
  fill: TerrainId = "grass",
): MapDoc {
  const w = clampSize(width),
    h = clampSize(height);
  return {
    format: "kartenwerk",
    version: 1,
    name: name.slice(0, LIMITS.maxNameLength),
    width: w,
    height: h,
    terrain: Array<TerrainId>(w * h).fill(fill),
    objects: [],
    labels: [],
  };
}

export const inBounds = (doc: MapDoc, x: number, y: number) =>
  Number.isInteger(x) &&
  Number.isInteger(y) &&
  x >= 0 &&
  y >= 0 &&
  x < doc.width &&
  y < doc.height;

export const terrainAt = (doc: MapDoc, x: number, y: number) =>
  inBounds(doc, x, y) ? doc.terrain[y * doc.width + x] : undefined;

/** Quadratischer Pinsel mit Kantenlänge `size`, zentriert auf (x, y). */
export function brushCells(x: number, y: number, size: number): Cell[] {
  const s = Math.max(1, Math.min(5, Math.round(size)));
  const start = -Math.floor((s - 1) / 2);
  const cells: Cell[] = [];
  for (let dy = 0; dy < s; dy++)
    for (let dx = 0; dx < s; dx++) cells.push([x + start + dx, y + start + dy]);
  return cells;
}

/** Alle Felder auf der Linie zwischen zwei Feldern (Bresenham), damit schnelle Mausbewegungen keine Lücken lassen. */
export function lineCells(x0: number, y0: number, x1: number, y1: number): Cell[] {
  const cells: Cell[] = [];
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0),
    sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  let err = dx + dy,
    x = x0,
    y = y0;
  for (;;) {
    cells.push([x, y]);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return cells;
}

export function rectCells(x0: number, y0: number, x1: number, y1: number): Cell[] {
  const cells: Cell[] = [];
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) cells.push([x, y]);
  return cells;
}

/** Nur der Rand eines Rechtecks – praktisch für Räume mit Wänden. */
export function rectOutlineCells(x0: number, y0: number, x1: number, y1: number): Cell[] {
  const minX = Math.min(x0, x1),
    maxX = Math.max(x0, x1),
    minY = Math.min(y0, y1),
    maxY = Math.max(y0, y1);
  return rectCells(minX, minY, maxX, maxY).filter(
    ([x, y]) => x === minX || x === maxX || y === minY || y === maxY,
  );
}

/** Setzt Gelände. Gibt bei fehlender Änderung dasselbe Objekt zurück (wichtig für den Verlauf). */
export function paintCells(doc: MapDoc, cells: Iterable<Cell>, terrain: TerrainId): MapDoc {
  let next: TerrainId[] | null = null;
  for (const [x, y] of cells) {
    if (!inBounds(doc, x, y)) continue;
    const i = y * doc.width + x;
    if ((next ?? doc.terrain)[i] === terrain) continue;
    next ??= doc.terrain.slice();
    next[i] = terrain;
  }
  return next ? { ...doc, terrain: next } : doc;
}

/** Füllt zusammenhängende Felder gleichen Geländes (4er-Nachbarschaft). */
export function floodFill(doc: MapDoc, x: number, y: number, terrain: TerrainId): MapDoc {
  const from = terrainAt(doc, x, y);
  if (from === undefined || from === terrain) return doc;
  const next = doc.terrain.slice();
  const stack: number[] = [y * doc.width + x];
  while (stack.length) {
    const i = stack.pop()!;
    if (next[i] !== from) continue;
    next[i] = terrain;
    const cx = i % doc.width,
      cy = (i - cx) / doc.width;
    if (cx > 0) stack.push(i - 1);
    if (cx < doc.width - 1) stack.push(i + 1);
    if (cy > 0) stack.push(i - doc.width);
    if (cy < doc.height - 1) stack.push(i + doc.width);
  }
  return { ...doc, terrain: next };
}

export const objectAt = (doc: MapDoc, x: number, y: number) =>
  doc.objects.find((o) => o.x === x && o.y === y);
export const labelAt = (doc: MapDoc, x: number, y: number) =>
  doc.labels.find((l) => l.x === x && l.y === y);

/** Ein Objekt je Feld: ein neues Objekt ersetzt das vorhandene. */
export function placeObject(
  doc: MapDoc,
  kind: ObjectKind,
  x: number,
  y: number,
  rotation: Rotation = 0,
  makeId: IdFactory = defaultId,
): MapDoc {
  if (!inBounds(doc, x, y)) return doc;
  const existing = objectAt(doc, x, y);
  if (existing && existing.kind === kind && existing.rotation === rotation) return doc;
  const others = doc.objects.filter((o) => o !== existing);
  if (others.length >= LIMITS.maxObjects) return doc;
  const object: MapObject = { id: existing?.id ?? makeId(), kind, x, y, rotation };
  return { ...doc, objects: [...others, object] };
}

export function moveObject(doc: MapDoc, id: string, x: number, y: number): MapDoc {
  const object = doc.objects.find((o) => o.id === id);
  if (!object || !inBounds(doc, x, y) || (object.x === x && object.y === y)) return doc;
  return {
    ...doc,
    objects: doc.objects
      .filter((o) => o.id === id || o.x !== x || o.y !== y)
      .map((o) => (o.id === id ? { ...o, x, y } : o)),
  };
}

export function rotateObject(doc: MapDoc, id: string): MapDoc {
  if (!doc.objects.some((o) => o.id === id)) return doc;
  return {
    ...doc,
    objects: doc.objects.map((o) =>
      o.id === id ? { ...o, rotation: ((o.rotation + 90) % 360) as Rotation } : o,
    ),
  };
}

export function removeById(doc: MapDoc, id: string): MapDoc {
  const objects = doc.objects.filter((o) => o.id !== id),
    labels = doc.labels.filter((l) => l.id !== id);
  return objects.length === doc.objects.length && labels.length === doc.labels.length
    ? doc
    : { ...doc, objects, labels };
}

/** Radierer: entfernt Objekte und Beschriftungen in den Feldern, Gelände bleibt. */
export function eraseCells(doc: MapDoc, cells: Iterable<Cell>): MapDoc {
  const hit = new Set<string>();
  for (const [x, y] of cells) hit.add(x + "," + y);
  const objects = doc.objects.filter((o) => !hit.has(o.x + "," + o.y)),
    labels = doc.labels.filter((l) => !hit.has(l.x + "," + l.y));
  return objects.length === doc.objects.length && labels.length === doc.labels.length
    ? doc
    : { ...doc, objects, labels };
}

export function addLabel(
  doc: MapDoc,
  text: string,
  x: number,
  y: number,
  makeId: IdFactory = defaultId,
): MapDoc {
  const clean = text.trim().slice(0, LIMITS.maxLabelLength);
  if (!clean || !inBounds(doc, x, y)) return doc;
  const existing = labelAt(doc, x, y);
  if (!existing && doc.labels.length >= LIMITS.maxLabels) return doc;
  const others = doc.labels.filter((l) => l !== existing);
  return { ...doc, labels: [...others, { id: existing?.id ?? makeId(), text: clean, x, y }] };
}

export function moveLabel(doc: MapDoc, id: string, x: number, y: number): MapDoc {
  const label = doc.labels.find((l) => l.id === id);
  if (!label || !inBounds(doc, x, y) || (label.x === x && label.y === y)) return doc;
  return {
    ...doc,
    labels: doc.labels
      .filter((l) => l.id === id || l.x !== x || l.y !== y)
      .map((l) => (l.id === id ? { ...l, x, y } : l)),
  };
}

/** Ändert die Kartengröße; der Inhalt bleibt oben links verankert. */
export function resizeMap(doc: MapDoc, width: number, height: number, fill: TerrainId): MapDoc {
  const w = clampSize(width),
    h = clampSize(height);
  if (w === doc.width && h === doc.height) return doc;
  const terrain: TerrainId[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      terrain.push(x < doc.width && y < doc.height ? doc.terrain[y * doc.width + x] : fill);
  return {
    ...doc,
    width: w,
    height: h,
    terrain,
    objects: doc.objects.filter((o) => o.x < w && o.y < h),
    labels: doc.labels.filter((l) => l.x < w && l.y < h),
  };
}
