import type { MapDoc } from "../domain/types.ts";
import { exportCellSize, MAX_IMAGE_BYTES, type TargetId } from "../domain/wuerfelwerk.ts";
import { renderMap } from "./renderMap.ts";

export interface ExportedImage {
  blob: Blob;
  type: "image/png" | "image/webp" | "image/jpeg";
  width: number;
  height: number;
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** Rendert die Karte in Exportgröße. Wählt das beste Format, das unter 2 MB bleibt (PNG → WebP → JPEG). */
export async function exportImage(doc: MapDoc, target: TargetId, grid: boolean): Promise<ExportedImage> {
  const cell = exportCellSize(doc, target);
  const canvas = document.createElement("canvas");
  canvas.width = doc.width * cell;
  canvas.height = doc.height * cell;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Der Browser kann kein Kartenbild erzeugen.");
  renderMap(ctx, doc, { cell, grid });
  const attempts: [ExportedImage["type"], number | undefined][] = [
    ["image/png", undefined],
    ["image/webp", 0.92],
    ["image/jpeg", 0.88],
    ["image/jpeg", 0.72],
    ["image/jpeg", 0.55],
  ];
  for (const [type, quality] of attempts) {
    const blob = await toBlob(canvas, type, quality);
    // Manche Browser liefern statt WebP stillschweigend PNG – dann zählt der tatsächliche Typ.
    if (blob && blob.type === type && blob.size <= MAX_IMAGE_BYTES)
      return { blob, type, width: canvas.width, height: canvas.height };
  }
  throw new Error("Die Karte ist zu detailreich für 2 MB. Verkleinere die Karte.");
}

export const extension = (type: ExportedImage["type"]) =>
  type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Das Kartenbild konnte nicht gelesen werden."));
    reader.readAsDataURL(blob);
  });
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
