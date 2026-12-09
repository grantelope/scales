// Scale title, clickable note chips, and the color legend when mixing.
import type { ReactNode } from "react";
import { noteKind, type MixedNote } from "../lib/music";
import { TONE_FILL } from "../lib/dots";
import type { Tone } from "../lib/boxes";
import { playMidi } from "../lib/audio";

export interface ScaleSummaryProps {
  title: string;
  scale: MixedNote[];
  mixing: boolean;
  rootMidi: number;
  modeName: string;
  mixName: string | null;
}

export function ScaleSummary({ title, scale, mixing, rootMidi }: ScaleSummaryProps) {
  return (
    <div className="summary">
      <strong>{title}</strong>
      <span className="notes">
        {scale.map((n) => {
          const kind = noteKind(n, mixing);
          const cls = kind === "root" ? " root" : mixing ? ` ${kind}` : "";
          return (
            <span
              key={n.pc} className={`chip playable${cls}`} title={n.degree}
              onClick={() => playMidi(rootMidi + n.iv)}
            >{n.name}</span>
          );
        })}
      </span>
    </div>
  );
}

export interface LegendProps {
  view: "scale" | "rock" | "box";
  mixing: boolean;
  modeName: string;
  mixName: string | null;
  ghosts: boolean;              // Rock Box: faded 4 and 7 shown
  tones: Tone[];                // blues box color tones present
  optional: boolean;            // blues box has optional notes
  note?: string;                // extra hint (e.g. "doesn't fit")
}

const TONE_LABEL: Record<Tone, string> = { maj3: "♮3", min3: "♭3", b5: "♭5" };

const Swatch = ({ color, ring, children }: { color: string; ring?: boolean; children: ReactNode }) => (
  <span><i style={{ background: color, boxShadow: ring ? "0 0 0 2px #fff inset" : undefined }} />{children}</span>
);

export function Legend(p: LegendProps) {
  const items: ReactNode[] = [];
  if (p.view === "rock") {
    items.push(
      <Swatch key="s" color="var(--rock-short)">Short box: 3 notes per string</Swatch>,
      <Swatch key="l" color="var(--rock-long)">Long box: 4 notes per string</Swatch>,
      <Swatch key="r" color="#555" ring>Root</Swatch>,
    );
    if (p.ghosts) items.push(<span key="g" className="muted">Faded = box notes the pentatonic skips</span>);
  } else if (p.view === "box") {
    items.push(<Swatch key="r" color="var(--root)">Root</Swatch>, <Swatch key="n" color="var(--note)">Box notes</Swatch>);
    p.tones.forEach((t) => items.push(<Swatch key={t} color={TONE_FILL[t]}>{TONE_LABEL[t]} color tone</Swatch>));
    if (p.optional) items.push(<span key="o" className="muted">Dashed = optional</span>);
  } else if (p.mixing) {
    items.push(
      <Swatch key="r" color="var(--root)">Root</Swatch>,
      <Swatch key="b" color="var(--note)">In both</Swatch>,
      <Swatch key="a" color="var(--only-a)">Only {p.modeName}</Swatch>,
      <Swatch key="m" color="var(--only-b)">Only {p.mixName}</Swatch>,
    );
  }
  if (p.note) items.push(<span key="note" className="warn">{p.note}</span>);
  return items.length ? <div className="legend">{items}</div> : null;
}
