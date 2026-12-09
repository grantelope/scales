// Turns the current view (plain scale, Rock Box overlay, or a blues box) into dots for the fretboard.
import { buildScale, noteKind, type MixedNote, type NoteKind, type Root, type ScaleNote } from "./music";
import { BOXES, boxNoteFret, type BoxName, type Tone } from "./boxes";
import { parentDegree, rockKind, type RockKind } from "./rockbox";

export interface Dot {
  string: number;        // guitar numbering, 1 = high
  fret: number;
  midi: number;
  note: ScaleNote;
  fill: string;
  text: string;
  ring?: boolean;        // white outline (root in Rock Box view)
  ghost?: boolean;       // faded reference note (pentatonic 4 and 7 in Rock Box view)
  optional?: boolean;    // dashed outline (parenthesized notes in blues boxes)
}

const DARK = "#0b1620";

const KIND_FILL: Record<NoteKind, string> = {
  root: "var(--root)", both: "var(--note)", a: "var(--only-a)", b: "var(--only-b)",
};
const ROCK_FILL: Record<RockKind, string> = { short: "var(--rock-short)", long: "var(--rock-long)" };
export const TONE_FILL: Record<Tone, string> = { maj3: "var(--tone-maj3)", min3: "var(--tone-min3)", b5: "var(--tone-b5)" };

const open = (lowToHighMidi: number[], s: number): number => lowToHighMidi[6 - s];
const strings = [1, 2, 3, 4, 5, 6];

/** Plain scale (optionally two mixed scales): every matching note in from…to. */
export function scaleDots(scale: MixedNote[], mixing: boolean, lowToHighMidi: number[], from: number, to: number): Dot[] {
  const byPc = new Map(scale.map((n) => [n.pc, n]));
  const dots: Dot[] = [];
  for (const s of strings) {
    for (let f = from; f <= to; f++) {
      const midi = open(lowToHighMidi, s) + f;
      const note = byPc.get(midi % 12);
      if (!note) continue;
      const kind = noteKind(note, mixing);
      dots.push({ string: s, fret: f, midi, note, fill: KIND_FILL[kind], text: kind === "root" ? "#fff" : DARK });
    }
  }
  return dots;
}

/**
 * Rock Box view: scale notes colored by box (short = red, long = blue), root ringed.
 * Parent-major notes missing from the scale (4 and 7 for pentatonics) show as ghosts.
 */
export function rockDots(
  root: Root, scale: ScaleNote[], parentPc: number, lowToHighMidi: number[], from: number, to: number,
): Dot[] {
  const byPc = new Map(scale.map((n) => [n.pc, n]));
  const chromatic = chromaticFrom(root);
  const dots: Dot[] = [];
  for (const s of strings) {
    for (let f = from; f <= to; f++) {
      const midi = open(lowToHighMidi, s) + f;
      const pc = midi % 12;
      const degree = parentDegree(pc, parentPc);
      if (degree === null) continue;                       // not in the parent major
      const kind = rockKind(s, degree, lowToHighMidi);
      const note = byPc.get(pc);
      const fill = kind ? ROCK_FILL[kind] : "var(--note)";
      if (note) {
        dots.push({ string: s, fret: f, midi, note, fill, text: DARK, ring: note.isRoot });
      } else if (kind) {
        // Ghost note, spelled and labeled relative to the selected root (A minor pent → F = ♭6, B = 2)
        const ghost = chromatic.find((n) => n.pc === pc);
        if (ghost) dots.push({ string: s, fret: f, midi, note: ghost, fill, text: DARK, ghost: true });
      }
    }
  }
  return dots;
}

/** All 12 notes from the root, named the usual way (♭2 2 ♭3 3 4 ♭5 5 ♭6 6 ♭7 7). */
const chromaticFrom = (root: Root): ScaleNote[] =>
  buildScale(root, { iv: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], deg: [1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7] });

export interface BoxView {
  dots: Dot[];
  window: [number, number];   // lowest…highest fret used
}

/** A blues box placed with its string-4 root at rootFret. */
export function boxDots(boxName: BoxName, root: Root, rootFret: number, lowToHighMidi: number[], frets: number): BoxView {
  const box = BOXES[boxName];
  const spelled = buildScale(root, box.scale);
  const rootMidi = open(lowToHighMidi, 4) + rootFret;
  const dots: Dot[] = [];
  for (const nt of box.notes) {
    const fret = boxNoteFret(nt, rootFret, lowToHighMidi);
    if (fret < 0 || fret > frets) continue;
    const midi = open(lowToHighMidi, nt.string) + fret;
    const iv = (((midi - rootMidi) % 12) + 12) % 12;
    const note = spelled.find((n) => n.iv === iv);
    if (!note) continue;
    const fill = note.isRoot ? "var(--root)" : nt.tone ? TONE_FILL[nt.tone] : "var(--note)";
    dots.push({ string: nt.string, fret, midi, note, fill, text: note.isRoot ? "#fff" : DARK, optional: nt.optional });
  }
  const frs = dots.map((d) => d.fret);
  return { dots, window: frs.length ? [Math.min(...frs), Math.max(...frs)] : [0, 0] };
}
