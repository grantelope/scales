// Scale title, clickable note chips, and the color legend when mixing.
import { noteKind, type MixedNote } from "../lib/music";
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

export function Legend({ mixing, modeName, mixName }: Pick<ScaleSummaryProps, "mixing" | "modeName" | "mixName">) {
  if (!mixing) return null;
  return (
    <div className="legend">
      <span><i style={{ background: "var(--root)" }} />Root</span>
      <span><i style={{ background: "var(--note)" }} />In both</span>
      <span><i style={{ background: "var(--only-a)" }} />Only {modeName}</span>
      <span><i style={{ background: "var(--only-b)" }} />Only {mixName}</span>
    </div>
  );
}
