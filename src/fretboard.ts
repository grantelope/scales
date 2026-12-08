// SVG fretboard rendering.
import { noteKind, pretty, type MixedNote, type NoteKind } from "./music";

export type LabelMode = "names" | "degrees";

export const MIN_FRETS = 15;
export const MAX_FRETS = 21;

const NS = "http://www.w3.org/2000/svg";
const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
const DOUBLE_INLAYS = [12];

const LABEL_W = 34;     // string-name column on the far left
const OPEN_COL = 56;    // space left of the nut for open-string notes
const NUT_X = LABEL_W + OPEN_COL + 8;
const BOARD_W = 1400;
const DOT_R = 14;
const TOP = 30;
const STRING_GAP = 38;
const BOTTOM = TOP + STRING_GAP * 5;
const WIDTH = NUT_X + BOARD_W + 24;
const HEIGHT = BOTTOM + 50;

const stringY = (s: number): number => TOP + s * STRING_GAP;

/** Horizontal layout for a given fret count; the last fret always lands on the board edge. */
interface Geometry {
  frets: number;
  fretX: (n: number) => number;
  noteX: (n: number) => number;
  dotR: (n: number) => number;
}

function geometry(frets: number): Geometry {
  // Real fret spacing: each fret is ~5.6% shorter than the one before
  const scaleLen = BOARD_W / (1 - Math.pow(2, -frets / 12));
  const fretX = (n: number): number => NUT_X + scaleLen * (1 - Math.pow(2, -n / 12));
  const noteX = (n: number): number => (n === 0 ? LABEL_W + OPEN_COL / 2 : (fretX(n - 1) + fretX(n)) / 2);
  // High frets get narrow; shrink dots so they don't touch the fret wires
  const dotR = (n: number): number => (n === 0 ? DOT_R : Math.min(DOT_R, (fretX(n) - fretX(n - 1)) / 2 - 2));
  return { frets, fretX, noteX, dotR };
}

const KIND_COLOR: Record<NoteKind, string> = {
  root: "var(--root)",
  both: "var(--note)",
  a: "var(--only-a)",
  b: "var(--only-b)",
};

function el(tag: string, attrs: Record<string, string | number>, text?: string | number): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text != null) e.textContent = String(text);
  return e;
}

/** stringNames/enabled: top-to-bottom as drawn (high string on top, like tab). */
function drawBoard(svg: SVGSVGElement, g: Geometry, stringNames: string[], enabled: boolean[], range: [number, number]): void {
  const { frets, fretX, noteX } = g;
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
  svg.innerHTML = "";

  // Wood
  svg.appendChild(el("rect", { x: NUT_X, y: TOP - 14, width: BOARD_W, height: BOTTOM - TOP + 28, fill: "var(--wood)", rx: 3 }));

  // Inlays (only those within the visible fret range)
  const midY = (TOP + BOTTOM) / 2;
  SINGLE_INLAYS.filter((f) => f <= frets).forEach((f) =>
    svg.appendChild(el("circle", { cx: noteX(f), cy: midY, r: 7, fill: "var(--inlay)" })));
  DOUBLE_INLAYS.filter((f) => f <= frets).forEach((f) =>
    [stringY(1) + STRING_GAP / 2, stringY(3) + STRING_GAP / 2].forEach((y) =>
      svg.appendChild(el("circle", { cx: noteX(f), cy: y, r: 7, fill: "var(--inlay)" }))));

  // Frets + numbers
  for (let f = 1; f <= frets; f++) {
    svg.appendChild(el("line", { x1: fretX(f), y1: TOP - 14, x2: fretX(f), y2: BOTTOM + 14, stroke: "var(--fret)", "stroke-width": 2 }));
  }
  for (let f = 0; f <= frets; f++) {
    svg.appendChild(el("text", { x: noteX(f), y: BOTTOM + 38, fill: "var(--muted)", "font-size": 13, "text-anchor": "middle" }, f));
  }

  // Nut
  svg.appendChild(el("rect", { x: NUT_X - 5, y: TOP - 14, width: 7, height: BOTTOM - TOP + 28, fill: "#efe7d4", rx: 1 }));


  // Strings (thicker toward the low string) + clickable string names; turned-off strings fade
  stringNames.forEach((name, s) => {
    const on = enabled[s];
    svg.appendChild(el("line", {
      x1: LABEL_W + 6, y1: stringY(s), x2: NUT_X + BOARD_W, y2: stringY(s),
      stroke: "var(--string)", "stroke-width": 1 + s * 0.45, opacity: on ? 1 : 0.25,
      ...(on ? {} : { "stroke-dasharray": "4 6" }),
    }));
    const label = el("g", { "data-string": s, class: "playable" });
    label.appendChild(el("title", {}, on ? "Click to hide this string" : "Click to show this string"));
    label.appendChild(el("rect", { x: 0, y: stringY(s) - 13, width: LABEL_W, height: 26, fill: "transparent" }));
    label.appendChild(el("text", {
      x: LABEL_W / 2, y: stringY(s) + 5, fill: "var(--muted)", "font-size": 14, "font-weight": 600,
      "text-anchor": "middle", opacity: on ? 1 : 0.35, ...(on ? {} : { "text-decoration": "line-through" }),
    }, pretty(name)));
    svg.appendChild(label);
  });

  // Shade frets outside the note range (drawn last so it dims strings too).
  // Fret n's space spans fretX(n-1)..fretX(n); fret 0 (open) is the column left of the nut.
  const [from, to] = range;
  const shade = (x1: number, x2: number): void => {
    svg.appendChild(el("rect", { x: x1, y: TOP - 16, width: x2 - x1, height: BOTTOM - TOP + 32, fill: "#000", opacity: 0.5 }));
  };
  if (from > 0) shade(LABEL_W, fretX(from - 1));
  if (to < frets) shade(fretX(to), NUT_X + BOARD_W);
}

/** tuningMidi: open-string MIDI numbers top-to-bottom as drawn. */
function drawNotes(svg: SVGSVGElement, g: Geometry, st: FretboardState): void {
  const { noteX, dotR } = g;
  const [from, to] = st.range;
  const byPc = new Map(st.scale.map((n) => [n.pc, n]));
  st.tuningMidi.forEach((openMidi, s) => {
    if (!st.enabled[s]) return;
    for (let f = from; f <= to; f++) {
      const midi = openMidi + f;
      const note = byPc.get(midi % 12);
      if (!note) continue;
      const kind = noteKind(note, st.mixing);
      // data-midi lets main.ts play the exact pitch on click
      const dot = el("g", { "data-midi": midi, class: "playable" });
      const r = dotR(f);
      dot.appendChild(el("circle", {
        cx: noteX(f), cy: stringY(s), r,
        fill: KIND_COLOR[kind], stroke: "#0008", "stroke-width": 1,
      }));
      const label = st.labelMode === "degrees" ? note.degree : note.name;
      const fontSize = (label.length > 2 ? 10 : 13) * (r / DOT_R);
      dot.appendChild(el("text", {
        x: noteX(f), y: stringY(s) + fontSize * 0.35, "text-anchor": "middle",
        "font-size": fontSize, "font-weight": 700,
        fill: kind === "root" ? "#fff" : "#0b1620",
      }, label));
      svg.appendChild(dot);
    }
  });
}

export interface FretboardState {
  stringNames: string[];   // top-to-bottom
  tuningMidi: number[];    // top-to-bottom
  scale: MixedNote[];
  labelMode: LabelMode;
  mixing: boolean;
  frets: number;           // MIN_FRETS..MAX_FRETS
  enabled: boolean[];      // top-to-bottom; false = string hidden
  range: [number, number]; // inclusive fret range where notes are shown (0 = open)
}

export function renderFretboard(svg: SVGSVGElement, st: FretboardState): void {
  const frets = Math.min(MAX_FRETS, Math.max(MIN_FRETS, Math.round(st.frets)));
  const g = geometry(frets);
  // Clamp the range to the drawn frets and keep from ≤ to
  const to = Math.min(frets, Math.max(0, st.range[1]));
  const from = Math.min(to, Math.max(0, st.range[0]));
  const range: [number, number] = [from, to];
  drawBoard(svg, g, st.stringNames, st.enabled, range);
  drawNotes(svg, g, { ...st, range });
}
