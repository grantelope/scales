// SVG fretboard. High string on top, like tab. Draws whatever dots/rectangles it's given.
import { pretty } from "../lib/music";
import type { LabelMode } from "../lib/appState";
import type { Dot } from "../lib/dots";
import type { RockRect } from "../lib/rockbox";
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

/** y for guitar string number (1 = high E, drawn on top). */
const stringY = (stringNum: number): number => TOP + (stringNum - 1) * STRING_GAP;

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
  stringNames: string[];   // by guitar string number - 1 (index 0 = high string)
  enabled: boolean[];      // same indexing
  frets: number;
  from: number;            // frets outside from…to are shaded
  to: number;
  dots: Dot[];
  rects: RockRect[];
  labelMode: LabelMode;
  onToggleString: (stringNum: number) => void;
}

export function Fretboard(props: FretboardProps) {
  const { stringNames, enabled, frets, from, to, dots, rects, labelMode, onToggleString } = props;
  const { fretX, noteX, dotR } = geometry(frets);
  const midY = (TOP + BOTTOM) / 2;
  const on = (s: number): boolean => enabled[s - 1];

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} xmlns="http://www.w3.org/2000/svg">
      {/* Wood */}
      <rect x={NUT_X} y={TOP - 14} width={BOARD_W} height={BOARD_H} fill="var(--wood)" rx={3} />

      {/* Inlays within the drawn frets */}
      {SINGLE_INLAYS.filter((f) => f <= frets).map((f) => (
        <circle key={`i${f}`} cx={noteX(f)} cy={midY} r={7} fill="var(--inlay)" />
      ))}
      {DOUBLE_INLAYS.filter((f) => f <= frets).flatMap((f) =>
        [stringY(2) + STRING_GAP / 2, stringY(4) + STRING_GAP / 2].map((y) => (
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
      {stringNames.map((name, i) => {
        const s = i + 1;
        return (
          <g key={`s${s}`}>
            <line
              x1={LABEL_W + 6} y1={stringY(s)} x2={NUT_X + BOARD_W} y2={stringY(s)}
              stroke="var(--string)" strokeWidth={1 + i * 0.45} opacity={on(s) ? 1 : 0.25}
              strokeDasharray={on(s) ? undefined : "4 6"}
            />
            <g className="playable" onClick={() => onToggleString(s)}>
              <title>{on(s) ? "Click to hide this string" : "Click to show this string"}</title>
              <rect x={0} y={stringY(s) - 13} width={LABEL_W} height={26} fill="transparent" />
              <text
                x={LABEL_W / 2} y={stringY(s) + 5} fill="var(--muted)" fontSize={14} fontWeight={600}
                textAnchor="middle" opacity={on(s) ? 1 : 0.35}
              >{pretty(name)}</text>
            </g>
          </g>
        );
      })}

      {/* Shade frets outside from…to. Fret n spans fretX(n-1)..fretX(n); fret 0 is left of the nut. */}
      {from > 0 && (
        <rect x={LABEL_W} y={TOP - 16} width={fretX(from - 1) - LABEL_W} height={BOARD_H + 4} fill="#000" opacity={0.5} />
      )}
      {to < frets && (
        <rect x={fretX(to)} y={TOP - 16} width={NUT_X + BOARD_W - fretX(to)} height={BOARD_H + 4} fill="#000" opacity={0.5} />
      )}

      {/* Rock Box outlines, clipped to the visible range */}
      {rects.map((r) => {
        if (!on(r.lower) || !on(r.upper)) return null;
        const f1 = Math.max(r.f1, from);
        const f2 = Math.min(r.f2, to);
        if (f1 > f2) return null;
        const pad = 17;
        const x1 = noteX(f1) - (f1 === r.f1 ? pad : 0);
        const x2 = noteX(f2) + (f2 === r.f2 ? pad : 0);
        return (
          <rect
            key={`r${r.lower}-${r.f1}`} x={x1} y={stringY(r.upper) - pad} width={x2 - x1}
            height={stringY(r.lower) - stringY(r.upper) + pad * 2} rx={pad}
            fill={r.kind === "short" ? "var(--rock-short)" : "var(--rock-long)"} fillOpacity={0.16}
            stroke={r.kind === "short" ? "var(--rock-short)" : "var(--rock-long)"} strokeWidth={2.5}
          />
        );
      })}

      {/* Notes */}
      {dots.filter((d) => on(d.string)).map((d) => {
        const r = d.ghost ? dotR(d.fret) * 0.85 : dotR(d.fret);
        const label = labelMode === "degrees" ? d.note.degree : d.note.name;
        const fontSize = (label.length > 2 ? 10 : 13) * (r / DOT_R);
        return (
          <g
            key={`${d.string}-${d.fret}`} className="playable" onClick={() => playMidi(d.midi)}
            opacity={d.ghost ? 0.6 : d.optional ? 0.8 : 1}
          >
            <circle
              cx={noteX(d.fret)} cy={stringY(d.string)} r={r} fill={d.fill}
              stroke={d.ring || d.optional ? "#fff" : "#0008"}
              strokeWidth={d.ring ? 3 : d.optional ? 1.5 : 1}
              strokeDasharray={d.optional ? "3 3" : undefined}
            />
            <text
              x={noteX(d.fret)} y={stringY(d.string) + fontSize * 0.35} textAnchor="middle"
              fontSize={fontSize} fontWeight={700} fill={d.text}
            >{label}</text>
          </g>
        );
      })}
    </svg>
  );
}
