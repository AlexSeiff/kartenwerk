export type TerrainId =
  | "void"
  | "grass"
  | "dirt"
  | "sand"
  | "snow"
  | "stone"
  | "dungeon"
  | "wood"
  | "water"
  | "deep"
  | "lava"
  | "wall";

export type ObjectKind =
  | "door"
  | "chest"
  | "tree"
  | "bush"
  | "rock"
  | "stairs"
  | "pillar"
  | "table"
  | "bed"
  | "barrel"
  | "torch"
  | "campfire"
  | "statue"
  | "trap"
  | "bones";

export type Rotation = 0 | 90 | 180 | 270;

export interface MapObject {
  id: string;
  kind: ObjectKind;
  x: number;
  y: number;
  rotation: Rotation;
}

export interface MapLabel {
  id: string;
  text: string;
  x: number;
  y: number;
}

/** Ein Kartenprojekt. Gelände liegt zeilenweise in `terrain` (Index = y * width + x). */
export interface MapDoc {
  format: "kartenwerk";
  version: 1;
  name: string;
  width: number;
  height: number;
  terrain: TerrainId[];
  objects: MapObject[];
  labels: MapLabel[];
}

export const LIMITS = {
  minSize: 4,
  maxSize: 60,
  maxObjects: 3600,
  maxLabels: 300,
  maxLabelLength: 60,
  maxNameLength: 80,
} as const;

/** Würfelwerk: Die Kampfkarte hat fest 12 × 10 Felder (Figuren x 0–11, y 0–9). */
export const BATTLE_SIZE = { width: 12, height: 10 } as const;
