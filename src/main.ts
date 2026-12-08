// Entry point: wires the controls to the scale logic and fretboard renderer.
import {
  MODES, MODE_NAMES, NOTE_NAMES, ROOTS,
  buildScale, combineScales, noteKind, parseNote, pretty,
  type ModeName, type NoteName,
} from "./music";
import { CUSTOM, TUNINGS, loadSaved, persistSaved, tuningMidi, type Tuning } from "./tunings";
import { MAX_FRETS, MIN_FRETS, renderFretboard, type LabelMode } from "./fretboard";
import { playMidi, playSequence } from "./audio";

function $<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element: ${selector}`);
  return found;
}

const rootSel = $<HTMLSelectElement>("#root");
const modeSel = $<HTMLSelectElement>("#mode");
const mixSel = $<HTMLSelectElement>("#mix");
const tuningSel = $<HTMLSelectElement>("#tuning");
const stringsBox = $<HTMLDivElement>("#strings");
const saveBtn = $<HTMLButtonElement>("#saveTuning");
const deleteBtn = $<HTMLButtonElement>("#deleteTuning");
const summary = $<HTMLDivElement>("#summary");
const legend = $<HTMLDivElement>("#legend");
const board = $<SVGSVGElement>("#board");
const playBtn = $<HTMLButtonElement>("#playScale");
const fretsInput = $<HTMLInputElement>("#frets");
const fretsOut = $<HTMLOutputElement>("#fretsOut");
fretsInput.min = String(MIN_FRETS);
fretsInput.max = String(MAX_FRETS);

// Note range: show dots only on frets from..to (inclusive)
const rangeFrom = $<HTMLInputElement>("#rangeFrom");
const rangeTo = $<HTMLInputElement>("#rangeTo");
const rangeOut = $<HTMLOutputElement>("#rangeOut");
const rangeReset = $<HTMLButtonElement>("#rangeReset");

// Start at 15 frets with the note range covering all of them
const DEFAULT_FRETS = 15;
fretsInput.value = String(DEFAULT_FRETS);
rangeFrom.max = rangeTo.max = String(DEFAULT_FRETS);
rangeFrom.value = "0";
rangeTo.value = String(DEFAULT_FRETS);

// Scale playback starts from the root in octave 3 (C3 = MIDI 48)
const ROOT_OCTAVE_BASE = 48;
let scaleMidis: number[] = [];

// ---------- Populate selects ----------
ROOTS.forEach((r) => rootSel.add(new Option(pretty(r), r)));
MODE_NAMES.forEach((m) => modeSel.add(new Option(m, m)));
mixSel.add(new Option("None", ""));
MODE_NAMES.forEach((m) => mixSel.add(new Option(m, m)));

// Six per-string columns (low → high): note select + on/off checkbox
const stringSels: HTMLSelectElement[] = [];
const stringToggles: HTMLInputElement[] = [];
for (let i = 0; i < 6; i++) {
  const col = document.createElement("div");
  col.className = "string-col";
  const sel = document.createElement("select");
  NOTE_NAMES.forEach((n) => sel.add(new Option(pretty(n), n)));
  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.checked = true;
  toggle.title = "Show this string";
  col.append(sel, toggle);
  stringsBox.appendChild(col);
  stringSels.push(sel);
  stringToggles.push(toggle);
}
const currentStrings = (): Tuning => stringSels.map((s) => s.value as NoteName);

// ---------- Tunings (presets + saved) ----------
let saved = loadSaved();
const lookupTuning = (name: string): Tuning | undefined => TUNINGS[name] ?? saved[name];

function buildTuningOptions(): void {
  tuningSel.innerHTML = "";
  const presets = document.createElement("optgroup");
  presets.label = "Presets";
  Object.keys(TUNINGS).forEach((t) => presets.appendChild(new Option(t, t)));
  tuningSel.appendChild(presets);

  const names = Object.keys(saved).sort((a, b) => a.localeCompare(b));
  if (names.length) {
    const mine = document.createElement("optgroup");
    mine.label = "My tunings";
    names.forEach((t) => mine.appendChild(new Option(t, t)));
    tuningSel.appendChild(mine);
  }
  tuningSel.add(new Option(CUSTOM, CUSTOM));
}

function applyPreset(): void {
  lookupTuning(tuningSel.value)?.forEach((n, i) => (stringSels[i].value = n));
}

/** Match the current strings to a preset or saved tuning, else "Custom". */
function syncPresetName(): void {
  const current = currentStrings().join(" ");
  const match = [...Object.keys(TUNINGS), ...Object.keys(saved)]
    .find((t) => lookupTuning(t)?.join(" ") === current);
  tuningSel.value = match ?? CUSTOM;
}

const updateDeleteBtn = (): void => {
  deleteBtn.disabled = !saved[tuningSel.value];
};

saveBtn.addEventListener("click", () => {
  const strings = currentStrings();
  const suggested = saved[tuningSel.value] ? tuningSel.value : strings.map(pretty).join(" ");
  const name = prompt("Name this tuning:", suggested)?.trim();
  if (!name) return;
  if (TUNINGS[name] || name === CUSTOM) {
    alert(`"${name}" is a built-in tuning name. Pick a different name.`);
    return;
  }
  if (saved[name] && !confirm(`Overwrite saved tuning "${name}"?`)) return;
  saved = { ...saved, [name]: strings };
  persistSaved(saved);
  buildTuningOptions();
  tuningSel.value = name;
  updateDeleteBtn();
});

deleteBtn.addEventListener("click", () => {
  const name = tuningSel.value;
  if (!saved[name] || !confirm(`Delete saved tuning "${name}"?`)) return;
  const { [name]: _removed, ...rest } = saved;
  saved = rest;
  persistSaved(saved);
  buildTuningOptions();
  syncPresetName();
  updateDeleteBtn();
});

// ---------- Render ----------
function render(): void {
  const lowToHigh = currentStrings();
  const topToBottom = [...lowToHigh].reverse();
  const midiTopToBottom = tuningMidi(lowToHigh).reverse();

  const rootName = rootSel.value;
  const rootMidi = ROOT_OCTAVE_BASE + parseNote(rootName).pc;
  const modeName = modeSel.value as ModeName;
  const mixName = mixSel.value as ModeName | "";
  const labelMode = $<HTMLInputElement>('input[name="labels"]:checked').value as LabelMode;
  const mixing = mixName !== "" && mixName !== modeName;

  const scaleA = buildScale(rootName, MODES[modeName]);
  const scale = combineScales(scaleA, mixing ? buildScale(rootName, MODES[mixName]) : []);

  const title = `${pretty(rootName)} ${modeName}${mixing ? ` + ${mixName}` : ""}`;
  const chips = scale.map((n) => {
    const kind = noteKind(n, mixing);
    const cls = kind === "root" ? " root" : mixing ? ` ${kind}` : "";
    return `<span class="chip playable${cls}" title="${n.degree}" data-midi="${rootMidi + n.iv}">${n.name}</span>`;
  }).join("");

  // Up one octave, then back down: e.g. A B C C♯ … A' … C C♯ B A
  const up = [...scale.map((n) => rootMidi + n.iv), rootMidi + 12];
  scaleMidis = [...up, ...up.slice(0, -1).reverse()];
  summary.innerHTML = `<strong>${title}</strong><span class="notes">${chips}</span>`;

  legend.innerHTML = mixing
    ? `<span><i style="background:var(--root)"></i>Root</span>
       <span><i style="background:var(--note)"></i>In both</span>
       <span><i style="background:var(--only-a)"></i>Only ${modeName}</span>
       <span><i style="background:var(--only-b)"></i>Only ${mixName}</span>`
    : "";

  const frets = Number(fretsInput.value);
  fretsOut.textContent = String(frets);

  const enabled = stringToggles.map((t) => t.checked).reverse();   // top-to-bottom, like the board

  const range: [number, number] = [Number(rangeFrom.value), Number(rangeTo.value)];
  rangeOut.textContent = `${range[0]}–${range[1]}`;
  rangeReset.disabled = range[0] === 0 && range[1] === frets;

  renderFretboard(board, { stringNames: topToBottom, tuningMidi: midiTopToBottom, scale, labelMode, mixing, frets, enabled, range });
}

// ---------- Sound ----------
// One delegated listener per container: anything with data-midi plays on click
function playOnClick(e: Event): void {
  const target = (e.target as Element).closest<Element>("[data-midi]");
  const midi = Number(target?.getAttribute("data-midi"));
  if (target && Number.isFinite(midi)) playMidi(midi);
}
board.addEventListener("click", playOnClick);

// Clicking a string name on the board toggles that string (board index is top-to-bottom)
board.addEventListener("click", (e) => {
  const label = (e.target as Element).closest<Element>("[data-string]");
  if (!label) return;
  const toggle = stringToggles[5 - Number(label.getAttribute("data-string"))];
  toggle.checked = !toggle.checked;
  render();
});
stringToggles.forEach((t) => t.addEventListener("change", render));
summary.addEventListener("click", playOnClick);
playBtn.addEventListener("click", () => playSequence(scaleMidis));

// ---------- Wire up ----------
buildTuningOptions();
applyPreset();
updateDeleteBtn();

tuningSel.addEventListener("change", () => { applyPreset(); updateDeleteBtn(); render(); });
stringSels.forEach((s) => s.addEventListener("change", () => { syncPresetName(); updateDeleteBtn(); render(); }));
[rootSel, modeSel, mixSel].forEach((s) => s.addEventListener("change", render));
// "input" = live update while dragging.
// Changing the fret count caps the range; a range that reached the last fret keeps following it.
fretsInput.addEventListener("input", () => {
  const followEnd = rangeTo.value === rangeTo.max;
  rangeFrom.max = rangeTo.max = fretsInput.value;   // browser clamps values above the new max
  if (followEnd) rangeTo.value = fretsInput.value;
  render();
});
// Keep from ≤ to by pushing the other thumb along
rangeFrom.addEventListener("input", () => {
  if (Number(rangeFrom.value) > Number(rangeTo.value)) rangeTo.value = rangeFrom.value;
  render();
});
rangeTo.addEventListener("input", () => {
  if (Number(rangeTo.value) < Number(rangeFrom.value)) rangeFrom.value = rangeTo.value;
  render();
});
rangeReset.addEventListener("click", () => {
  rangeFrom.value = "0";
  rangeTo.value = fretsInput.value;
  render();
});
document.querySelectorAll<HTMLInputElement>('input[name="labels"]')
  .forEach((r) => r.addEventListener("change", render));

render();
