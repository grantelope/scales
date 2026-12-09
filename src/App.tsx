import { useEffect, useMemo, useState } from "react";
import { MODES, buildScale, combineScales, parseNote, pretty } from "./lib/music";
import { CUSTOM, TUNINGS, loadSaved, matchTuning, persistSaved, tuningMidi, type Tuning } from "./lib/tunings";
import { ROCK_BOX, clampRange, isBluesBox, parseQuery, toQuery, type AppState } from "./lib/appState";
import { BOXES, boxPlacement, type Tone } from "./lib/boxes";
import { parentMajorPc, rockRects, validPairs, type RockRect } from "./lib/rockbox";
import { boxDots, rockDots, scaleDots, type Dot } from "./lib/dots";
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

  const lowToHighMidi = tuningMidi(state.strings);
  const rootPc = parseNote(state.root).pc;
  const rootMidi = ROOT_OCTAVE_BASE + rootPc;
  const bluesBox = isBluesBox(state.shape) ? state.shape : null;
  const rockBox = state.shape === ROCK_BOX;
  const mixing = !state.shape && state.mix !== null && state.mix !== state.mode;

  const scale = useMemo(() => {
    const a = buildScale(state.root, MODES[state.mode]);
    return combineScales(a, mixing && state.mix ? buildScale(state.root, MODES[state.mix]) : []);
  }, [state.root, state.mode, state.mix, mixing]);

  // ---------- Blues box placement ----------
  const placement = bluesBox ? boxPlacement(BOXES[bluesBox], rootPc, lowToHighMidi, state.frets) : null;
  const positions = placement?.positions ?? [];
  const boxFret = state.boxFret != null && positions.includes(state.boxFret) ? state.boxFret : (positions[0] ?? 0);
  const positionsKey = positions.join(",");
  useEffect(() => {
    // A chosen position that no longer fits (key/tuning/frets changed) falls back to the default
    if (state.boxFret != null && !positionsKey.split(",").includes(String(state.boxFret))) update({ boxFret: null });
  }, [positionsKey, state.boxFret]);

  // ---------- Build the view ----------
  const parentPc = rockBox ? parentMajorPc(state.mode, rootPc) : null;
  let dots: Dot[];
  let rects: RockRect[] = [];
  let chips = scale;
  let shade: [number, number] = [state.from, state.to];
  let hint: string | undefined;
  let view: "scale" | "rock" | "box" = "scale";
  let title = `${pretty(state.root)} ${state.mode}${mixing ? ` + ${state.mix}` : ""}`;

  if (bluesBox) {
    view = "box";
    const v = boxDots(bluesBox, state.root, boxFret, lowToHighMidi, state.frets);
    dots = v.dots;
    shade = v.window;
    chips = combineScales(buildScale(state.root, BOXES[bluesBox].scale), []);
    title = `${pretty(state.root)} — ${bluesBox} box`;
    if (placement?.partial) hint = "This box doesn't fully fit here; add frets or pick another key.";
  } else if (rockBox && parentPc !== null) {
    view = "rock";
    dots = rockDots(state.root, scale, parentPc, lowToHighMidi, state.from, state.to);
    rects = rockRects(parentPc, lowToHighMidi, state.frets);
    title += " — Rock Box";
    if (validPairs(lowToHighMidi).length < 3) hint = "Rock Box skips string pairs that aren't a 4th apart in this tuning.";
  } else {
    dots = scaleDots(scale, mixing, lowToHighMidi, state.from, state.to);
    if (rockBox) hint = "Rock Box works with the 7 modes and the pentatonic scales.";
  }

  // Color tones present in this box, in the article's order (♮3, ♭3, ♭5)
  const TONE_ORDER: Tone[] = ["maj3", "min3", "b5"];
  const boxTones = bluesBox ? TONE_ORDER.filter((t) => BOXES[bluesBox].notes.some((n) => "tone" in n && n.tone === t)) : [];
  const boxOptional = bluesBox ? BOXES[bluesBox].notes.some((n) => "optional" in n && n.optional) : false;

  const playScale = () => {
    if (bluesBox) {
      // The box itself, low to high and back
      const up = [...new Set(dots.map((d) => d.midi))].sort((a, b) => a - b);
      playSequence([...up, ...up.slice(0, -1).reverse()]);
      return;
    }
    const up = [...scale.map((n) => rootMidi + n.iv), rootMidi + 12];
    playSequence([...up, ...up.slice(0, -1).reverse()]);
  };

  // ---------- Tunings ----------
  const tuningName = matchTuning(state.strings, saved) ?? CUSTOM;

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

  return (
    <>
      <h1>Fretboard Scale Visualizer</h1>

      <Controls
        state={state} update={update} setFrets={setFrets} setFrom={setFrom} setTo={setTo}
        saved={saved} tuningName={tuningName} onSaveTuning={saveTuning} onDeleteTuning={deleteTuning}
        boxPositions={positions} boxFret={boxFret}
      />

      <div className="summary-row">
        <button type="button" onClick={playScale}>▶ Play {bluesBox ? "box" : "scale"}</button>
        <ScaleSummary title={title} scale={chips} mixing={mixing} rootMidi={rootMidi} modeName={state.mode} mixName={state.mix} />
        <button type="button" className="copy-link" onClick={copyLink}>{copied ? "✓ Copied" : "🔗 Copy link"}</button>
      </div>
      <Legend
        view={view} mixing={mixing} modeName={state.mode} mixName={state.mix}
        ghosts={dots.some((d) => d.ghost)} tones={boxTones} optional={boxOptional} note={hint}
      />

      <div className="board-wrap">
        {/* The board indexes strings by guitar number (1 = high); state is low → high */}
        <Fretboard
          stringNames={[...state.strings].reverse()}
          enabled={[...state.off].reverse().map((hidden) => !hidden)}
          frets={state.frets}
          from={shade[0]}
          to={shade[1]}
          dots={dots}
          rects={rects}
          labelMode={state.labels}
          onToggleString={(stringNum) => update({ off: state.off.map((v, i) => (i === 6 - stringNum ? !v : v)) })}
        />
      </div>
    </>
  );
}
