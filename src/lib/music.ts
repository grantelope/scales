// Scale theory: note spelling, modes, and combining scales. No DOM access.

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
type Letter = (typeof LETTERS)[number];

const NATURAL_PC: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export const ROOTS = ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "Ab", "A", "Bb", "B"] as const;
export type Root = (typeof ROOTS)[number];

/** URL-friendly id: "Drop C#" → "drop-cs", "Ionian (Major)" → "ionian-major". */
export const slugify = (s: string): string =>
  s.toLowerCase().replace(/[#♯]/g, "s").replace(/♭/g, "b").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** All spellings offered in the per-string tuning selects. */
export const NOTE_NAMES = [
  "C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B",
] as const;
export type NoteName = (typeof NOTE_NAMES)[number];

/** Semitones above the root; deg = which degree (1–7) each note is, for spelling + labels. */
export interface ScaleDef {
  iv: readonly number[];
  deg: readonly number[];
}

const SEVEN = [1, 2, 3, 4, 5, 6, 7] as const;

export const MODES = {
  "Ionian (Major)":   { iv: [0, 2, 4, 5, 7, 9, 11], deg: SEVEN },
  "Dorian":           { iv: [0, 2, 3, 5, 7, 9, 10], deg: SEVEN },
  "Phrygian":         { iv: [0, 1, 3, 5, 7, 8, 10], deg: SEVEN },
  "Lydian":           { iv: [0, 2, 4, 6, 7, 9, 11], deg: SEVEN },
  "Mixolydian":       { iv: [0, 2, 4, 5, 7, 9, 10], deg: SEVEN },
  "Aeolian (Minor)":  { iv: [0, 2, 3, 5, 7, 8, 10], deg: SEVEN },
  "Locrian":          { iv: [0, 1, 3, 5, 6, 8, 10], deg: SEVEN },
  "Major Pentatonic": { iv: [0, 2, 4, 7, 9],        deg: [1, 2, 3, 5, 6] },
  "Minor Pentatonic": { iv: [0, 3, 5, 7, 10],       deg: [1, 3, 4, 5, 7] },
  // Blues = pentatonic + one "blue note": ♭5 in minor, ♭3 in major
  "Minor Blues":      { iv: [0, 3, 5, 6, 7, 10],    deg: [1, 3, 4, 5, 5, 7] },
  "Major Blues":      { iv: [0, 2, 3, 4, 7, 9],     deg: [1, 2, 3, 3, 5, 6] },
  // 8-note symmetric scales: one degree appears twice (e.g. ♭6 and 6)
  "Whole-Half Diminished": { iv: [0, 2, 3, 5, 6, 8, 9, 11], deg: [1, 2, 3, 4, 5, 6, 6, 7] },
  "Half-Whole Diminished": { iv: [0, 1, 3, 4, 6, 7, 9, 10], deg: [1, 2, 3, 3, 4, 5, 6, 7] },
} as const satisfies Record<string, ScaleDef>;
export type ModeName = keyof typeof MODES;
export const MODE_NAMES = Object.keys(MODES) as ModeName[];

const MAJOR = [0, 2, 4, 5, 7, 9, 11];

const ACC_SYMBOL: Record<number, string> = { [-2]: "𝄫", [-1]: "♭", 0: "", 1: "♯", 2: "𝄪" };

export interface ScaleNote {
  pc: number;       // pitch class 0–11
  iv: number;       // semitones above root
  name: string;     // spelled note, e.g. "B♭"
  degree: string;   // e.g. "♭3"
  isRoot: boolean;
}

export interface MixedNote extends ScaleNote {
  inA: boolean;
  inB: boolean;
}

export type NoteKind = "root" | "both" | "a" | "b";

/** Swap ASCII accidentals for symbols: "Bb" → "B♭". */
export const pretty = (s: string): string => s.replace("#", "♯").replace("b", "♭");

export function parseNote(name: string): { letterIdx: number; pc: number } {
  const letter = name[0] as Letter;
  const accStr = name.slice(1);
  const acc = accStr === "#" ? 1 : accStr === "b" ? -1 : 0;
  return { letterIdx: LETTERS.indexOf(letter), pc: (NATURAL_PC[letter] + acc + 12) % 12 };
}

/** Degree N uses the letter N-1 steps above the root (so F major gets B♭, not A♯). */
export function buildScale(rootName: string, { iv: intervals, deg }: ScaleDef): ScaleNote[] {
  const root = parseNote(rootName);
  return intervals.map((iv, i) => {
    const d = deg[i] - 1;
    const letter = LETTERS[(root.letterIdx + d) % 7];
    const pc = (root.pc + iv) % 12;
    let diff = (pc - NATURAL_PC[letter] + 12) % 12;
    if (diff > 6) diff -= 12;
    const degDiff = iv - MAJOR[d];
    const degree = (degDiff < 0 ? "♭".repeat(-degDiff) : "♯".repeat(degDiff)) + deg[i];
    return { pc, iv, name: letter + ACC_SYMBOL[diff], degree, isRoot: i === 0 };
  });
}

/**
 * Union of two same-root scales; each note records which scale(s) it's in.
 * If both scales share a pitch, the first scale's spelling wins.
 */
export function combineScales(a: ScaleNote[], b: ScaleNote[]): MixedNote[] {
  const byPc = new Map<number, MixedNote>();
  a.forEach((n) => byPc.set(n.pc, { ...n, inA: true, inB: false }));
  b.forEach((n) => {
    const existing = byPc.get(n.pc);
    if (existing) existing.inB = true;
    else byPc.set(n.pc, { ...n, inA: false, inB: true });
  });
  return [...byPc.values()].sort((x, y) => x.iv - y.iv);
}

export function noteKind(n: MixedNote, mixing: boolean): NoteKind {
  if (n.isRoot) return "root";
  if (!mixing || (n.inA && n.inB)) return "both";
  return n.inA ? "a" : "b";
}
