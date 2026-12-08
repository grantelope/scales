// SVG fretboard. High string on top, like tab.
import { noteKind, pretty, type MixedNote, type NoteKind } from "../lib/music";
import type { LabelMode } from "../lib/appState";
import { playMidi } from "../lib/audio";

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
const BOARD_H = BOTTOM - TOP + 28;

const stringY = (s: number): number => TOP + s * STRING_GAP;

const KIND_COLOR: Record<NoteKind, string> = {
  root: "var(--root)",
  both: "var(--note)",
  a: "var(--only-a)",
  b: "var(--only-b)",
};

/** Horizontal layout for a fret count; the last fret always lands on the board edge. */
function geometry(frets: number) {
  // Real fret spacing: each fret is ~5.6% shorter than the one before
  const scaleLen = BOARD_W / (1 - Math.pow(2, -frets / 12));
  const fretX = (n: number): number => NUT_X + scaleLen * (1 - Math.pow(2, -n / 12));
  const noteX = (n: number): number => (n === 0 ? LABEL_W + OPEN_COL / 2 : (fretX(n - 1) + fretX(n)) / 2);
  // High frets get narrow; shrink dots so they don't touch the fret wires
  const dotR = (n: number): number => (n === 0 ? DOT_R : Math.min(DOT_R, (fretX(n) - fretX(n - 1)) / 2 - 2));
  return { fretX, noteX, dotR };
}

const range0 = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

export interface FretboardProps {
  stringNames: string[];   // top-to-bottom
  tuningMidi: number[];    // top-to-bottom
  enabled: boolean[];      // top-to-bottom
  scale: MixedNote[];
  mixing: boolean;
  labelMode: LabelMode;
  frets: number;
  from: number;
  to: number;
  onToggleString: (topIndex: number) => void;
}

export function Fretboard(props: FretboardProps) {
  const { stringNames, tuningMidi, enabled, scale, mixing, labelMode, frets, from, to, onToggleString } = props;
  const { fretX, noteX, dotR } = geometry(frets);
  const byPc = new Map(scale.map((n) => [n.pc, n]));
  const midY = (TOP + BOTTOM) / 2;

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} xmlns="http://www.w3.org/2000/svg">
      {/* Wood */}
      <rect x={NUT_X} y={TOP - 14} width={BOARD_W} height={BOARD_H} fill="var(--wood)" rx={3} />

      {/* Inlays within the drawn frets */}
      {SINGLE_INLAYS.filter((f) => f <= frets).map((f) => (
        <circle key={`i${f}`} cx={noteX(f)} cy={midY} r={7} fill="var(--inlay)" />
      ))}
      {DOUBLE_INLAYS.filter((f) => f <= frets).flatMap((f) =>
        [stringY(1) + STRING_GAP / 2, stringY(3) + STRING_GAP / 2].map((y) => (
          <circle key={`d${f}-${y}`} cx={noteX(f)} cy={y} r={7} fill="var(--inlay)" />
        )))}

      {/* Fret wires + numbers */}
      {range0(frets).map((i) => (
        <line key={`f${i}`} x1={fretX(i + 1)} y1={TOP - 14} x2={fretX(i + 1)} y2={BOTTOM + 14} stroke="var(--fret)" strokeWidth={2} />
      ))}
      {range0(frets + 1).map((f) => (
        <text key={`n${f}`} x={noteX(f)} y={BOTTOM + 38} fill="var(--muted)" fontSize={13} textAnchor="middle">{f}</text>
      ))}

      {/* Nut */}
      <rect x={NUT_X - 5} y={TOP - 14} width={7} height={BOARD_H} fill="#efe7d4" rx={1} />

      {/* Strings + clickable names; hidden strings fade and dash */}
      {stringNames.map((name, s) => {
        const on = enabled[s];
        return (
          <g key={`s${s}`}>
            <line
              x1={LABEL_W + 6} y1={stringY(s)} x2={NUT_X + BOARD_W} y2={stringY(s)}
              stroke="var(--string)" strokeWidth={1 + s * 0.45} opacity={on ? 1 : 0.25}
              strokeDasharray={on ? undefined : "4 6"}
            />
            <g className="playable" onClick={() => onToggleString(s)}>
              <title>{on ? "Click to hide this string" : "Click to show this string"}</title>
              <rect x={0} y={stringY(s) - 13} width={LABEL_W} height={26} fill="transparent" />
              <text
                x={LABEL_W / 2} y={stringY(s) + 5} fill="var(--muted)" fontSize={14} fontWeight={600}
                textAnchor="middle" opacity={on ? 1 : 0.35}
              >{pretty(name)}</text>
            </g>
          </g>
        );
      })}

      {/* Shade frets outside the note range. Fret n spans fretX(n-1)..fretX(n); fret 0 is left of the nut. */}
      {from > 0 && (
        <rect x={LABEL_W} y={TOP - 16} width={fretX(from - 1) - LABEL_W} height={BOARD_H + 4} fill="#000" opacity={0.5} />
      )}
      {to < frets && (
        <rect x={fretX(to)} y={TOP - 16} width={NUT_X + BOARD_W - fretX(to)} height={BOARD_H + 4} fill="#000" opacity={0.5} />
      )}

      {/* Notes */}
      {tuningMidi.flatMap((openMidi, s) => {
        if (!enabled[s]) return [];
        return range0(to - from + 1).map((i) => {
          const f = from + i;
          const midi = openMidi + f;
          const note = byPc.get(midi % 12);
          if (!note) return null;
          const kind = noteKind(note, mixing);
          const r = dotR(f);
          const label = labelMode === "degrees" ? note.degree : note.name;
          const fontSize = (label.length > 2 ? 10 : 13) * (r / DOT_R);
          return (
            <g key={`${s}-${f}`} className="playable" onClick={() => playMidi(midi)}>
              <circle cx={noteX(f)} cy={stringY(s)} r={r} fill={KIND_COLOR[kind]} stroke="#0008" strokeWidth={1} />
              <text
                x={noteX(f)} y={stringY(s) + fontSize * 0.35} textAnchor="middle"
                fontSize={fontSize} fontWeight={700} fill={kind === "root" ? "#fff" : "#0b1620"}
              >{label}</text>
            </g>
          );
        });
      })}
    </svg>
  );
}
