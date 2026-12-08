import { useEffect, useMemo, useState } from "react";
import { MODES, buildScale, combineScales, parseNote, pretty } from "./lib/music";
import { CUSTOM, TUNINGS, loadSaved, matchTuning, persistSaved, tuningMidi, type Tuning } from "./lib/tunings";
import { clampRange, parseQuery, toQuery, type AppState } from "./lib/appState";
import { playSequence } from "./lib/audio";
import { Controls } from "./components/Controls";
import { Fretboard } from "./components/Fretboard";
import { Legend, ScaleSummary } from "./components/ScaleSummary";

// Scale playback and chip clicks start from the root in octave 3 (C3 = MIDI 48)
const ROOT_OCTAVE_BASE = 48;

export default function App() {
  const [state, setState] = useState<AppState>(() => parseQuery(window.location.search));
  const [saved, setSaved] = useState<Record<string, Tuning>>(loadSaved);
  const [copied, setCopied] = useState(false);

  const update = (patch: Partial<AppState>) => setState((s) => clampRange({ ...s, ...patch }));
  // A range that reached the last fret keeps following it when the fret count changes
  const setFrets = (frets: number) => setState((s) => clampRange({ ...s, frets, to: s.to === s.frets ? frets : s.to }));
  // Dragging one thumb past the other pushes it along
  const setFrom = (from: number) => setState((s) => clampRange({ ...s, from, to: Math.max(s.to, from) }));
  const setTo = (to: number) => setState((s) => clampRange({ ...s, to, from: Math.min(s.from, to) }));

  // Mirror state into the URL (replaceState: no history entry per slider tick)
  useEffect(() => {
    const q = toQuery(state);
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  }, [state]);

  // Back/forward to a different link restores that view
  useEffect(() => {
    const onPop = () => setState(parseQuery(window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const mixing = state.mix !== null && state.mix !== state.mode;
  const scale = useMemo(() => {
    const a = buildScale(state.root, MODES[state.mode]);
    return combineScales(a, mixing && state.mix ? buildScale(state.root, MODES[state.mix]) : []);
  }, [state.root, state.mode, state.mix, mixing]);

  const rootMidi = ROOT_OCTAVE_BASE + parseNote(state.root).pc;
  const tuningName = matchTuning(state.strings, saved) ?? CUSTOM;
  const title = `${pretty(state.root)} ${state.mode}${mixing ? ` + ${state.mix}` : ""}`;

  // Up one octave, then back down
  const playScale = () => {
    const up = [...scale.map((n) => rootMidi + n.iv), rootMidi + 12];
    playSequence([...up, ...up.slice(0, -1).reverse()]);
  };

  const saveTuning = () => {
    const suggested = saved[tuningName] ? tuningName : state.strings.map(pretty).join(" ");
    const name = window.prompt("Name this tuning:", suggested)?.trim();
    if (!name) return;
    if (TUNINGS[name] || name === CUSTOM) {
      window.alert(`"${name}" is a built-in tuning name. Pick a different name.`);
      return;
    }
    if (saved[name] && !window.confirm(`Overwrite saved tuning "${name}"?`)) return;
    const next = { ...saved, [name]: state.strings };
    setSaved(next);
    persistSaved(next);
  };

  const deleteTuning = () => {
    if (!saved[tuningName] || !window.confirm(`Delete saved tuning "${tuningName}"?`)) return;
    const { [tuningName]: _removed, ...rest } = saved;
    setSaved(rest);
    persistSaved(rest);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  // The board draws high string on top; state is low → high
  const lowToHighMidi = tuningMidi(state.strings);

  return (
    <>
      <h1>Fretboard Scale Visualizer</h1>

      <Controls
        state={state} update={update} setFrets={setFrets} setFrom={setFrom} setTo={setTo}
        saved={saved} tuningName={tuningName} onSaveTuning={saveTuning} onDeleteTuning={deleteTuning}
      />

      <div className="summary-row">
        <button type="button" onClick={playScale}>▶ Play scale</button>
        <ScaleSummary title={title} scale={scale} mixing={mixing} rootMidi={rootMidi} modeName={state.mode} mixName={state.mix} />
        <button type="button" className="copy-link" onClick={copyLink}>{copied ? "✓ Copied" : "🔗 Copy link"}</button>
      </div>
      <Legend mixing={mixing} modeName={state.mode} mixName={state.mix} />

      <div className="board-wrap">
        <Fretboard
          stringNames={[...state.strings].reverse()}
          tuningMidi={[...lowToHighMidi].reverse()}
          enabled={state.off.map((hidden) => !hidden).reverse()}
          scale={scale}
          mixing={mixing}
          labelMode={state.labels}
          frets={state.frets}
          from={state.from}
          to={state.to}
          onToggleString={(top) => update({ off: state.off.map((v, i) => (i === 5 - top ? !v : v)) })}
        />
      </div>
    </>
  );
}
