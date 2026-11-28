import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BrickWall,
  Download,
  Eraser,
  FilePlus,
  FolderOpen,
  Grid3x3,
  Info,
  Map as MapIcon,
  Maximize2,
  MousePointer2,
  Paintbrush,
  PaintBucket,
  RotateCw,
  Save,
  Shapes,
  Square,
  Swords,
  Trash,
  Type,
  Undo2,
  Redo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { MapCanvas, type Overlay, type PointerPhase } from "./components/MapCanvas.tsx";
import { Swatch } from "./components/Swatch.tsx";
import { OBJECTS, TERRAINS, objectInfo, terrainInfo } from "./domain/catalog.ts";
import {
  addLabel,
  brushCells,
  createMap,
  eraseCells,
  floodFill,
  labelAt,
  lineCells,
  moveLabel,
  moveObject,
  objectAt,
  paintCells,
  placeObject,
  rectCells,
  rectOutlineCells,
  removeById,
  resizeMap,
  rotateObject,
  type Cell,
} from "./domain/edit.ts";
import { commit, initHistory, preview, push, redo, undo, type History } from "./domain/history.ts";
import { fileSlug, parseProject, serializeProject } from "./domain/project.ts";
import { sampleMap } from "./domain/sample.ts";
import { BATTLE_SIZE, LIMITS, type MapDoc, type ObjectKind, type Rotation, type TerrainId } from "./domain/types.ts";
import { TARGETS, injectIntoSave, targetInfo, targetProblem, type TargetId } from "./domain/wuerfelwerk.ts";
import { blobToDataUrl, download, exportImage, extension } from "./render/exportImage.ts";

type Tool = "brush" | "rect" | "room" | "fill" | "object" | "label" | "select" | "erase";

const TOOLS: { id: Tool; name: string; key: string; icon: typeof Paintbrush; hint: string }[] = [
  { id: "brush", name: "Pinsel", key: "B", icon: Paintbrush, hint: "Gelände malen. Ziehen für Striche." },
  { id: "rect", name: "Fläche", key: "U", icon: Square, hint: "Rechteck aufziehen und mit Gelände füllen." },
  { id: "room", name: "Raum", key: "W", icon: BrickWall, hint: "Raum aufziehen: Wände außen, gewählter Boden innen." },
  { id: "fill", name: "Füllen", key: "F", icon: PaintBucket, hint: "Zusammenhängende gleiche Felder füllen." },
  { id: "object", name: "Objekt", key: "O", icon: Shapes, hint: "Objekt setzen. R dreht die nächste Platzierung." },
  { id: "label", name: "Text", key: "T", icon: Type, hint: "Beschriftung auf ein Feld setzen." },
  { id: "select", name: "Auswahl", key: "V", icon: MousePointer2, hint: "Objekt oder Text wählen und verschieben." },
  { id: "erase", name: "Radierer", key: "E", icon: Eraser, hint: "Objekte und Texte entfernen. Auch per Rechtsklick." },
];

const STORAGE_KEY = "kartenwerk.map.v1";
const BASE_CELL = 44;
const ZOOMS = [0.35, 0.5, 0.65, 0.8, 1, 1.25, 1.5, 2, 2.5];

function loadInitial(): MapDoc {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return parseProject(raw);
  } catch {
    /* Ungültiger oder blockierter Speicher: Beispielkarte öffnen. */
  }
  return sampleMap();
}

type Selection = { kind: "object" | "label"; id: string } | null;
interface Drag {
  tool: Tool;
  base: MapDoc;
  start: Cell;
  last: Cell;
  moveId?: string;
  moveKind?: "object" | "label";
}

export default function App() {
  const [hist, setHist] = useState<History<MapDoc>>(() => initHistory(loadInitial()));
  const doc = hist.present;
  const [tool, setTool] = useState<Tool>("brush");
  const [terrain, setTerrain] = useState<TerrainId>("dungeon");
  const [objectKind, setObjectKind] = useState<ObjectKind>("door");
  const [rotation, setRotation] = useState<Rotation>(0);
  const [brushSize, setBrushSize] = useState(1);
  const [labelText, setLabelText] = useState("Eingang");
  const [zoomIndex, setZoomIndex] = useState(4);
  const [grid, setGrid] = useState(true);
  const [hover, setHover] = useState<Cell | null>(null);
  const [rectPreview, setRectPreview] = useState<Overlay["rect"]>();
  const [selection, setSelection] = useState<Selection>(null);
  const [target, setTarget] = useState<TargetId>("battle");
  const [exportGrid, setExportGrid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "error">("saved");
  const [resize, setResize] = useState({ width: doc.width, height: doc.height });
  const drag = useRef<Drag | null>(null);
  const nameBase = useRef<MapDoc | null>(null);
  const projectInput = useRef<HTMLInputElement>(null);
  const saveInput = useRef<HTMLInputElement>(null);
  const newDialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cell = Math.round(BASE_CELL * ZOOMS[zoomIndex]);

  const notify = useCallback((text: string, error = false) => setToast({ text, error }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.error ? 7000 : 4500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => setResize({ width: doc.width, height: doc.height }), [doc.width, doc.height]);

  // Automatisch lokal speichern (nicht während eines Strichs).
  useEffect(() => {
    if (drag.current) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, serializeProject(doc));
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 400);
    return () => clearTimeout(t);
  }, [doc]);

  const apply = useCallback((fn: (d: MapDoc) => MapDoc) => setHist((h) => push(h, fn(h.present))), []);

  const selected = useMemo(() => {
    if (!selection) return null;
    return selection.kind === "object"
      ? doc.objects.find((o) => o.id === selection.id) ?? null
      : doc.labels.find((l) => l.id === selection.id) ?? null;
  }, [selection, doc]);
  const selectedObject = selection?.kind === "object" ? doc.objects.find((o) => o.id === selection.id) : undefined;
  const selectedLabel = selection?.kind === "label" ? doc.labels.find((l) => l.id === selection.id) : undefined;

  const floorFor = (t: TerrainId): TerrainId => (t === "wall" || t === "void" ? "dungeon" : t);

  const onPointer = useCallback(
    (phase: PointerPhase, c: Cell | null, e: React.PointerEvent) => {
      if (phase === "leave") {
        setHover(null);
        return;
      }
      if (c) setHover(c);
      const d = drag.current;
      if (phase === "down") {
        if (!c) return;
        const active: Tool = e.button === 2 ? "erase" : tool;
        const [x, y] = c;
        const base = hist.present;
        switch (active) {
          case "brush":
            drag.current = { tool: active, base, start: c, last: c };
            setHist((h) => preview(h, paintCells(h.present, brushCells(x, y, brushSize), terrain)));
            break;
          case "erase":
            drag.current = { tool: active, base, start: c, last: c };
            setHist((h) => preview(h, eraseCells(h.present, brushCells(x, y, brushSize))));
            setSelection(null);
            break;
          case "rect":
          case "room":
            drag.current = { tool: active, base, start: c, last: c };
            setRectPreview({ x0: x, y0: y, x1: x, y1: y });
            break;
          case "fill":
            apply((m) => floodFill(m, x, y, terrain));
            break;
          case "object":
            if (base.objects.length >= LIMITS.maxObjects && !objectAt(base, x, y)) {
              notify(`Maximal ${LIMITS.maxObjects} Objekte je Karte.`, true);
              break;
            }
            apply((m) => placeObject(m, objectKind, x, y, rotation));
            break;
          case "label": {
            if (!labelText.trim()) {
              notify("Gib zuerst rechts einen Text für die Beschriftung ein.", true);
              break;
            }
            apply((m) => addLabel(m, labelText, x, y));
            break;
          }
          case "select": {
            const o = objectAt(base, x, y),
              l = labelAt(base, x, y);
            if (o) {
              setSelection({ kind: "object", id: o.id });
              drag.current = { tool: active, base, start: c, last: c, moveId: o.id, moveKind: "object" };
            } else if (l) {
              setSelection({ kind: "label", id: l.id });
              drag.current = { tool: active, base, start: c, last: c, moveId: l.id, moveKind: "label" };
            } else setSelection(null);
            break;
          }
        }
        return;
      }
      if (!d) return;
      if (phase === "move" && c) {
        const [x, y] = c;
        if (x === d.last[0] && y === d.last[1]) return;
        const from = d.last;
        d.last = c;
        if (d.tool === "brush" || d.tool === "erase") {
          const cells = lineCells(from[0], from[1], x, y).flatMap(([lx, ly]) => brushCells(lx, ly, brushSize));
          setHist((h) =>
            preview(h, d.tool === "brush" ? paintCells(h.present, cells, terrain) : eraseCells(h.present, cells)),
          );
        } else if (d.tool === "rect" || d.tool === "room") {
          setRectPreview({ x0: d.start[0], y0: d.start[1], x1: x, y1: y });
        } else if (d.tool === "select" && d.moveId) {
          const id = d.moveId;
          setHist((h) =>
            preview(h, d.moveKind === "object" ? moveObject(h.present, id, x, y) : moveLabel(h.present, id, x, y)),
          );
        }
        return;
      }
      if (phase === "up") {
        drag.current = null;
        const [x0, y0] = d.start,
          [x1, y1] = d.last;
        if (d.tool === "rect") {
          setRectPreview(undefined);
          apply((m) => paintCells(m, rectCells(x0, y0, x1, y1), terrain));
        } else if (d.tool === "room") {
          setRectPreview(undefined);
          apply((m) =>
            paintCells(paintCells(m, rectCells(x0, y0, x1, y1), floorFor(terrain)), rectOutlineCells(x0, y0, x1, y1), "wall"),
          );
        } else setHist((h) => commit(h, d.base));
      }
    },
    [tool, hist.present, brushSize, terrain, objectKind, rotation, labelText, apply, notify],
  );

  const overlay = useMemo<Overlay>(() => {
    const selectedCell: Cell | null = selected ? [selected.x, selected.y] : null;
    if (rectPreview) return { rect: rectPreview, selected: selectedCell };
    if (!hover) return { selected: selectedCell };
    const footprint =
      tool === "brush" || tool === "erase" ? brushCells(hover[0], hover[1], brushSize) : [hover];
    return { footprint, selected: selectedCell };
  }, [hover, rectPreview, tool, brushSize, selected]);

  const zoomBy = useCallback((dir: 1 | -1) => setZoomIndex((i) => Math.max(0, Math.min(ZOOMS.length - 1, i + dir))), []);
  const fit = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const ideal = Math.min((el.clientWidth - 48) / (doc.width * BASE_CELL), (el.clientHeight - 48) / (doc.height * BASE_CELL));
    let best = 0;
    ZOOMS.forEach((z, i) => {
      if (z <= Math.min(ideal, 1.5)) best = i;
    });
    setZoomIndex(best);
  }, [doc.width, doc.height]);
  // Beim Start und bei neuer Kartengröße einpassen.
  useEffect(fit, [fit]);

  const deleteSelection = useCallback(() => {
    if (!selection) return;
    apply((m) => removeById(m, selection.id));
    setSelection(null);
  }, [selection, apply]);

  // Tastenkürzel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, dialog[open]")) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "z" && !e.shiftKey) {
        e.preventDefault();
        setHist(undo);
      } else if (mod && (key === "y" || (key === "z" && e.shiftKey))) {
        e.preventDefault();
        setHist(redo);
      } else if (mod && key === "s") {
        e.preventDefault();
        saveProject();
      } else if (!mod && (e.key === "Delete" || e.key === "Backspace") && selection) {
        e.preventDefault();
        deleteSelection();
      } else if (!mod && key === "r") {
        if (selectedObject) apply((m) => rotateObject(m, selectedObject.id));
        else setRotation((r) => ((r + 90) % 360) as Rotation);
      } else if (!mod && (key === "+" || key === "=")) zoomBy(1);
      else if (!mod && key === "-") zoomBy(-1);
      else if (!mod && key === "g") setGrid((g) => !g);
      else if (!mod && key === "escape") setSelection(null);
      else if (!mod) {
        const t = TOOLS.find((t) => t.key.toLowerCase() === key);
        if (t) setTool(t.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function saveProject() {
    download(new Blob([serializeProject(doc)], { type: "application/json" }), fileSlug(doc.name) + ".kartenwerk.json");
    notify("Projektdatei gespeichert. Mit „Öffnen“ kannst du sie später weiter bearbeiten.");
  }

  async function openProject(file?: File) {
    if (!file) return;
    try {
      const next = parseProject(await file.text());
      setHist((h) => push(h, next));
      setSelection(null);
      notify(`„${next.name}“ geöffnet (${next.width} × ${next.height} Felder).`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Die Datei konnte nicht geöffnet werden.", true);
    }
  }

  const problem = targetProblem(doc, target);

  async function downloadImage() {
    if (problem) return notify(problem, true);
    setBusy(true);
    try {
      const img = await exportImage(doc, target, exportGrid);
      download(img.blob, `${fileSlug(doc.name)}-${target}.${extension(img.type)}`);
      notify(
        `Bild exportiert: ${img.width} × ${img.height} px, ${extension(img.type).toUpperCase()}, ${(img.blob.size / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} MB. ${targetInfo(target).hint}`,
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Export fehlgeschlagen.", true);
    } finally {
      setBusy(false);
    }
  }

  async function embedInSave(file?: File) {
    if (!file) return;
    if (problem) return notify(problem, true);
    setBusy(true);
    try {
      const raw = await file.text();
      const img = await exportImage(doc, target, exportGrid);
      const out = injectIntoSave(raw, target, await blobToDataUrl(img.blob));
      download(new Blob([out], { type: "application/json" }), `wuerfelwerk-mit-${fileSlug(doc.name)}.json`);
      notify("Neuer Spielstand mit deiner Karte erstellt. Importiere ihn in Würfelwerk – der Rest des Spielstands bleibt unverändert.");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Einbauen fehlgeschlagen.", true);
    } finally {
      setBusy(false);
    }
  }

  function createNew(form: HTMLFormElement) {
    const data = new FormData(form);
    const preset = String(data.get("preset"));
    const w = preset === "battle" ? BATTLE_SIZE.width : Number(data.get("width"));
    const h = preset === "battle" ? BATTLE_SIZE.height : Number(data.get("height"));
    const next = createMap(String(data.get("name") || "Neue Karte"), w, h, data.get("fill") as TerrainId);
    setHist((hs) => push(hs, next));
    setSelection(null);
    setTarget(preset === "battle" ? "battle" : "dungeon");
    notify(`Neue Karte mit ${next.width} × ${next.height} Feldern. Rückgängig holt die vorige zurück.`);
  }

  const activeTool = TOOLS.find((t) => t.id === tool)!;
  const showTerrain = tool === "brush" || tool === "rect" || tool === "room" || tool === "fill";

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <MapIcon size={22} aria-hidden="true" />
          <span>Kartenwerk</span>
        </div>
        <label className="name-field">
          <span className="sr-only">Kartenname</span>
          <input
            value={doc.name}
            maxLength={LIMITS.maxNameLength}
            onFocus={() => (nameBase.current = hist.present)}
            onChange={(e) => {
              const name = e.target.value;
              setHist((h) => preview(h, { ...h.present, name }));
            }}
            onBlur={() => {
              const base = nameBase.current;
              if (base) setHist((h) => commit(h, base));
              nameBase.current = null;
            }}
          />
        </label>
        <div className="toolbar-group">
          <button className="btn" onClick={() => newDialog.current?.showModal()} title="Neue Karte">
            <FilePlus size={17} /> <span>Neu</span>
          </button>
          <button className="btn" onClick={() => projectInput.current?.click()} title="Projektdatei öffnen">
            <FolderOpen size={17} /> <span>Öffnen</span>
          </button>
          <button className="btn" onClick={saveProject} title="Projektdatei speichern (Strg+S)">
            <Save size={17} /> <span>Speichern</span>
          </button>
        </div>
        <div className="toolbar-group">
          <button className="btn icon" onClick={() => setHist(undo)} disabled={!hist.past.length} title="Rückgängig (Strg+Z)" aria-label="Rückgängig">
            <Undo2 size={17} />
          </button>
          <button className="btn icon" onClick={() => setHist(redo)} disabled={!hist.future.length} title="Wiederholen (Strg+Y)" aria-label="Wiederholen">
            <Redo2 size={17} />
          </button>
        </div>
        <div className="toolbar-group">
          <button className="btn icon" onClick={() => zoomBy(-1)} disabled={zoomIndex === 0} title="Verkleinern (−)" aria-label="Verkleinern">
            <ZoomOut size={17} />
          </button>
          <span className="zoom-value">{Math.round(ZOOMS[zoomIndex] * 100)} %</span>
          <button className="btn icon" onClick={() => zoomBy(1)} disabled={zoomIndex === ZOOMS.length - 1} title="Vergrößern (+)" aria-label="Vergrößern">
            <ZoomIn size={17} />
          </button>
          <button className="btn icon" onClick={fit} title="Karte einpassen" aria-label="Karte einpassen">
            <Maximize2 size={17} />
          </button>
          <button className={"btn icon" + (grid ? " on" : "")} onClick={() => setGrid((g) => !g)} aria-pressed={grid} title="Raster ein/aus (G)" aria-label="Raster">
            <Grid3x3 size={17} />
          </button>
        </div>
      </header>

      <aside className="panel tools-panel" aria-label="Werkzeuge">
        <h2>Werkzeuge</h2>
        <div className="tool-grid" role="radiogroup" aria-label="Werkzeug">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={tool === t.id}
              className={"tool" + (tool === t.id ? " active" : "")}
              onClick={() => setTool(t.id)}
              title={`${t.name} (${t.key}) – ${t.hint}`}
            >
              <t.icon size={18} />
              <span>{t.name}</span>
              <kbd>{t.key}</kbd>
            </button>
          ))}
        </div>
        <p className="hint">{activeTool.hint}</p>

        {(tool === "brush" || tool === "erase") && (
          <div className="field">
            <span className="field-label">Pinselgröße</span>
            <div className="segmented">
              {[1, 2, 3, 5].map((n) => (
                <button key={n} className={brushSize === n ? "active" : ""} onClick={() => setBrushSize(n)} aria-pressed={brushSize === n}>
                  {n}×{n}
                </button>
              ))}
            </div>
          </div>
        )}

        {showTerrain && (
          <div className="field">
            <span className="field-label">
              Gelände: <strong>{terrainInfo(terrain).name}</strong>
              {tool === "room" && <em> (Wände außen, Boden innen)</em>}
            </span>
            <div className="palette" role="radiogroup" aria-label="Gelände">
              {TERRAINS.map((t) => (
                <button
                  key={t.id}
                  role="radio"
                  aria-checked={terrain === t.id}
                  className={"swatch-btn" + (terrain === t.id ? " active" : "")}
                  onClick={() => setTerrain(t.id)}
                  title={t.name}
                >
                  <Swatch terrain={t.id} />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tool === "object" && (
          <div className="field">
            <span className="field-label">
              Objekt: <strong>{objectInfo(objectKind).name}</strong> · Drehung {rotation}°
              <button className="btn tiny" onClick={() => setRotation((r) => ((r + 90) % 360) as Rotation)} title="Drehen (R)">
                <RotateCw size={14} /> Drehen
              </button>
            </span>
            <div className="palette objects" role="radiogroup" aria-label="Objekt">
              {OBJECTS.map((o) => (
                <button
                  key={o.kind}
                  role="radio"
                  aria-checked={objectKind === o.kind}
                  className={"swatch-btn" + (objectKind === o.kind ? " active" : "")}
                  onClick={() => setObjectKind(o.kind)}
                  title={o.name + (o.blocks ? " (Hindernis)" : "")}
                >
                  <Swatch object={o.kind} />
                  <span>{o.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tool === "label" && (
          <label className="field">
            <span className="field-label">Beschriftung</span>
            <input value={labelText} maxLength={LIMITS.maxLabelLength} onChange={(e) => setLabelText(e.target.value)} placeholder="z. B. Thronsaal" />
            <span className="hint">Auf ein Feld klicken, um den Text zu setzen. Ein vorhandener Text auf dem Feld wird ersetzt.</span>
          </label>
        )}

        {selected && (
          <div className="field selection-box">
            <span className="field-label">
              Ausgewählt: <strong>{selectedObject ? objectInfo(selectedObject.kind).name : "Text"}</strong> auf Feld {selected.x + 1}/{selected.y + 1}
            </span>
            {selectedLabel && (
              <input
                value={selectedLabel.text}
                maxLength={LIMITS.maxLabelLength}
                aria-label="Text der Beschriftung"
                onChange={(e) => {
                  const text = e.target.value;
                  if (text.trim()) apply((m) => addLabel(m, text, selectedLabel.x, selectedLabel.y));
                }}
              />
            )}
            <div className="row">
              {selectedObject && (
                <button className="btn" onClick={() => apply((m) => rotateObject(m, selectedObject.id))}>
                  <RotateCw size={15} /> Drehen
                </button>
              )}
              <button className="btn danger" onClick={deleteSelection}>
                <Trash size={15} /> Entfernen
              </button>
            </div>
          </div>
        )}
      </aside>

      <main className="stage" ref={stage}>
        <div className="stage-inner">
          <MapCanvas doc={doc} cell={cell} grid={grid} overlay={overlay} onPointer={onPointer} onWheelZoom={zoomBy} />
        </div>
      </main>

      <aside className="panel export-panel" aria-label="Karte und Export">
        <h2>Karte</h2>
        <dl className="facts">
          <div>
            <dt>Größe</dt>
            <dd>
              {doc.width} × {doc.height} Felder
            </dd>
          </div>
          <div>
            <dt>Maßstab</dt>
            <dd>1 Feld = 1,5 m</dd>
          </div>
          <div>
            <dt>Objekte</dt>
            <dd>{doc.objects.length}</dd>
          </div>
          <div>
            <dt>Texte</dt>
            <dd>{doc.labels.length}</dd>
          </div>
        </dl>
        <form
          className="resize"
          onSubmit={(e) => {
            e.preventDefault();
            apply((m) => resizeMap(m, resize.width, resize.height, terrain === "wall" ? "void" : terrain));
          }}
        >
          <label>
            <span>Breite</span>
            <input type="number" min={LIMITS.minSize} max={LIMITS.maxSize} value={resize.width} onChange={(e) => setResize({ ...resize, width: Number(e.target.value) })} />
          </label>
          <span aria-hidden="true">×</span>
          <label>
            <span>Höhe</span>
            <input type="number" min={LIMITS.minSize} max={LIMITS.maxSize} value={resize.height} onChange={(e) => setResize({ ...resize, height: Number(e.target.value) })} />
          </label>
          <button className="btn" type="submit" disabled={resize.width === doc.width && resize.height === doc.height}>
            Ändern
          </button>
        </form>
        <p className="hint">Neue Felder erhalten das gewählte Gelände. Inhalte bleiben oben links verankert.</p>

        <h2>
          <Swords size={16} aria-hidden="true" /> In Würfelwerk einspielen
        </h2>
        <label className="field">
          <span className="field-label">Ziel</span>
          <select value={target} onChange={(e) => setTarget(e.target.value as TargetId)}>
            {TARGETS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {problem ? (
          <div className="warning" role="alert">
            <p>{problem}</p>
            <button className="btn" onClick={() => apply((m) => resizeMap(m, BATTLE_SIZE.width, BATTLE_SIZE.height, "grass"))}>
              Auf 12 × 10 anpassen
            </button>
          </div>
        ) : (
          <p className="hint">{targetInfo(target).hint}</p>
        )}
        <label className="check">
          <input type="checkbox" checked={exportGrid} onChange={(e) => setExportGrid(e.target.checked)} />
          <span>Raster ins Bild zeichnen{target === "battle" ? " (Würfelwerk hat ein eigenes, zuschaltbares Raster)" : ""}</span>
        </label>
        <button className="btn primary wide" onClick={downloadImage} disabled={busy || !!problem}>
          <Download size={17} /> Bild exportieren
        </button>
        <button className="btn wide" onClick={() => saveInput.current?.click()} disabled={busy || !!problem}>
          <Upload size={17} /> In Spielstand einbauen …
        </button>
        <details className="howto">
          <summary>
            <Info size={14} aria-hidden="true" /> So kommt die Karte in die App
          </summary>
          <ol>
            <li>
              <strong>Schnell:</strong> „Bild exportieren“ und in Würfelwerk beim Ziel das Bild importieren. Kampfkarten bleiben unter 2 MB.
            </li>
            <li>
              <strong>Als Spielstand:</strong> In Würfelwerk den Spielstand exportieren, hier „In Spielstand einbauen“ wählen und die neue Datei in Würfelwerk importieren. Charaktere, Kampf und Notizen bleiben erhalten.
            </li>
          </ol>
        </details>
      </aside>

      <footer className="statusbar">
        <span>{hover ? `Feld ${hover[0] + 1} / ${hover[1] + 1} · ${terrainInfo(doc.terrain[hover[1] * doc.width + hover[0]]).name}` : "Linksklick: Werkzeug · Rechtsklick: radieren · Strg+Mausrad: Zoom"}</span>
        <span className={saveState === "error" ? "error-text" : ""}>
          {saveState === "saved" ? "Automatisch im Browser gespeichert" : "Browser-Speicher voll oder gesperrt – bitte als Projektdatei speichern"}
        </span>
      </footer>

      {toast && (
        <div className={"toast" + (toast.error ? " error" : "")} role={toast.error ? "alert" : "status"}>
          {toast.text}
        </div>
      )}

      <input ref={projectInput} type="file" accept=".json,application/json" hidden onChange={(e) => { openProject(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={saveInput} type="file" accept=".json,application/json" hidden onChange={(e) => { embedInSave(e.target.files?.[0]); e.target.value = ""; }} />

      <dialog ref={newDialog} className="dialog" onClick={(e) => e.target === e.currentTarget && newDialog.current?.close()}>
        <NewMapForm
          onCancel={() => newDialog.current?.close()}
          onCreate={(form) => {
            createNew(form);
            newDialog.current?.close();
          }}
        />
      </dialog>
    </div>
  );
}

function NewMapForm({ onCancel, onCreate }: { onCancel: () => void; onCreate: (form: HTMLFormElement) => void }) {
  const [preset, setPreset] = useState<"battle" | "free">("battle");
  return (
    <form
      method="dialog"
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(e.currentTarget);
      }}
    >
      <h2>Neue Karte</h2>
      <label className="field">
        <span className="field-label">Name</span>
        <input name="name" defaultValue="Neue Karte" maxLength={LIMITS.maxNameLength} required />
      </label>
      <fieldset className="field">
        <legend className="field-label">Format</legend>
        <label className="check">
          <input type="radio" name="preset" value="battle" checked={preset === "battle"} onChange={() => setPreset("battle")} />
          <span>Würfelwerk-Kampfkarte · 12 × 10 Felder, passt unter die Figuren</span>
        </label>
        <label className="check">
          <input type="radio" name="preset" value="free" checked={preset === "free"} onChange={() => setPreset("free")} />
          <span>Freie Größe · für Dungeon, Stadt oder Welt im Atlas</span>
        </label>
      </fieldset>
      {preset === "free" && (
        <div className="resize">
          <label>
            <span>Breite</span>
            <input name="width" type="number" min={LIMITS.minSize} max={LIMITS.maxSize} defaultValue={30} />
          </label>
          <span aria-hidden="true">×</span>
          <label>
            <span>Höhe</span>
            <input name="height" type="number" min={LIMITS.minSize} max={LIMITS.maxSize} defaultValue={20} />
          </label>
        </div>
      )}
      <label className="field">
        <span className="field-label">Grundgelände</span>
        <select name="fill" defaultValue={preset === "battle" ? "grass" : "void"} key={preset}>
          {TERRAINS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <div className="row end">
        <button type="button" className="btn" onClick={onCancel}>
          Abbrechen
        </button>
        <button type="submit" className="btn primary">
          Erstellen
        </button>
      </div>
    </form>
  );
}
