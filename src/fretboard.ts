// SVG fretboard rendering.
import { noteKind, pretty, type MixedNote, type NoteKind } from "./music";

export type LabelMode = "names" | "degrees";

const NS = "http://www.w3.org/2000/svg";
const FRETS = 15;

const LABEL_W = 34;     // string-name column on the far left
const OPEN_COL = 56;    // space left of the nut for open-string notes
const NUT_X = LABEL_W + OPEN_COL + 8;
const BOARD_W = 1100;
const TOP = 30;
const STRING_GAP = 38;
const BOTTOM = TOP + STRING_GAP * 5;
const WIDTH = NUT_X + BOARD_W + 24;
const HEIGHT = BOTTOM + 50;

// Real fret spacing (each fret ~5.6% shorter), scaled so the last fret hits the board edge
const SCALE_LEN = BOARD_W / (1 - Math.pow(2, -FRETS / 12));
const fretX = (n: number): number => NUT_X + SCALE_LEN * (1 - Math.pow(2, -n / 12));
const noteX = (n: number): number => (n === 0 ? LABEL_W + OPEN_COL / 2 : (fretX(n - 1) + fretX(n)) / 2);
const stringY = (s: number): number => TOP + s * STRING_GAP;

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

/** stringNames: top-to-bottom as drawn (high string on top, like tab). */
function drawBoard(svg: SVGSVGElement, stringNames: string[]): void {
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
  svg.innerHTML = "";

  // Wood
  svg.appendChild(el("rect", { x: NUT_X, y: TOP - 14, width: BOARD_W, height: BOTTOM - TOP + 28, fill: "var(--wood)", rx: 3 }));

  // Inlays
  const midY = (TOP + BOTTOM) / 2;
  [3, 5, 7, 9, 15].forEach((f) => svg.appendChild(el("circle", { cx: noteX(f), cy: midY, r: 7, fill: "var(--inlay)" })));
  [stringY(1) + STRING_GAP / 2, stringY(3) + STRING_GAP / 2].forEach((y) =>
    svg.appendChild(el("circle", { cx: noteX(12), cy: y, r: 7, fill: "var(--inlay)" })));

  // Frets + numbers
  for (let f = 1; f <= FRETS; f++) {
    svg.appendChild(el("line", { x1: fretX(f), y1: TOP - 14, x2: fretX(f), y2: BOTTOM + 14, stroke: "var(--fret)", "stroke-width": 2 }));
  }
  for (let f = 0; f <= FRETS; f++) {
    svg.appendChild(el("text", { x: noteX(f), y: BOTTOM + 38, fill: "var(--muted)", "font-size": 13, "text-anchor": "middle" }, f));
  }

  // Nut
  svg.appendChild(el("rect", { x: NUT_X - 5, y: TOP - 14, width: 7, height: BOTTOM - TOP + 28, fill: "#efe7d4", rx: 1 }));

  // Strings (thicker toward the low string) + string names
  stringNames.forEach((name, s) => {
    svg.appendChild(el("line", { x1: LABEL_W + 6, y1: stringY(s), x2: NUT_X + BOARD_W, y2: stringY(s), stroke: "var(--string)", "stroke-width": 1 + s * 0.45 }));
    svg.appendChild(el("text", { x: LABEL_W / 2, y: stringY(s) + 5, fill: "var(--muted)", "font-size": 14, "font-weight": 600, "text-anchor": "middle" }, pretty(name)));
  });
}

/** tuningMidi: open-string MIDI numbers top-to-bottom as drawn. */
function drawNotes(svg: SVGSVGElement, scale: MixedNote[], labelMode: LabelMode, tuningMidi: number[], mixing: boolean): void {
  const byPc = new Map(scale.map((n) => [n.pc, n]));
  tuningMidi.forEach((openMidi, s) => {
    for (let f = 0; f <= FRETS; f++) {
      const midi = openMidi + f;
      const note = byPc.get(midi % 12);
      if (!note) continue;
      const kind = noteKind(note, mixing);
      // data-midi lets main.ts play the exact pitch on click
      const g = el("g", { "data-midi": midi, class: "playable" });
      g.appendChild(el("circle", {
        cx: noteX(f), cy: stringY(s), r: 14,
        fill: KIND_COLOR[kind], stroke: "#0008", "stroke-width": 1,
      }));
      const label = labelMode === "degrees" ? note.degree : note.name;
      g.appendChild(el("text", {
        x: noteX(f), y: stringY(s) + 4.5, "text-anchor": "middle",
        "font-size": label.length > 2 ? 10 : 13, "font-weight": 700,
        fill: kind === "root" ? "#fff" : "#0b1620",
      }, label));
      svg.appendChild(g);
    }
  });
}

export interface FretboardState {
  stringNames: string[];   // top-to-bottom
  tuningMidi: number[];    // top-to-bottom
  scale: MixedNote[];
  labelMode: LabelMode;
  mixing: boolean;
}

export function renderFretboard(svg: SVGSVGElement, st: FretboardState): void {
  drawBoard(svg, st.stringNames);
  drawNotes(svg, st.scale, st.labelMode, st.tuningMidi, st.mixing);
}
