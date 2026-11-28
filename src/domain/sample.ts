import { addLabel, createMap, paintCells, placeObject, rectCells, rectOutlineCells } from "./edit.ts";
import type { MapDoc } from "./types.ts";

/** Eigene Beispielkarte im Würfelwerk-Kampfformat (12 × 10): Fluss, Brücke, Wachhaus. */
export function sampleMap(): MapDoc {
  let n = 0;
  const id = () => "beispiel-" + ++n;
  let doc = createMap("Furt am Wachhaus", 12, 10, "grass");
  doc = paintCells(doc, [[0, 0], [1, 0], [0, 1], [11, 9], [10, 9]], "dirt");
  // Fluss von oben nach unten, leicht geschwungen
  const river: [number, number][] = [];
  const course = [4, 4, 5, 5, 5, 6, 6, 5, 5, 4];
  course.forEach((x, y) => river.push([x, y], [x + 1, y]));
  doc = paintCells(doc, river, "water");
  doc = paintCells(doc, [[5, 2], [5, 3], [6, 5], [6, 6]], "deep");
  doc = paintCells(doc, [[3, 0], [3, 1], [4, 2], [7, 4], [7, 7], [3, 8], [3, 9], [6, 9]], "sand");
  // Holzbrücke und Weg
  doc = paintCells(doc, rectCells(4, 4, 7, 4), "wood");
  doc = paintCells(doc, [[0, 4], [1, 4], [2, 4], [3, 4], [8, 4], [9, 4], [9, 3]], "dirt");
  // Wachhaus
  doc = paintCells(doc, rectOutlineCells(8, 0, 11, 2), "wall");
  doc = paintCells(doc, rectCells(9, 1, 10, 1), "stone");
  doc = paintCells(doc, [[9, 2]], "stone");
  doc = placeObject(doc, "door", 9, 2, 0, id);
  doc = placeObject(doc, "barrel", 10, 1, 0, id);
  doc = placeObject(doc, "torch", 8, 3, 0, id);
  // Natur
  for (const [x, y] of [[0, 7], [1, 9], [1, 2], [10, 6], [11, 5], [9, 8]] as const)
    doc = placeObject(doc, "tree", x, y, 0, id);
  for (const [x, y] of [[2, 6], [8, 7], [11, 4]] as const) doc = placeObject(doc, "bush", x, y, 0, id);
  doc = placeObject(doc, "rock", 2, 1, 0, id);
  doc = placeObject(doc, "rock", 7, 8, 0, id);
  doc = placeObject(doc, "campfire", 1, 6, 0, id);
  doc = placeObject(doc, "chest", 10, 7, 0, id);
  doc = addLabel(doc, "Furt", 2, 8, id);
  return doc;
}
