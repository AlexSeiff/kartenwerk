import type { ObjectKind, TerrainId } from "./types.ts";

export interface TerrainInfo {
  id: TerrainId;
  name: string;
  color: string;
  /** Flüssigkeiten erhalten eine Uferlinie zu anderen Feldern. */
  liquid?: boolean;
}

export const TERRAINS: TerrainInfo[] = [
  { id: "grass", name: "Gras", color: "#4d6a37" },
  { id: "dirt", name: "Erde", color: "#6b5236" },
  { id: "sand", name: "Sand", color: "#c4a66f" },
  { id: "snow", name: "Schnee", color: "#d9e2e6" },
  { id: "stone", name: "Pflaster", color: "#7b7a70" },
  { id: "dungeon", name: "Kerkerboden", color: "#4a453e" },
  { id: "wood", name: "Holzdielen", color: "#7c5733" },
  { id: "water", name: "Wasser", color: "#2f6079", liquid: true },
  { id: "deep", name: "Tiefes Wasser", color: "#1c3b58", liquid: true },
  { id: "lava", name: "Lava", color: "#a3361b", liquid: true },
  { id: "wall", name: "Wand", color: "#3a342e" },
  { id: "void", name: "Leere", color: "#0c0e0f" },
];

export const TERRAIN_IDS = TERRAINS.map((t) => t.id);
export const terrainInfo = (id: TerrainId) =>
  TERRAINS.find((t) => t.id === id) ?? TERRAINS[0];

export interface ObjectInfo {
  kind: ObjectKind;
  name: string;
  /** Hindernis? Nur als Hinweis für die Spielleitung. */
  blocks: boolean;
}

export const OBJECTS: ObjectInfo[] = [
  { kind: "door", name: "Tür", blocks: false },
  { kind: "stairs", name: "Treppe", blocks: false },
  { kind: "chest", name: "Truhe", blocks: true },
  { kind: "table", name: "Tisch", blocks: true },
  { kind: "bed", name: "Bett", blocks: true },
  { kind: "barrel", name: "Fass", blocks: true },
  { kind: "pillar", name: "Säule", blocks: true },
  { kind: "statue", name: "Statue", blocks: true },
  { kind: "torch", name: "Fackel", blocks: false },
  { kind: "campfire", name: "Lagerfeuer", blocks: false },
  { kind: "trap", name: "Falle", blocks: false },
  { kind: "bones", name: "Knochen", blocks: false },
  { kind: "tree", name: "Baum", blocks: true },
  { kind: "bush", name: "Busch", blocks: false },
  { kind: "rock", name: "Fels", blocks: true },
];

export const OBJECT_KINDS = OBJECTS.map((o) => o.kind);
export const objectInfo = (kind: ObjectKind) =>
  OBJECTS.find((o) => o.kind === kind) ?? OBJECTS[0];
