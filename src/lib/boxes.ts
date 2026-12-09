// Blues box shapes. Albert King and BB King #1/#2 are transcribed from Creative Guitar Studio's
// "Blues Box Shape Checklist" (https://creativeguitarstudio.blogspot.com/2020/04/blues-box-shape-checklist-solo-in.html);
// "House of Blues" is Guitar4you's Albert King variant (♭5 instead of the major 3rd, top 3 strings).
//
// Each note is stored as a fret offset from the root on the 4th string, in standard tuning.
// In G that root is the 5th fret, so offset +3 on string 2 = B string fret 8 = G.
import type { ScaleDef } from "./music";

/** Color tones highlighted in BB King box #2 (red = ♮3, green = ♭3, blue = ♭5 in the article). */
export type Tone = "maj3" | "min3" | "b5";

export interface BoxNote {
  string: number;      // guitar numbering: 1 = high E … 6 = low E
  offset: number;      // frets from the root on string 4 (standard tuning)
  optional?: boolean;  // shown in parentheses in the diagram
  tone?: Tone;
}

export interface BoxShape {
  scale: ScaleDef;     // the shape's notes as scale degrees (for spelling + labels)
  notes: BoxNote[];
}

export const ROOT_STRING = 4;

const n = (string: number, offset: number, extra: Partial<BoxNote> = {}): BoxNote => ({ string, offset, ...extra });

export const BOXES = {
  // Minor pentatonic + major 3rd. Degrees 1 ♭3 3 4 5 ♭7.
  "Albert King": {
    scale: { iv: [0, 3, 4, 5, 7, 10], deg: [1, 3, 3, 4, 5, 7] },
    notes: [
      n(1, 1), n(1, 2), n(1, 3),
      n(2, 1), n(2, 3),
      n(3, -2, { optional: true }), n(3, -1), n(3, 0), n(3, 2),
      n(4, -2, { optional: true }), n(4, 0), n(4, 3),
    ],
  },
  // Minor blues on the top 3 strings. Degrees 1 ♭3 4 ♭5 5 ♭7.
  "House of Blues": {
    scale: { iv: [0, 3, 5, 6, 7, 10], deg: [1, 3, 4, 5, 5, 7] },
    notes: [
      n(1, 1), n(1, 3), n(1, 4, { tone: "b5" }),
      n(2, 1), n(2, 3),
      n(3, 2),
    ],
  },
  // "Neither major nor minor". Degrees 1 2 4 5 6.
  "BB King #1": {
    scale: { iv: [0, 2, 5, 7, 9], deg: [1, 2, 4, 5, 6] },
    notes: [
      n(1, 3), n(1, 5),
      n(2, 3), n(2, 5),
      n(3, 0), n(3, 2), n(3, 4),
      n(4, 0), n(4, 2),
    ],
  },
  // BB #1 plus color tones ♮3, ♭3, ♭5.
  "BB King #2": {
    scale: { iv: [0, 2, 3, 4, 5, 6, 7, 9], deg: [1, 2, 3, 3, 4, 5, 5, 6] },
    notes: [
      n(1, 2, { tone: "maj3" }), n(1, 3), n(1, 4, { tone: "b5" }), n(1, 5),
      n(2, 3), n(2, 5), n(2, 6, { tone: "min3" }),
      n(3, -1, { tone: "maj3" }), n(3, 0), n(3, 1, { tone: "b5" }), n(3, 2), n(3, 4),
      n(4, 0), n(4, 2), n(4, 3, { tone: "min3" }),
    ],
  },
} as const satisfies Record<string, BoxShape>;

export type BoxName = keyof typeof BOXES;
export const BOX_NAMES = Object.keys(BOXES) as BoxName[];

// Standard tuning MIDI by guitar string number (index 0 unused)
const STD = [0, 64, 59, 55, 50, 45, 40];

/** Open-string MIDI by guitar string number, from a low → high tuning. */
const openByString = (lowToHighMidi: number[]) => (s: number): number => lowToHighMidi[6 - s];

/**
 * Fret for a box note when the box root (string 4) is at rootFret.
 * Keeps the exact pitch from standard tuning, so the shape adapts to any tuning
 * (uniformly lowered tunings like C♯ standard keep the identical shape).
 */
export function boxNoteFret(note: BoxNote, rootFret: number, lowToHighMidi: number[]): number {
  const open = openByString(lowToHighMidi);
  const stdGap = STD[note.string] - STD[ROOT_STRING];
  const actualGap = open(note.string) - open(ROOT_STRING);
  return rootFret + note.offset + stdGap - actualGap;
}

export interface BoxPlacement {
  positions: number[];   // root frets on string 4 where the whole box fits
  partial: boolean;      // true = nothing fits; positions holds the best partial fit
}

/** Where on the neck this box can sit for a root, tuning and fret count. */
export function boxPlacement(box: BoxShape, rootPc: number, lowToHighMidi: number[], frets: number): BoxPlacement {
  const open4 = openByString(lowToHighMidi)(ROOT_STRING);
  const first = (((rootPc - open4) % 12) + 12) % 12;
  const candidates = [first, first + 12, first + 24].filter((r) => r <= frets);
  const fits = (r: number) => box.notes.every((nt) => {
    const f = boxNoteFret(nt, r, lowToHighMidi);
    return f >= 0 && f <= frets;
  });
  const positions = candidates.filter(fits);
  return positions.length ? { positions, partial: false } : { positions: candidates.slice(0, 1), partial: true };
}
