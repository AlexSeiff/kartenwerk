import { terrainInfo } from "../domain/catalog.ts";
import type { MapDoc, ObjectKind, Rotation, TerrainId } from "../domain/types.ts";

type Ctx = CanvasRenderingContext2D;

/** Deterministischer Zufall je Feld, damit dieselbe Karte immer gleich aussieht. */
export function hash(x: number, y: number, k = 0): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) =>
    Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  const r = mix(n >> 16),
    g = mix((n >> 8) & 255),
    b = mix(n & 255);
  return `rgb(${r},${g},${b})`;
}

export function drawTerrainCell(ctx: Ctx, t: TerrainId, x: number, y: number, s: number, px: number, py: number) {
  const base = terrainInfo(t).color;
  const r = (k: number) => hash(x, y, k);
  ctx.fillStyle = shade(base, (r(1) - 0.5) * 0.09);
  ctx.fillRect(px, py, s + 0.5, s + 0.5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, s, s);
  ctx.clip();
  switch (t) {
    case "grass": {
      ctx.lineWidth = Math.max(1, s * 0.025);
      ctx.lineCap = "round";
      for (let i = 0; i < 14; i++) {
        const gx = px + r(10 + i) * s,
          gy = py + r(40 + i) * s;
        ctx.strokeStyle = shade(base, r(70 + i) > 0.5 ? 0.18 : -0.22);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + (r(90 + i) - 0.5) * s * 0.08, gy - s * 0.09);
        ctx.stroke();
      }
      if (r(5) > 0.8) {
        ctx.fillStyle = r(6) > 0.5 ? "#d9cf7a" : "#c98fb0";
        ctx.beginPath();
        ctx.arc(px + r(7) * s, py + r(8) * s, s * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "dirt":
    case "sand":
    case "snow": {
      const count = t === "dirt" ? 9 : 16;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = shade(base, (r(20 + i) - 0.55) * (t === "snow" ? 0.12 : 0.35));
        const rad = s * (t === "dirt" ? 0.02 + r(60 + i) * 0.035 : 0.012 + r(60 + i) * 0.015);
        ctx.beginPath();
        ctx.ellipse(px + r(10 + i) * s, py + r(40 + i) * s, rad * 1.3, rad, r(80 + i) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (t === "sand" && r(3) > 0.5) {
        ctx.strokeStyle = shade(base, 0.15);
        ctx.lineWidth = Math.max(1, s * 0.02);
        ctx.beginPath();
        const wy = py + s * (0.3 + r(4) * 0.4);
        ctx.moveTo(px, wy);
        ctx.quadraticCurveTo(px + s / 2, wy - s * 0.1, px + s, wy);
        ctx.stroke();
      }
      break;
    }
    case "stone": {
      ctx.strokeStyle = shade(base, -0.38);
      ctx.lineWidth = Math.max(1, s * 0.03);
      const half = s / 2;
      for (let row = 0; row < 2; row++) {
        const off = (y * 2 + row) % 2 ? half / 2 : 0;
        for (let col = -1; col < 2; col++) {
          const sx = px + col * half + off,
            sy = py + row * half;
          ctx.fillStyle = shade(base, (hash(x * 3 + col, y * 3 + row, 9) - 0.5) * 0.2);
          ctx.fillRect(sx + 1, sy + 1, half - 2, half - 2);
          ctx.strokeRect(sx + 1, sy + 1, half - 2, half - 2);
        }
      }
      break;
    }
    case "dungeon": {
      ctx.strokeStyle = shade(base, -0.45);
      ctx.lineWidth = Math.max(1, s * 0.035);
      ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
      ctx.fillStyle = shade(base, 0.06);
      ctx.fillRect(px + s * 0.06, py + s * 0.06, s * 0.88, s * 0.06);
      if (r(2) > 0.6) {
        ctx.strokeStyle = shade(base, -0.3);
        ctx.lineWidth = Math.max(1, s * 0.018);
        ctx.beginPath();
        const cx = px + r(3) * s,
          cy = py + r(4) * s;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (r(5) - 0.5) * s * 0.4, cy + (r(6) - 0.5) * s * 0.4);
        ctx.lineTo(cx + (r(7) - 0.5) * s * 0.5, cy + (r(8) - 0.5) * s * 0.5);
        ctx.stroke();
      }
      break;
    }
    case "wood": {
      const planks = 3,
        ph = s / planks;
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = shade(base, (hash(x, y * planks + i, 3) - 0.5) * 0.18);
        ctx.fillRect(px, py + i * ph, s, ph);
        ctx.strokeStyle = shade(base, -0.45);
        ctx.lineWidth = Math.max(1, s * 0.025);
        ctx.beginPath();
        ctx.moveTo(px, py + i * ph);
        ctx.lineTo(px + s, py + i * ph);
        const joint = px + hash(x, y * planks + i, 4) * s;
        ctx.moveTo(joint, py + i * ph);
        ctx.lineTo(joint, py + (i + 1) * ph);
        ctx.stroke();
        ctx.strokeStyle = shade(base, -0.15);
        ctx.lineWidth = Math.max(0.5, s * 0.01);
        ctx.beginPath();
        ctx.moveTo(px, py + i * ph + ph * 0.55);
        ctx.lineTo(px + s, py + i * ph + ph * (0.4 + hash(x, i, 5) * 0.3));
        ctx.stroke();
      }
      break;
    }
    case "water":
    case "deep": {
      ctx.strokeStyle = shade(base, t === "water" ? 0.22 : 0.14);
      ctx.lineWidth = Math.max(1, s * 0.025);
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const wx = px + r(10 + i) * s * 0.7,
          wy = py + (0.2 + i * 0.3) * s + (r(20 + i) - 0.5) * s * 0.1,
          w = s * 0.25;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + w / 2, wy - s * 0.06, wx + w, wy);
        ctx.stroke();
      }
      break;
    }
    case "lava": {
      for (let i = 0; i < 4; i++) {
        const lx = px + r(10 + i) * s,
          ly = py + r(20 + i) * s,
          rad = s * (0.1 + r(30 + i) * 0.16);
        const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, rad);
        g.addColorStop(0, "#ffd66b");
        g.addColorStop(0.45, "#f08a24");
        g.addColorStop(1, "rgba(163,54,27,0)");
        ctx.fillStyle = g;
        ctx.fillRect(lx - rad, ly - rad, rad * 2, rad * 2);
      }
      ctx.strokeStyle = "#4a1a0d";
      ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(px + r(40) * s, py);
      ctx.lineTo(px + r(41) * s, py + s * 0.5);
      ctx.lineTo(px + r(42) * s, py + s);
      ctx.stroke();
      break;
    }
    case "wall": {
      const rows = 3,
        bh = s / rows;
      ctx.fillStyle = "#26211d";
      ctx.fillRect(px, py, s, s);
      for (let row = 0; row < rows; row++) {
        const off = (y * rows + row) % 2 ? s / 4 : 0;
        for (let col = -1; col < 2; col++) {
          const bx = px + col * (s / 2) + off,
            by = py + row * bh;
          ctx.fillStyle = shade("#4e463d", (hash(x * 4 + col, y * rows + row, 11) - 0.5) * 0.3);
          ctx.fillRect(bx + s * 0.03, by + s * 0.03, s / 2 - s * 0.06, bh - s * 0.06);
          ctx.fillStyle = "rgba(255,255,255,.07)";
          ctx.fillRect(bx + s * 0.03, by + s * 0.03, s / 2 - s * 0.06, s * 0.03);
        }
      }
      break;
    }
    case "void": {
      if (r(2) > 0.85) {
        ctx.fillStyle = "rgba(255,255,255,.05)";
        ctx.fillRect(px + r(3) * s, py + r(4) * s, 1.5, 1.5);
      }
      break;
    }
  }
  ctx.restore();
}

/** Schatten unter Wänden, Kanten an Flüssigkeiten und Wandkonturen. */
function drawTransitions(ctx: Ctx, doc: MapDoc, s: number) {
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= doc.width || y >= doc.height ? undefined : doc.terrain[y * doc.width + x];
  for (let y = 0; y < doc.height; y++) {
    for (let x = 0; x < doc.width; x++) {
      const t = at(x, y)!;
      const px = x * s,
        py = y * s;
      if (t !== "wall" && t !== "void") {
        if (at(x, y - 1) === "wall") {
          const g = ctx.createLinearGradient(0, py, 0, py + s * 0.3);
          g.addColorStop(0, "rgba(0,0,0,.5)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.fillRect(px, py, s, s * 0.3);
        }
        if (at(x - 1, y) === "wall") {
          const g = ctx.createLinearGradient(px, 0, px + s * 0.22, 0);
          g.addColorStop(0, "rgba(0,0,0,.4)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.fillRect(px, py, s * 0.22, s);
        }
      }
      if (t === "wall") {
        ctx.strokeStyle = "#141110";
        ctx.lineWidth = Math.max(1.5, s * 0.06);
        ctx.beginPath();
        const edge = (nx: number, ny: number, x0: number, y0: number, x1: number, y1: number) => {
          const n = at(nx, ny);
          if (n !== undefined && n !== "wall") {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
          }
        };
        edge(x, y - 1, px, py, px + s, py);
        edge(x, y + 1, px, py + s, px + s, py + s);
        edge(x - 1, y, px, py, px, py + s);
        edge(x + 1, y, px + s, py, px + s, py + s);
        ctx.stroke();
      }
      const info = terrainInfo(t);
      if (info.liquid) {
        const rim = t === "lava" ? "rgba(255,180,80,.55)" : "rgba(220,240,240,.45)";
        ctx.strokeStyle = rim;
        ctx.lineWidth = Math.max(1, s * 0.05);
        ctx.beginPath();
        const edge = (nx: number, ny: number, x0: number, y0: number, x1: number, y1: number) => {
          const n = at(nx, ny);
          if (n !== undefined && !terrainInfo(n).liquid) {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
          }
        };
        const i = s * 0.03;
        edge(x, y - 1, px, py + i, px + s, py + i);
        edge(x, y + 1, px, py + s - i, px + s, py + s - i);
        edge(x - 1, y, px + i, py, px + i, py + s);
        edge(x + 1, y, px + s - i, py, px + s - i, py + s);
        ctx.stroke();
      }
    }
  }
}

function withShadow(ctx: Ctx, s: number, strength = 0.45) {
  ctx.shadowColor = `rgba(0,0,0,${strength})`;
  ctx.shadowBlur = s * 0.12;
  ctx.shadowOffsetX = s * 0.04;
  ctx.shadowOffsetY = s * 0.06;
}
function noShadow(ctx: Ctx) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}
function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Zeichnet ein Objekt mittig auf ein Feld der Kantenlänge s. Koordinaten intern im Einheitsquadrat −0,5…0,5. */
export function drawObject(ctx: Ctx, kind: ObjectKind, cx: number, cy: number, s: number, rotation: Rotation = 0, seed = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(s, s);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const lw = (px: number) => px / s;
  const r = (k: number) => hash(seed, k, 77);
  switch (kind) {
    case "door": {
      ctx.fillStyle = "#5f5a52";
      ctx.fillRect(-0.5, -0.16, 0.12, 0.32);
      ctx.fillRect(0.38, -0.16, 0.12, 0.32);
      withShadow(ctx, s, 0.35);
      ctx.fillStyle = "#8a5a2b";
      ctx.fillRect(-0.38, -0.11, 0.76, 0.22);
      noShadow(ctx);
      ctx.strokeStyle = "#4a2e14";
      ctx.lineWidth = lw(Math.max(1, s * 0.02));
      ctx.beginPath();
      for (const lx of [-0.19, 0, 0.19]) {
        ctx.moveTo(lx, -0.11);
        ctx.lineTo(lx, 0.11);
      }
      ctx.stroke();
      ctx.strokeRect(-0.38, -0.11, 0.76, 0.22);
      ctx.fillStyle = "#c9a44a";
      ctx.beginPath();
      ctx.arc(0.27, 0, 0.03, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "stairs": {
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const v = 150 - i * 18;
        ctx.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
        ctx.fillRect(-0.42, -0.45 + (i * 0.9) / steps, 0.84, 0.9 / steps);
        ctx.fillStyle = "rgba(0,0,0,.35)";
        ctx.fillRect(-0.42, -0.45 + ((i + 1) * 0.9) / steps - 0.02, 0.84, 0.02);
      }
      ctx.strokeStyle = "#2b2622";
      ctx.lineWidth = lw(Math.max(1, s * 0.03));
      ctx.strokeRect(-0.42, -0.45, 0.84, 0.9);
      ctx.fillStyle = "rgba(255,255,255,.7)";
      ctx.beginPath();
      ctx.moveTo(0, 0.3);
      ctx.lineTo(-0.09, 0.16);
      ctx.lineTo(0.09, 0.16);
      ctx.fill();
      break;
    }
    case "chest": {
      withShadow(ctx, s);
      ctx.fillStyle = "#7a4a22";
      roundRect(ctx, -0.3, -0.2, 0.6, 0.4, 0.04);
      ctx.fill();
      noShadow(ctx);
      ctx.fillStyle = "#94602f";
      ctx.fillRect(-0.3, -0.2, 0.6, 0.14);
      ctx.strokeStyle = "#3e230c";
      ctx.lineWidth = lw(Math.max(1, s * 0.02));
      ctx.strokeRect(-0.3, -0.2, 0.6, 0.4);
      ctx.fillStyle = "#d4a843";
      ctx.fillRect(-0.2, -0.2, 0.05, 0.4);
      ctx.fillRect(0.15, -0.2, 0.05, 0.4);
      ctx.fillRect(-0.05, -0.08, 0.1, 0.1);
      break;
    }
    case "table": {
      withShadow(ctx, s);
      ctx.fillStyle = "#8b5e34";
      roundRect(ctx, -0.4, -0.27, 0.8, 0.54, 0.06);
      ctx.fill();
      noShadow(ctx);
      ctx.strokeStyle = "#5a3a1c";
      ctx.lineWidth = lw(Math.max(1, s * 0.015));
      ctx.beginPath();
      ctx.moveTo(-0.36, -0.09);
      ctx.lineTo(0.36, -0.09);
      ctx.moveTo(-0.36, 0.09);
      ctx.lineTo(0.36, 0.09);
      ctx.stroke();
      ctx.fillStyle = "#d8d2c2";
      ctx.beginPath();
      ctx.arc(-0.18, 0, 0.07, 0, Math.PI * 2);
      ctx.arc(0.18, 0, 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd36b";
      ctx.beginPath();
      ctx.arc(0, -0.17, 0.035, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "bed": {
      withShadow(ctx, s);
      ctx.fillStyle = "#6a4423";
      roundRect(ctx, -0.27, -0.45, 0.54, 0.9, 0.05);
      ctx.fill();
      noShadow(ctx);
      ctx.fillStyle = "#e7e0cf";
      roundRect(ctx, -0.21, -0.39, 0.42, 0.18, 0.05);
      ctx.fill();
      ctx.fillStyle = "#7d2f2f";
      ctx.fillRect(-0.24, -0.15, 0.48, 0.56);
      ctx.fillStyle = "rgba(255,255,255,.12)";
      ctx.fillRect(-0.24, -0.15, 0.48, 0.06);
      break;
    }
    case "barrel": {
      withShadow(ctx, s);
      ctx.fillStyle = "#7a5230";
      ctx.beginPath();
      ctx.arc(0, 0, 0.3, 0, Math.PI * 2);
      ctx.fill();
      noShadow(ctx);
      ctx.strokeStyle = "#3b2a1c";
      ctx.lineWidth = lw(Math.max(1, s * 0.035));
      ctx.beginPath();
      ctx.arc(0, 0, 0.29, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#946a43";
      ctx.beginPath();
      ctx.arc(0, 0, 0.17, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "pillar": {
      withShadow(ctx, s, 0.55);
      const g = ctx.createRadialGradient(-0.1, -0.1, 0.02, 0, 0, 0.36);
      g.addColorStop(0, "#c2beb2");
      g.addColorStop(1, "#6c685f");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 0.34, 0, Math.PI * 2);
      ctx.fill();
      noShadow(ctx);
      ctx.strokeStyle = "#45413b";
      ctx.lineWidth = lw(Math.max(1, s * 0.025));
      ctx.beginPath();
      ctx.arc(0, 0, 0.34, 0, Math.PI * 2);
      ctx.moveTo(0.22, 0);
      ctx.arc(0, 0, 0.22, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "statue": {
      withShadow(ctx, s);
      ctx.fillStyle = "#6f6b62";
      ctx.fillRect(-0.36, -0.36, 0.72, 0.72);
      noShadow(ctx);
      ctx.strokeStyle = "#3f3c37";
      ctx.lineWidth = lw(Math.max(1, s * 0.02));
      ctx.strokeRect(-0.36, -0.36, 0.72, 0.72);
      ctx.fillStyle = "#a7a397";
      ctx.beginPath();
      ctx.ellipse(0, 0.04, 0.22, 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -0.13, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "torch": {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.9);
      g.addColorStop(0, "rgba(255,200,90,.55)");
      g.addColorStop(1, "rgba(255,160,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-0.9, -0.9, 1.8, 1.8);
      ctx.fillStyle = "#4b3420";
      ctx.fillRect(-0.04, -0.05, 0.08, 0.3);
      ctx.fillStyle = "#f08a24";
      ctx.beginPath();
      ctx.ellipse(0, -0.1, 0.09, 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath();
      ctx.ellipse(0, -0.08, 0.045, 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "campfire": {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, "rgba(255,190,90,.5)");
      g.addColorStop(1, "rgba(255,150,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.fillStyle = "#77736a";
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#5a3a1c";
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.moveTo(-0.2, -0.12);
      ctx.lineTo(0.2, 0.12);
      ctx.moveTo(-0.2, 0.12);
      ctx.lineTo(0.2, -0.12);
      ctx.stroke();
      const f = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.18);
      f.addColorStop(0, "#fff1a8");
      f.addColorStop(0.5, "#f59a2a");
      f.addColorStop(1, "rgba(200,60,20,.2)");
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.arc(0, 0, 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "trap": {
      ctx.fillStyle = "rgba(0,0,0,.25)";
      ctx.fillRect(-0.38, -0.38, 0.76, 0.76);
      ctx.strokeStyle = "#c0392b";
      ctx.lineWidth = lw(Math.max(1.5, s * 0.035));
      ctx.setLineDash([0.08, 0.05]);
      ctx.strokeRect(-0.38, -0.38, 0.76, 0.76);
      ctx.setLineDash([]);
      ctx.fillStyle = "#1c1a18";
      for (let iy = -1; iy <= 1; iy++)
        for (let ix = -1; ix <= 1; ix++) {
          ctx.beginPath();
          ctx.arc(ix * 0.2, iy * 0.2, 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
      break;
    }
    case "bones": {
      ctx.strokeStyle = "#e6dfcc";
      ctx.lineWidth = 0.06;
      ctx.beginPath();
      ctx.moveTo(-0.25, 0.2);
      ctx.lineTo(0.2, 0.05);
      ctx.moveTo(-0.15, -0.05);
      ctx.lineTo(0.25, 0.28);
      ctx.stroke();
      ctx.fillStyle = "#e6dfcc";
      ctx.beginPath();
      ctx.arc(-0.08, -0.2, 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2a2622";
      ctx.beginPath();
      ctx.arc(-0.13, -0.21, 0.03, 0, Math.PI * 2);
      ctx.arc(-0.03, -0.21, 0.03, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "tree": {
      withShadow(ctx, s, 0.55);
      ctx.fillStyle = "#284d25";
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + r(1);
        const d = 0.25 + r(2 + i) * 0.08;
        ctx.moveTo(Math.cos(a) * d + 0.22, Math.sin(a) * d);
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.22, 0, Math.PI * 2);
      }
      ctx.arc(0, 0, 0.32, 0, Math.PI * 2);
      ctx.fill();
      noShadow(ctx);
      ctx.fillStyle = "#3a6b32";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + r(20);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 0.17 - 0.04, Math.sin(a) * 0.17 - 0.04, 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(170,210,120,.25)";
      ctx.beginPath();
      ctx.arc(-0.1, -0.12, 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "bush": {
      withShadow(ctx, s, 0.4);
      ctx.fillStyle = "#3e6b33";
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + r(1);
        ctx.moveTo(Math.cos(a) * 0.15 + 0.15, Math.sin(a) * 0.15);
        ctx.arc(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.15, 0, Math.PI * 2);
      }
      ctx.fill();
      noShadow(ctx);
      ctx.fillStyle = "rgba(180,220,130,.25)";
      ctx.beginPath();
      ctx.arc(-0.06, -0.08, 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "rock": {
      withShadow(ctx, s, 0.5);
      ctx.fillStyle = "#77746c";
      ctx.beginPath();
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const d = 0.26 + r(i) * 0.12;
        if (i === 0) ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
        else ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
      noShadow(ctx);
      ctx.strokeStyle = "#45433e";
      ctx.lineWidth = lw(Math.max(1, s * 0.025));
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.16)";
      ctx.beginPath();
      ctx.moveTo(-0.15, -0.18);
      ctx.lineTo(0.08, -0.22);
      ctx.lineTo(0.02, -0.02);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export interface RenderOptions {
  cell: number;
  grid: boolean;
  labels?: boolean;
}

export function renderMap(ctx: Ctx, doc: MapDoc, { cell: s, grid, labels = true }: RenderOptions) {
  for (let y = 0; y < doc.height; y++)
    for (let x = 0; x < doc.width; x++)
      drawTerrainCell(ctx, doc.terrain[y * doc.width + x], x, y, s, x * s, y * s);
  drawTransitions(ctx, doc, s);
  if (grid) {
    ctx.beginPath();
    for (let x = 1; x < doc.width; x++) {
      ctx.moveTo(x * s + 0.5, 0);
      ctx.lineTo(x * s + 0.5, doc.height * s);
    }
    for (let y = 1; y < doc.height; y++) {
      ctx.moveTo(0, y * s + 0.5);
      ctx.lineTo(doc.width * s, y * s + 0.5);
    }
    ctx.strokeStyle = "rgba(0,0,0,.32)";
    ctx.lineWidth = Math.max(1, s * 0.015);
    ctx.stroke();
  }
  // Bäume zuletzt, weil ihre Kronen über Nachbarfelder ragen.
  const sorted = [...doc.objects].sort((a, b) => Number(a.kind === "tree") - Number(b.kind === "tree"));
  for (const o of sorted)
    drawObject(ctx, o.kind, (o.x + 0.5) * s, (o.y + 0.5) * s, s, o.rotation, o.x * 131 + o.y);
  if (labels) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.max(9, s * 0.3)}px Georgia, "Times New Roman", serif`;
    ctx.lineJoin = "round";
    for (const l of doc.labels) {
      const cx = (l.x + 0.5) * s,
        cy = (l.y + 0.5) * s;
      ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.strokeStyle = "rgba(15,12,10,.85)";
      ctx.strokeText(l.text, cx, cy);
      ctx.fillStyle = "#f4ead2";
      ctx.fillText(l.text, cx, cy);
    }
  }
}
