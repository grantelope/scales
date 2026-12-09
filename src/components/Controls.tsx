// The control panel: scale, tuning, strings, labels, frets, note range.
import { MODE_NAMES, NOTE_NAMES, ROOTS, pretty, type ModeName, type NoteName, type Root } from "../lib/music";
import { CUSTOM, TUNINGS, type Tuning } from "../lib/tunings";
import { MAX_FRETS, MIN_FRETS, ROCK_BOX, isBluesBox, type AppState, type LabelMode, type Shape } from "../lib/appState";
import { BOX_NAMES } from "../lib/boxes";

export interface ControlsProps {
  state: AppState;
  update: (patch: Partial<AppState>) => void;
  setFrets: (n: number) => void;
  setFrom: (n: number) => void;
  setTo: (n: number) => void;
  saved: Record<string, Tuning>;
  tuningName: string;            // preset/saved name, or CUSTOM
  onSaveTuning: () => void;
  onDeleteTuning: () => void;
  boxPositions: number[];        // blues box: root frets on string 4 that fit
  boxFret: number;               // blues box: effective position
}

export function Controls(props: ControlsProps) {
  const { state, update, setFrets, setFrom, setTo, saved, tuningName, onSaveTuning, onDeleteTuning, boxPositions, boxFret } = props;
  const bluesBox = isBluesBox(state.shape);
  const rockBox = state.shape === ROCK_BOX;
  const savedNames = Object.keys(saved).sort((a, b) => a.localeCompare(b));

  const pickTuning = (name: string) => {
    const t = TUNINGS[name] ?? saved[name];
    if (t) update({ strings: t });
  };
  const setString = (i: number, note: NoteName) =>
    update({ strings: state.strings.map((n, j) => (j === i ? note : n)) });
  const toggleString = (i: number) =>
    update({ off: state.off.map((v, j) => (j === i ? !v : v)) });

  return (
    <div className="controls">
      <label>Root
        <select value={state.root} onChange={(e) => update({ root: e.target.value as Root })}>
          {ROOTS.map((r) => <option key={r} value={r}>{pretty(r)}</option>)}
        </select>
      </label>

      <label>Mode
        <select value={state.mode} disabled={bluesBox} title={bluesBox ? "Blues boxes use their own notes" : undefined}
          onChange={(e) => update({ mode: e.target.value as ModeName })}>
          {MODE_NAMES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </label>

      <label>Mix with
        <select value={state.mix ?? ""} disabled={bluesBox || rockBox} title={bluesBox || rockBox ? "Not available with a shape" : undefined}
          onChange={(e) => update({ mix: (e.target.value || null) as ModeName | null })}>
          <option value="">None</option>
          {MODE_NAMES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </label>

      <label>Shape
        <select value={state.shape ?? ""} onChange={(e) => update({ shape: (e.target.value || null) as Shape | null, boxFret: null })}>
          <option value="">None</option>
          <optgroup label="Scale overlay">
            <option value={ROCK_BOX}>Rock Box (X system)</option>
          </optgroup>
          <optgroup label="Blues boxes">
            {BOX_NAMES.map((b) => <option key={b} value={b}>{b}</option>)}
          </optgroup>
        </select>
      </label>

      {bluesBox && (
        <label>Position
          <select value={boxFret} onChange={(e) => update({ boxFret: Number(e.target.value) })}>
            {boxPositions.map((r) => <option key={r} value={r}>4th-string root, fret {r}</option>)}
          </select>
        </label>
      )}

      <label>Tuning
        <select value={tuningName} onChange={(e) => pickTuning(e.target.value)}>
          <optgroup label="Presets">
            {Object.keys(TUNINGS).map((t) => <option key={t} value={t}>{t}</option>)}
          </optgroup>
          {savedNames.length > 0 && (
            <optgroup label="My tunings">
              {savedNames.map((t) => <option key={t} value={t}>{t}</option>)}
            </optgroup>
          )}
          <option value={CUSTOM}>{CUSTOM}</option>
        </select>
      </label>

      <label>Strings (low → high)
        <div className="strings">
          {state.strings.map((note, i) => (
            <div className="string-col" key={i}>
              <select value={note} onChange={(e) => setString(i, e.target.value as NoteName)}>
                {NOTE_NAMES.map((n) => <option key={n} value={n}>{pretty(n)}</option>)}
              </select>
              <input
                type="checkbox" title="Show this string"
                checked={!state.off[i]} onChange={() => toggleString(i)}
              />
            </div>
          ))}
        </div>
      </label>

      <div className="btns">
        <button type="button" onClick={onSaveTuning}>Save tuning</button>
        <button type="button" onClick={onDeleteTuning} disabled={!saved[tuningName]}>Delete</button>
      </div>

      <label>Labels
        <div className="toggle">
          {(["names", "degrees"] as LabelMode[]).map((m) => (
            <label key={m} style={{ display: "contents" }}>
              <input type="radio" name="labels" value={m} checked={state.labels === m} onChange={() => update({ labels: m })} />
              <span>{m === "names" ? "Note names" : "Degrees"}</span>
            </label>
          ))}
        </div>
      </label>

      <label><span>Frets: <output>{state.frets}</output></span>
        <input
          type="range" min={MIN_FRETS} max={MAX_FRETS} step={1}
          value={state.frets} onChange={(e) => setFrets(Number(e.target.value))}
        />
      </label>

      <div className="range-ctl" style={bluesBox ? { opacity: 0.4, pointerEvents: "none" } : undefined}>
        <span>Show notes on frets: <output>{state.from}–{state.to}</output>
          <button
            type="button" className="link"
            disabled={state.from === 0 && state.to === state.frets}
            onClick={() => update({ from: 0, to: state.frets })}
          >reset</button>
        </span>
        <label className="inline"><span className="lbl">from</span>
          <input type="range" min={0} max={state.frets} step={1} value={state.from} onChange={(e) => setFrom(Number(e.target.value))} />
        </label>
        <label className="inline"><span className="lbl">to</span>
          <input type="range" min={0} max={state.frets} step={1} value={state.to} onChange={(e) => setTo(Number(e.target.value))} />
        </label>
      </div>
    </div>
  );
}
