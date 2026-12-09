// App state and its round-trip to URL query params, so every view is linkable.
//
// Params (all optional; defaults are omitted to keep links short):
//   root=A          root note; sharps as "s" (Cs, Fs), flats as "b" (Bb)
//   mode=minor-pentatonic
//   mix=major-pentatonic
//   tuning=drop-d   built-in preset, or
//   strings=D-A-D-G-B-E   any tuning, low → high
//   off=1,6         hidden strings, guitar numbering (1 = high, 6 = low)
//   frets=18        15–21
//   from=5&to=8     fret range where notes show
//   labels=degrees
//   shape=rock-box | albert-king | house-of-blues | bb-king-1 | bb-king-2
//   boxfret=5       blues boxes: root fret on the 4th string (picks the octave position)
import { BOX_NAMES, type BoxName } from "./boxes";
import { MODE_NAMES, NOTE_NAMES, ROOTS, slugify, type ModeName, type NoteName, type Root } from "./music";
import { TUNINGS, type Tuning } from "./tunings";

export type LabelMode = "names" | "degrees";

export const MIN_FRETS = 15;
export const MAX_FRETS = 21;
export const DEFAULT_FRETS = 15;

export const ROCK_BOX = "Rock Box";
export type Shape = typeof ROCK_BOX | BoxName;
export const SHAPE_NAMES: Shape[] = [ROCK_BOX, ...BOX_NAMES];
export const isBluesBox = (s: Shape | null): s is BoxName => s !== null && s !== ROCK_BOX;

// Explicit slugs: slugify would turn "BB King #1" into "bb-king-s1"
const SHAPE_SLUGS: Record<Shape, string> = {
  "Rock Box": "rock-box",
  "Albert King": "albert-king",
  "House of Blues": "house-of-blues",
  "BB King #1": "bb-king-1",
  "BB King #2": "bb-king-2",
};
const SHAPE_BY_SLUG = new Map(SHAPE_NAMES.map((n) => [SHAPE_SLUGS[n], n]));

export interface AppState {
  root: Root;
  mode: ModeName;
  mix: ModeName | null;
  strings: Tuning;      // low → high
  off: boolean[];       // low → high; true = string hidden
  frets: number;
  from: number;
  to: number;
  labels: LabelMode;
  shape: Shape | null;
  boxFret: number | null;   // null = lowest position that fits
}

export const DEFAULT_STATE: AppState = {
  root: "C",
  mode: "Ionian (Major)",
  mix: null,
  strings: TUNINGS["Standard"],
  off: [false, false, false, false, false, false],
  frets: DEFAULT_FRETS,
  from: 0,
  to: DEFAULT_FRETS,
  labels: "names",
  shape: null,
  boxFret: null,
};

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Keep 0 ≤ from ≤ to ≤ frets. */
export function clampRange(s: AppState): AppState {
  const frets = clamp(Math.round(s.frets), MIN_FRETS, MAX_FRETS);
  const to = clamp(s.to, 0, frets);
  const from = clamp(s.from, 0, to);
  return { ...s, frets, from, to };
}

// ---------- Note encoding: "#" isn't URL-friendly, so C# ↔ "Cs" ----------
const encodeNote = (n: string): string => n.replace("#", "s");
function decodeNote(raw: string): string {
  const s = raw.trim();
  if (!s) return s;
  const cased = s[0].toUpperCase() + s.slice(1).toLowerCase();
  return cased.length === 2 && cased[1] === "s" ? cased[0] + "#" : cased;
}

const MODE_BY_SLUG = new Map(MODE_NAMES.map((m) => [slugify(m), m]));
const PRESET_BY_SLUG = new Map(Object.keys(TUNINGS).map((t) => [slugify(t), t]));

function parseInt10(v: string | null): number | null {
  if (v == null || v === "") return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

/** Unknown or malformed params fall back to defaults instead of failing. */
export function parseQuery(search: string): AppState {
  const p = new URLSearchParams(search);
  const s: AppState = { ...DEFAULT_STATE, off: [...DEFAULT_STATE.off] };

  const root = decodeNote(p.get("root") ?? "");
  if ((ROOTS as readonly string[]).includes(root)) s.root = root as Root;

  const mode = MODE_BY_SLUG.get(p.get("mode") ?? "");
  if (mode) s.mode = mode;

  const mix = MODE_BY_SLUG.get(p.get("mix") ?? "");
  if (mix) s.mix = mix;

  const preset = PRESET_BY_SLUG.get(p.get("tuning") ?? "");
  if (preset) s.strings = TUNINGS[preset];
  const strings = (p.get("strings") ?? "").split("-").map(decodeNote);
  if (strings.length === 6 && strings.every((n) => (NOTE_NAMES as readonly string[]).includes(n))) {
    s.strings = strings as NoteName[];
  }

  for (const num of (p.get("off") ?? "").split(",")) {
    const n = parseInt10(num);
    if (n != null && n >= 1 && n <= 6) s.off[6 - n] = true;
  }

  const frets = parseInt10(p.get("frets"));
  if (frets != null) s.frets = frets;
  s.to = s.frets;   // full range unless from/to say otherwise
  const from = parseInt10(p.get("from"));
  const to = parseInt10(p.get("to"));
  if (from != null) s.from = from;
  if (to != null) s.to = to;

  if (p.get("labels") === "degrees") s.labels = "degrees";

  s.shape = SHAPE_BY_SLUG.get(p.get("shape") ?? "") ?? null;
  const boxFret = parseInt10(p.get("boxfret"));
  if (isBluesBox(s.shape) && boxFret != null && boxFret >= 0) s.boxFret = boxFret;   // App checks it fits

  return clampRange(s);
}

export function toQuery(s: AppState): string {
  const p = new URLSearchParams();
  if (s.root !== DEFAULT_STATE.root) p.set("root", encodeNote(s.root));
  if (s.mode !== DEFAULT_STATE.mode) p.set("mode", slugify(s.mode));
  if (s.mix && s.mix !== s.mode) p.set("mix", slugify(s.mix));

  // Built-in presets get a readable name; anything else (custom or saved) spells out the strings
  const key = s.strings.join(" ");
  const preset = Object.keys(TUNINGS).find((t) => TUNINGS[t].join(" ") === key);
  if (preset && preset !== "Standard") p.set("tuning", slugify(preset));
  else if (!preset) p.set("strings", s.strings.map(encodeNote).join("-"));

  const off = s.off.map((hidden, i) => (hidden ? 6 - i : 0)).filter(Boolean).sort();
  if (off.length) p.set("off", off.join(","));

  if (s.frets !== DEFAULT_FRETS) p.set("frets", String(s.frets));
  if (s.from !== 0) p.set("from", String(s.from));
  if (s.to !== s.frets) p.set("to", String(s.to));
  if (s.labels !== "names") p.set("labels", s.labels);
  if (s.shape) p.set("shape", SHAPE_SLUGS[s.shape]);
  if (isBluesBox(s.shape) && s.boxFret != null) p.set("boxfret", String(s.boxFret));

  // URLSearchParams encodes "," as %2C; keep it readable
  return p.toString().replace(/%2C/g, ",");
}
