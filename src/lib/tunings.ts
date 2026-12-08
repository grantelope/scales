// Built-in tuning presets plus user-saved tunings in localStorage.
import { NOTE_NAMES, parseNote, type NoteName } from "./music";

/** Six strings, low → high. */
export type Tuning = NoteName[];

export const TUNINGS: Record<string, Tuning> = {
  "Standard":                ["E", "A", "D", "G", "B", "E"],
  "Drop D":                  ["D", "A", "D", "G", "B", "E"],
  "Drop C#":                 ["C#", "G#", "C#", "F#", "A#", "D#"],
  "Drop C":                  ["C", "G", "C", "F", "A", "D"],
  "Drop B":                  ["B", "F#", "B", "E", "G#", "C#"],
  "Half step down (E♭)":     ["Eb", "Ab", "Db", "Gb", "Bb", "Eb"],
  "D standard":              ["D", "G", "C", "F", "A", "D"],
  "C# standard":             ["C#", "F#", "B", "E", "G#", "C#"],
  "DADGAD":                  ["D", "A", "D", "G", "A", "D"],
  "Open G":                  ["D", "G", "D", "G", "B", "D"],
  "Open D":                  ["D", "A", "D", "F#", "A", "D"],
  "Open E":                  ["E", "B", "E", "G#", "B", "E"],
  "Open C":                  ["C", "G", "C", "G", "C", "E"],
};

export const CUSTOM = "Custom";

// Standard tuning as MIDI numbers, low → high (E2 A2 D3 G3 B3 E4)
const STANDARD_MIDI = [40, 45, 50, 55, 59, 64];

/**
 * Tunings only store note names, so pick each string's octave as the one closest
 * to that string in standard tuning (e.g. Drop B's low string → B1, not B2).
 */
export function tuningMidi(t: Tuning): number[] {
  return t.map((name, i) => {
    const ref = STANDARD_MIDI[i];
    const pc = parseNote(name).pc;
    let diff = (pc - (ref % 12) + 12) % 12;  // 0..11 semitones up from ref
    if (diff >= 6) diff -= 12;              // prefer going down on ties
    return ref + diff;
  });
}

const STORAGE_KEY = "fretboard.savedTunings";

const isTuning = (v: unknown): v is Tuning =>
  Array.isArray(v) && v.length === 6 && v.every((n) => (NOTE_NAMES as readonly string[]).includes(n));

/** Load saved tunings, dropping anything malformed. */
export function loadSaved(): Record<string, Tuning> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (typeof raw !== "object" || raw === null) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => isTuning(v))) as Record<string, Tuning>;
  } catch {
    return {};
  }
}

export function persistSaved(saved: Record<string, Tuning>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
}

/** Name of the preset or saved tuning these strings match, if any. Presets win. */
export function matchTuning(strings: Tuning, saved: Record<string, Tuning>): string | undefined {
  const key = strings.join(" ");
  return [...Object.keys(TUNINGS), ...Object.keys(saved)]
    .find((name) => (TUNINGS[name] ?? saved[name]).join(" ") === key);
}
