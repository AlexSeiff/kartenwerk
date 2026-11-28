import { useEffect, useRef } from "react";
import type { Cell } from "../domain/edit.ts";
import type { MapDoc } from "../domain/types.ts";
import { renderMap } from "../render/renderMap.ts";

export interface Overlay {
  footprint?: Cell[];
  rect?: { x0: number; y0: number; x1: number; y1: number };
  selected?: Cell | null;
}

export type PointerPhase = "down" | "move" | "up" | "leave";

function setupCanvas(canvas: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function MapCanvas({
  doc,
  cell,
  grid,
  overlay,
  onPointer,
  onWheelZoom,
}: {
  doc: MapDoc;
  cell: number;
  grid: boolean;
  overlay: Overlay;
  onPointer: (phase: PointerPhase, cell: Cell | null, e: React.PointerEvent) => void;
  onWheelZoom: (direction: 1 | -1) => void;
}) {
  const base = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const w = doc.width * cell,
    h = doc.height * cell;

  useEffect(() => {
    if (!base.current) return;
    const ctx = setupCanvas(base.current, w, h);
    renderMap(ctx, doc, { cell, grid });
  }, [doc, cell, grid, w, h]);

  useEffect(() => {
    if (!top.current) return;
    const ctx = setupCanvas(top.current, w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 2;
    if (overlay.footprint?.length) {
      ctx.fillStyle = "rgba(170, 214, 186, .22)";
      ctx.strokeStyle = "rgba(220, 240, 225, .9)";
      for (const [x, y] of overlay.footprint) {
        if (x < 0 || y < 0 || x >= doc.width || y >= doc.height) continue;
        ctx.fillRect(x * cell, y * cell, cell, cell);
        ctx.strokeRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
      }
    }
    if (overlay.rect) {
      const { x0, y0, x1, y1 } = overlay.rect;
      const x = Math.min(x0, x1) * cell,
        y = Math.min(y0, y1) * cell,
        rw = (Math.abs(x1 - x0) + 1) * cell,
        rh = (Math.abs(y1 - y0) + 1) * cell;
      ctx.fillStyle = "rgba(170, 214, 186, .18)";
      ctx.fillRect(x, y, rw, rh);
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "#e9f5ec";
      ctx.strokeRect(x + 1, y + 1, rw - 2, rh - 2);
      ctx.setLineDash([]);
      ctx.font = "600 12px system-ui, sans-serif";
      const label = `${Math.abs(x1 - x0) + 1} × ${Math.abs(y1 - y0) + 1}`;
      ctx.fillStyle = "rgba(10,16,14,.8)";
      ctx.fillRect(x + 4, y + 4, ctx.measureText(label).width + 10, 18);
      ctx.fillStyle = "#e9f5ec";
      ctx.fillText(label, x + 9, y + 17);
    }
    if (overlay.selected) {
      const [x, y] = overlay.selected;
      ctx.strokeStyle = "#f2c66d";
      ctx.lineWidth = 3;
      ctx.strokeRect(x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3);
    }
  }, [overlay, cell, w, h, doc.width, doc.height]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      onWheelZoom(e.deltaY < 0 ? 1 : -1);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [onWheelZoom]);

  const cellOf = (e: React.PointerEvent): Cell | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * doc.width),
      y = Math.floor(((e.clientY - rect.top) / rect.height) * doc.height);
    return x >= 0 && y >= 0 && x < doc.width && y < doc.height ? [x, y] : null;
  };

  return (
    <div
      ref={wrap}
      className="map-surface"
      style={{ width: w, height: h }}
      onPointerDown={(e) => {
        if (e.button === 1) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        onPointer("down", cellOf(e), e);
      }}
      onPointerMove={(e) => onPointer("move", cellOf(e), e)}
      onPointerUp={(e) => onPointer("up", cellOf(e), e)}
      onPointerCancel={(e) => onPointer("up", null, e)}
      onPointerLeave={(e) => onPointer("leave", null, e)}
      onContextMenu={(e) => e.preventDefault()}
      role="img"
      aria-label={`Karte ${doc.name}, ${doc.width} × ${doc.height} Felder`}
    >
      <canvas ref={base} />
      <canvas ref={top} className="map-overlay" />
    </div>
  );
}
