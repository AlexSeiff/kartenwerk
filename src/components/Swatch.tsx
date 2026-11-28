import { useEffect, useRef } from "react";
import type { ObjectKind, TerrainId } from "../domain/types.ts";
import { drawObject, drawTerrainCell } from "../render/renderMap.ts";

/** Kleine Vorschau einer Geländeart oder eines Objekts, mit demselben Renderer wie die Karte. */
export function Swatch({ terrain, object, size = 34 }: { terrain?: TerrainId; object?: ObjectKind; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    if (terrain) drawTerrainCell(ctx, terrain, 3, 5, size, 0, 0);
    if (object) {
      if (!terrain) drawTerrainCell(ctx, "dungeon", 1, 1, size, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.clip();
      drawObject(ctx, object, size / 2, size / 2, object === "tree" ? size * 0.75 : size * 0.95, 0, 3);
      ctx.restore();
    }
  }, [terrain, object, size]);
  return <canvas ref={ref} className="swatch" style={{ width: size, height: size }} aria-hidden="true" />;
}
