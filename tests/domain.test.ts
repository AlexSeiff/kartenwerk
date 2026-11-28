import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addLabel,
  brushCells,
  createMap,
  eraseCells,
  floodFill,
  lineCells,
  moveObject,
  paintCells,
  placeObject,
  rectOutlineCells,
  resizeMap,
  rotateObject,
  terrainAt,
} from "../src/domain/edit.ts";
import { commit, initHistory, preview, push, redo, undo, HISTORY_LIMIT } from "../src/domain/history.ts";
import { fileSlug, parseProject, serializeProject } from "../src/domain/project.ts";
import { sampleMap } from "../src/domain/sample.ts";
import {
  exportCellSize,
  injectIntoSave,
  MAX_DATA_URL_LENGTH,
  targetProblem,
} from "../src/domain/wuerfelwerk.ts";

let n = 0;
const id = () => "t" + ++n;

test("createMap begrenzt die Größe und füllt das Gelände", () => {
  const m = createMap("X", 2, 999, "sand");
  assert.equal(m.width, 4);
  assert.equal(m.height, 60);
  assert.equal(m.terrain.length, 240);
  assert.ok(m.terrain.every((t) => t === "sand"));
});

test("paintCells ignoriert Felder außerhalb und behält bei keiner Änderung die Identität", () => {
  const m = createMap("X", 5, 5, "grass");
  assert.equal(paintCells(m, [[0, 0]], "grass"), m);
  assert.equal(paintCells(m, [[-1, 0], [5, 5]], "water"), m);
  const p = paintCells(m, [[1, 2]], "water");
  assert.equal(terrainAt(p, 1, 2), "water");
  assert.equal(terrainAt(m, 1, 2), "grass", "Original bleibt unverändert");
});

test("Pinsel und Linie decken alle Felder ab", () => {
  assert.equal(brushCells(3, 3, 3).length, 9);
  assert.deepEqual(brushCells(3, 3, 2)[0], [3, 3]);
  const line = lineCells(0, 0, 4, 2);
  assert.deepEqual(line[0], [0, 0]);
  assert.deepEqual(line.at(-1), [4, 2]);
  for (let i = 1; i < line.length; i++) {
    assert.ok(Math.abs(line[i][0] - line[i - 1][0]) <= 1 && Math.abs(line[i][1] - line[i - 1][1]) <= 1);
  }
});

test("floodFill füllt nur zusammenhängende Felder", () => {
  let m = createMap("X", 5, 5, "grass");
  m = paintCells(m, [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], "wall");
  const f = floodFill(m, 0, 0, "water");
  assert.equal(terrainAt(f, 1, 4), "water");
  assert.equal(terrainAt(f, 3, 0), "grass");
  assert.equal(terrainAt(f, 2, 2), "wall");
  assert.equal(floodFill(m, 2, 2, "wall"), m);
});

test("Raum-Umriss enthält nur den Rand", () => {
  const cells = rectOutlineCells(0, 0, 3, 2);
  assert.equal(cells.length, 10);
  assert.ok(!cells.some(([x, y]) => x === 1 && y === 1));
});

test("Objekte: eines je Feld, drehen, verschieben, radieren", () => {
  let m = createMap("X", 6, 6);
  m = placeObject(m, "chest", 1, 1, 0, id);
  m = placeObject(m, "door", 1, 1, 90, id);
  assert.equal(m.objects.length, 1);
  assert.equal(m.objects[0].kind, "door");
  const oid = m.objects[0].id;
  m = rotateObject(rotateObject(rotateObject(m, oid), oid), oid);
  assert.equal(m.objects[0].rotation, 0);
  m = placeObject(m, "barrel", 3, 3, 0, id);
  m = moveObject(m, oid, 3, 3);
  assert.equal(m.objects.length, 1, "Verschieben auf ein belegtes Feld ersetzt das dortige Objekt");
  assert.deepEqual([m.objects[0].x, m.objects[0].y], [3, 3]);
  assert.equal(placeObject(m, "tree", 9, 9, 0, id), m);
  m = addLabel(m, "  Halle  ", 3, 3, id);
  assert.equal(m.labels[0].text, "Halle");
  m = eraseCells(m, [[3, 3]]);
  assert.equal(m.objects.length + m.labels.length, 0);
});

test("resizeMap behält Inhalte oben links und entfernt Überhang", () => {
  let m = createMap("X", 6, 6, "grass");
  m = paintCells(m, [[0, 0]], "lava");
  m = placeObject(m, "rock", 5, 5, 0, id);
  const r = resizeMap(m, 8, 4, "void");
  assert.equal(r.terrain.length, 32);
  assert.equal(terrainAt(r, 0, 0), "lava");
  assert.equal(terrainAt(r, 7, 0), "void");
  assert.equal(r.objects.length, 0);
});

test("Verlauf: Striche ergeben einen Schritt, Rückgängig/Wiederholen", () => {
  const a = createMap("A", 4, 4);
  let h = initHistory(a);
  const base = h.present;
  h = preview(h, paintCells(h.present, [[0, 0]], "water"));
  h = preview(h, paintCells(h.present, [[1, 0]], "water"));
  h = commit(h, base);
  assert.equal(h.past.length, 1);
  h = undo(h);
  assert.equal(h.present, a);
  h = redo(h);
  assert.equal(terrainAt(h.present, 1, 0), "water");
  assert.equal(push(h, h.present), h, "Keine Änderung, kein Schritt");
  for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = push(h, { ...h.present });
  assert.equal(h.past.length, HISTORY_LIMIT);
});

test("Projektdatei: Hin- und Rückweg und Validierung", () => {
  const m = sampleMap();
  assert.deepEqual(parseProject(serializeProject(m)), m);
  assert.throws(() => parseProject("{"), /kein gültiges JSON/);
  assert.throws(() => parseProject(JSON.stringify({ ...m, version: 2 })), /Keine Kartenwerk/);
  assert.throws(() => parseProject(JSON.stringify({ ...m, terrain: m.terrain.slice(1) })), /ungültige/);
  assert.throws(() => parseProject(JSON.stringify({ ...m, terrain: m.terrain.map(() => "magma") })), /ungültige/);
  const dupe = { ...m, objects: [m.objects[0], { ...m.objects[0], id: "x" }] };
  assert.throws(() => parseProject(JSON.stringify(dupe)), /demselben Feld/);
  assert.throws(() => parseProject(JSON.stringify({ schemaVersion: 1, campaign: {} })), /Würfelwerk-Spielstand/);
});

test("Beispielkarte passt exakt auf die Würfelwerk-Kampfkarte", () => {
  const m = sampleMap();
  assert.equal(targetProblem(m, "battle"), null);
  assert.equal(exportCellSize(m, "battle"), 100);
  const big = createMap("Dungeon", 50, 20);
  assert.match(targetProblem(big, "battle") ?? "", /12 × 10/);
  assert.equal(targetProblem(big, "dungeon"), null);
  assert.equal(exportCellSize(big, "dungeon"), 40);
});

test("fileSlug erzeugt sichere Dateinamen", () => {
  assert.equal(fileSlug("Gruft der Ödnis!"), "gruft-der-oednis");
  assert.equal(fileSlug("***"), "karte");
});

const save = {
  schemaVersion: 1,
  campaign: { name: "Test", chapter: "1", session: 1, notes: "" },
  characters: [{ id: "c1" }],
  combat: { name: "K", round: 1, activeId: null, started: false, participants: [], events: [] },
  rolls: [],
  map: { image: null, grid: true },
};
const png = "data:image/png;base64,iVBORw0KGgo=";

test("Einbauen in Würfelwerk: Kampfkarte und Atlas, Rest bleibt unverändert", () => {
  const battle = JSON.parse(injectIntoSave(JSON.stringify(save), "battle", png));
  assert.equal(battle.map.image, png);
  assert.equal(battle.map.grid, true);
  assert.deepEqual(battle.characters, save.characters);
  assert.equal(battle.atlas, undefined);
  const withAtlas = { ...save, atlas: { activeMapId: "world", images: { city: png } } };
  const dungeon = JSON.parse(injectIntoSave(JSON.stringify(withAtlas), "dungeon", png));
  assert.equal(dungeon.atlas.activeMapId, "dungeon");
  assert.deepEqual(Object.keys(dungeon.atlas.images).sort(), ["city", "dungeon"]);
  const fresh = JSON.parse(injectIntoSave(JSON.stringify(save), "world", png));
  assert.equal(fresh.atlas.images.world, png);
});

test("Einbauen lehnt falsche Dateien und zu große Bilder ab", () => {
  assert.throws(() => injectIntoSave("nope", "battle", png), /kein gültiges JSON/);
  assert.throws(() => injectIntoSave(JSON.stringify({ schemaVersion: 2 }), "battle", png), /Kein Würfelwerk/);
  assert.throws(() => injectIntoSave(serializeProject(sampleMap()), "battle", png), /Kartenwerk-Projektdatei/);
  assert.throws(() => injectIntoSave(JSON.stringify(save), "battle", "data:image/gif;base64,AAAA"), /Format/);
  const huge = "data:image/png;base64," + "A".repeat(MAX_DATA_URL_LENGTH);
  assert.throws(() => injectIntoSave(JSON.stringify(save), "battle", huge), /zu groß/);
});
