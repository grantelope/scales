// "Rock Box" / X system (David W Johnson): two repeating box shapes that tile the major scale.
//
// Strings are grouped into pairs a perfect 4th apart: 6+5, 4+3, 2+1 (skipping the G–B 3rd).
// Along each pair the parent major scale's degrees alternate between:
//   short box: lower string 3 4 5,   upper string 6 7 1    (frets f … f+3)
//   long box:  lower string 6 7 1 2, upper string 2 3 4 5  (frets f … f+5)
// Pentatonic scales use the same boxes and skip degrees 4 and 7.
import type { ModeName } from "./music";

export type RockKind = "short" | "long";

const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Which degree of its parent major scale each supported mode starts on. */
const PARENT_DEGREE: Partial<Record<ModeName, number>> = {
  "Ionian (Major)": 1, "Dorian": 2, "Phrygian": 3, "Lydian": 4,
  "Mixolydian": 5, "Aeolian (Minor)": 6, "Locrian": 7,
  "Major Pentatonic": 1, "Minor Pentatonic": 6,
};

export const supportsRockBox = (mode: ModeName): boolean => PARENT_DEGREE[mode] !== undefined;

/** Pitch class of the parent major scale's tonic (e.g. A Aeolian → C), or null if unsupported. */
export function parentMajorPc(mode: ModeName, rootPc: number): number | null {
  const d = PARENT_DEGREE[mode];
  return d === undefined ? null : (((rootPc - MAJOR[d - 1]) % 12) + 12) % 12;
}

/** Degree 1–7 of a pitch class in the major scale on parentPc, or null if not in it. */
export function parentDegree(pc: number, parentPc: number): number | null {
  const i = MAJOR.indexOf((((pc - parentPc) % 12) + 12) % 12);
  return i === -1 ? null : i + 1;
}

// String pairs in guitar numbering: [lower (thicker), upper]
const PAIRS: [number, number][] = [[6, 5], [4, 3], [2, 1]];
const LOWER_SHORT = new Set([3, 4, 5]);
const UPPER_SHORT = new Set([6, 7, 1]);

/** Open MIDI by guitar string number, from a low → high tuning. */
const openOf = (lowToHighMidi: number[], s: number): number => lowToHighMidi[6 - s];

/** Pairs whose strings are a perfect 4th apart (all of them in standard-type tunings). */
export function validPairs(lowToHighMidi: number[]): [number, number][] {
  return PAIRS.filter(([lo, up]) => openOf(lowToHighMidi, up) - openOf(lowToHighMidi, lo) === 5);
}

/** Box membership for a note, or null when its string's pair isn't a 4th apart. */
export function rockKind(stringNum: number, degree: number, lowToHighMidi: number[]): RockKind | null {
  const pair = validPairs(lowToHighMidi).find(([lo, up]) => lo === stringNum || up === stringNum);
  if (!pair) return null;
  const isLower = pair[0] === stringNum;
  return (isLower ? LOWER_SHORT : UPPER_SHORT).has(degree) ? "short" : "long";
}

export interface RockRect {
  lower: number;   // guitar string number
  upper: number;
  f1: number;      // may be < 0 or > frets; the renderer clips
  f2: number;
  kind: RockKind;
}

/** Every box rectangle that touches frets 0…frets. */
export function rockRects(parentPc: number, lowToHighMidi: number[], frets: number): RockRect[] {
  const rects: RockRect[] = [];
  for (const [lower, upper] of validPairs(lowToHighMidi)) {
    const open = openOf(lowToHighMidi, lower);
    for (let f = -5; f <= frets; f++) {
      const d = parentDegree(open + f, parentPc);
      // A box starts on the lower string's 3 (short) or 6 (long)
      if (d === 3) rects.push({ lower, upper, f1: f, f2: f + 3, kind: "short" });
      if (d === 6) rects.push({ lower, upper, f1: f, f2: f + 5, kind: "long" });
    }
  }
  return rects.filter((r) => r.f2 >= 0 && r.f1 <= frets);
}
