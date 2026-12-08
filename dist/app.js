"use strict";
(() => {
  // src/music.ts
  var LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
  var NATURAL_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var ROOTS = ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "Ab", "A", "Bb", "B"];
  var NOTE_NAMES = [
    "C",
    "C#",
    "Db",
    "D",
    "D#",
    "Eb",
    "E",
    "F",
    "F#",
    "Gb",
    "G",
    "G#",
    "Ab",
    "A",
    "A#",
    "Bb",
    "B"
  ];
  var SEVEN = [1, 2, 3, 4, 5, 6, 7];
  var MODES = {
    "Ionian (Major)": { iv: [0, 2, 4, 5, 7, 9, 11], deg: SEVEN },
    "Dorian": { iv: [0, 2, 3, 5, 7, 9, 10], deg: SEVEN },
    "Phrygian": { iv: [0, 1, 3, 5, 7, 8, 10], deg: SEVEN },
    "Lydian": { iv: [0, 2, 4, 6, 7, 9, 11], deg: SEVEN },
    "Mixolydian": { iv: [0, 2, 4, 5, 7, 9, 10], deg: SEVEN },
    "Aeolian (Minor)": { iv: [0, 2, 3, 5, 7, 8, 10], deg: SEVEN },
    "Locrian": { iv: [0, 1, 3, 5, 6, 8, 10], deg: SEVEN },
    "Major Pentatonic": { iv: [0, 2, 4, 7, 9], deg: [1, 2, 3, 5, 6] },
    "Minor Pentatonic": { iv: [0, 3, 5, 7, 10], deg: [1, 3, 4, 5, 7] },
    // 8-note symmetric scales: one degree appears twice (e.g. ♭6 and 6)
    "Whole-Half Diminished": { iv: [0, 2, 3, 5, 6, 8, 9, 11], deg: [1, 2, 3, 4, 5, 6, 6, 7] },
    "Half-Whole Diminished": { iv: [0, 1, 3, 4, 6, 7, 9, 10], deg: [1, 2, 3, 3, 4, 5, 6, 7] }
  };
  var MODE_NAMES = Object.keys(MODES);
  var MAJOR = [0, 2, 4, 5, 7, 9, 11];
  var ACC_SYMBOL = { [-2]: "\u{1D12B}", [-1]: "\u266D", 0: "", 1: "\u266F", 2: "\u{1D12A}" };
  var pretty = (s) => s.replace("#", "\u266F").replace("b", "\u266D");
  function parseNote(name) {
    const letter = name[0];
    const accStr = name.slice(1);
    const acc = accStr === "#" ? 1 : accStr === "b" ? -1 : 0;
    return { letterIdx: LETTERS.indexOf(letter), pc: (NATURAL_PC[letter] + acc + 12) % 12 };
  }
  function buildScale(rootName, { iv: intervals, deg }) {
    const root = parseNote(rootName);
    return intervals.map((iv, i) => {
      const d = deg[i] - 1;
      const letter = LETTERS[(root.letterIdx + d) % 7];
      const pc = (root.pc + iv) % 12;
      let diff = (pc - NATURAL_PC[letter] + 12) % 12;
      if (diff > 6) diff -= 12;
      const degDiff = iv - MAJOR[d];
      const degree = (degDiff < 0 ? "\u266D".repeat(-degDiff) : "\u266F".repeat(degDiff)) + deg[i];
      return { pc, iv, name: letter + ACC_SYMBOL[diff], degree, isRoot: i === 0 };
    });
  }
  function combineScales(a, b) {
    const byPc = /* @__PURE__ */ new Map();
    a.forEach((n) => byPc.set(n.pc, { ...n, inA: true, inB: false }));
    b.forEach((n) => {
      const existing = byPc.get(n.pc);
      if (existing) existing.inB = true;
      else byPc.set(n.pc, { ...n, inA: false, inB: true });
    });
    return [...byPc.values()].sort((x, y) => x.iv - y.iv);
  }
  function noteKind(n, mixing) {
    if (n.isRoot) return "root";
    if (!mixing || n.inA && n.inB) return "both";
    return n.inA ? "a" : "b";
  }

  // src/tunings.ts
  var TUNINGS = {
    "Standard": ["E", "A", "D", "G", "B", "E"],
    "Drop D": ["D", "A", "D", "G", "B", "E"],
    "Drop C#": ["C#", "G#", "C#", "F#", "A#", "D#"],
    "Drop C": ["C", "G", "C", "F", "A", "D"],
    "Drop B": ["B", "F#", "B", "E", "G#", "C#"],
    "Half step down (E\u266D)": ["Eb", "Ab", "Db", "Gb", "Bb", "Eb"],
    "D standard": ["D", "G", "C", "F", "A", "D"],
    "C# standard": ["C#", "F#", "B", "E", "G#", "C#"],
    "DADGAD": ["D", "A", "D", "G", "A", "D"],
    "Open G": ["D", "G", "D", "G", "B", "D"],
    "Open D": ["D", "A", "D", "F#", "A", "D"],
    "Open E": ["E", "B", "E", "G#", "B", "E"],
    "Open C": ["C", "G", "C", "G", "C", "E"]
  };
  var CUSTOM = "Custom";
  var STANDARD_MIDI = [40, 45, 50, 55, 59, 64];
  function tuningMidi(t) {
    return t.map((name, i) => {
      const ref = STANDARD_MIDI[i];
      const pc = parseNote(name).pc;
      let diff = (pc - ref % 12 + 12) % 12;
      if (diff >= 6) diff -= 12;
      return ref + diff;
    });
  }
  var STORAGE_KEY = "fretboard.savedTunings";
  var isTuning = (v) => Array.isArray(v) && v.length === 6 && v.every((n) => NOTE_NAMES.includes(n));
  function loadSaved() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
      if (typeof raw !== "object" || raw === null) return {};
      return Object.fromEntries(Object.entries(raw).filter(([, v]) => isTuning(v)));
    } catch {
      return {};
    }
  }
  function persistSaved(saved2) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved2));
  }

  // src/fretboard.ts
  var MIN_FRETS = 15;
  var MAX_FRETS = 21;
  var NS = "http://www.w3.org/2000/svg";
  var SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
  var DOUBLE_INLAYS = [12];
  var LABEL_W = 34;
  var OPEN_COL = 56;
  var NUT_X = LABEL_W + OPEN_COL + 8;
  var BOARD_W = 1400;
  var DOT_R = 14;
  var TOP = 30;
  var STRING_GAP = 38;
  var BOTTOM = TOP + STRING_GAP * 5;
  var WIDTH = NUT_X + BOARD_W + 24;
  var HEIGHT = BOTTOM + 50;
  var stringY = (s) => TOP + s * STRING_GAP;
  function geometry(frets) {
    const scaleLen = BOARD_W / (1 - Math.pow(2, -frets / 12));
    const fretX = (n) => NUT_X + scaleLen * (1 - Math.pow(2, -n / 12));
    const noteX = (n) => n === 0 ? LABEL_W + OPEN_COL / 2 : (fretX(n - 1) + fretX(n)) / 2;
    const dotR = (n) => n === 0 ? DOT_R : Math.min(DOT_R, (fretX(n) - fretX(n - 1)) / 2 - 2);
    return { frets, fretX, noteX, dotR };
  }
  var KIND_COLOR = {
    root: "var(--root)",
    both: "var(--note)",
    a: "var(--only-a)",
    b: "var(--only-b)"
  };
  function el(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    if (text != null) e.textContent = String(text);
    return e;
  }
  function drawBoard(svg, g, stringNames, enabled, range) {
    const { frets, fretX, noteX } = g;
    svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
    svg.innerHTML = "";
    svg.appendChild(el("rect", { x: NUT_X, y: TOP - 14, width: BOARD_W, height: BOTTOM - TOP + 28, fill: "var(--wood)", rx: 3 }));
    const midY = (TOP + BOTTOM) / 2;
    SINGLE_INLAYS.filter((f) => f <= frets).forEach((f) => svg.appendChild(el("circle", { cx: noteX(f), cy: midY, r: 7, fill: "var(--inlay)" })));
    DOUBLE_INLAYS.filter((f) => f <= frets).forEach((f) => [stringY(1) + STRING_GAP / 2, stringY(3) + STRING_GAP / 2].forEach((y) => svg.appendChild(el("circle", { cx: noteX(f), cy: y, r: 7, fill: "var(--inlay)" }))));
    for (let f = 1; f <= frets; f++) {
      svg.appendChild(el("line", { x1: fretX(f), y1: TOP - 14, x2: fretX(f), y2: BOTTOM + 14, stroke: "var(--fret)", "stroke-width": 2 }));
    }
    for (let f = 0; f <= frets; f++) {
      svg.appendChild(el("text", { x: noteX(f), y: BOTTOM + 38, fill: "var(--muted)", "font-size": 13, "text-anchor": "middle" }, f));
    }
    svg.appendChild(el("rect", { x: NUT_X - 5, y: TOP - 14, width: 7, height: BOTTOM - TOP + 28, fill: "#efe7d4", rx: 1 }));
    stringNames.forEach((name, s) => {
      const on = enabled[s];
      svg.appendChild(el("line", {
        x1: LABEL_W + 6,
        y1: stringY(s),
        x2: NUT_X + BOARD_W,
        y2: stringY(s),
        stroke: "var(--string)",
        "stroke-width": 1 + s * 0.45,
        opacity: on ? 1 : 0.25,
        ...on ? {} : { "stroke-dasharray": "4 6" }
      }));
      const label = el("g", { "data-string": s, class: "playable" });
      label.appendChild(el("title", {}, on ? "Click to hide this string" : "Click to show this string"));
      label.appendChild(el("rect", { x: 0, y: stringY(s) - 13, width: LABEL_W, height: 26, fill: "transparent" }));
      label.appendChild(el("text", {
        x: LABEL_W / 2,
        y: stringY(s) + 5,
        fill: "var(--muted)",
        "font-size": 14,
        "font-weight": 600,
        "text-anchor": "middle",
        opacity: on ? 1 : 0.35,
        ...on ? {} : { "text-decoration": "line-through" }
      }, pretty(name)));
      svg.appendChild(label);
    });
    const [from, to] = range;
    const shade = (x1, x2) => {
      svg.appendChild(el("rect", { x: x1, y: TOP - 16, width: x2 - x1, height: BOTTOM - TOP + 32, fill: "#000", opacity: 0.5 }));
    };
    if (from > 0) shade(LABEL_W, fretX(from - 1));
    if (to < frets) shade(fretX(to), NUT_X + BOARD_W);
  }
  function drawNotes(svg, g, st) {
    const { noteX, dotR } = g;
    const [from, to] = st.range;
    const byPc = new Map(st.scale.map((n) => [n.pc, n]));
    st.tuningMidi.forEach((openMidi, s) => {
      if (!st.enabled[s]) return;
      for (let f = from; f <= to; f++) {
        const midi = openMidi + f;
        const note = byPc.get(midi % 12);
        if (!note) continue;
        const kind = noteKind(note, st.mixing);
        const dot = el("g", { "data-midi": midi, class: "playable" });
        const r = dotR(f);
        dot.appendChild(el("circle", {
          cx: noteX(f),
          cy: stringY(s),
          r,
          fill: KIND_COLOR[kind],
          stroke: "#0008",
          "stroke-width": 1
        }));
        const label = st.labelMode === "degrees" ? note.degree : note.name;
        const fontSize = (label.length > 2 ? 10 : 13) * (r / DOT_R);
        dot.appendChild(el("text", {
          x: noteX(f),
          y: stringY(s) + fontSize * 0.35,
          "text-anchor": "middle",
          "font-size": fontSize,
          "font-weight": 700,
          fill: kind === "root" ? "#fff" : "#0b1620"
        }, label));
        svg.appendChild(dot);
      }
    });
  }
  function renderFretboard(svg, st) {
    const frets = Math.min(MAX_FRETS, Math.max(MIN_FRETS, Math.round(st.frets)));
    const g = geometry(frets);
    const to = Math.min(frets, Math.max(0, st.range[1]));
    const from = Math.min(to, Math.max(0, st.range[0]));
    const range = [from, to];
    drawBoard(svg, g, st.stringNames, st.enabled, range);
    drawNotes(svg, g, { ...st, range });
  }

  // src/audio.ts
  var DURATION = 2;
  var DECAY = 0.996;
  var VOLUME = 0.5;
  var ctx = null;
  var cache = /* @__PURE__ */ new Map();
  var sequence = [];
  var midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  function audio() {
    ctx ?? (ctx = new AudioContext());
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }
  function pluck(ac, midi) {
    const hit = cache.get(midi);
    if (hit) return hit;
    const sr = ac.sampleRate;
    const freq = midiToFreq(midi);
    const period = Math.max(2, Math.floor(sr / freq - 0.5));
    const generatedFreq = sr / (period + 0.5);
    const length = Math.floor(sr * DURATION);
    const buffer = ac.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < period; i++) data[i] = Math.random() * 2 - 1;
    for (let i = period; i < length; i++) {
      const back = i - period;
      data[i] = DECAY * 0.5 * (data[back] + data[Math.max(0, back - 1)]);
    }
    const result = { buffer, rate: freq / generatedFreq };
    cache.set(midi, result);
    return result;
  }
  function schedule(midi, startAt) {
    const ac = audio();
    const { buffer, rate } = pluck(ac, midi);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(VOLUME, startAt);
    gain.gain.exponentialRampToValueAtTime(1e-3, startAt + DURATION / rate);
    src.connect(gain).connect(ac.destination);
    src.start(startAt);
    return src;
  }
  function playMidi(midi) {
    schedule(midi, audio().currentTime);
  }
  function playSequence(midis, stepSec = 0.25) {
    sequence.forEach((s) => s.stop());
    const t0 = audio().currentTime + 0.05;
    sequence = midis.map((m, i) => schedule(m, t0 + i * stepSec));
  }

  // src/main.ts
  function $(selector) {
    const found = document.querySelector(selector);
    if (!found) throw new Error(`Missing element: ${selector}`);
    return found;
  }
  var rootSel = $("#root");
  var modeSel = $("#mode");
  var mixSel = $("#mix");
  var tuningSel = $("#tuning");
  var stringsBox = $("#strings");
  var saveBtn = $("#saveTuning");
  var deleteBtn = $("#deleteTuning");
  var summary = $("#summary");
  var legend = $("#legend");
  var board = $("#board");
  var playBtn = $("#playScale");
  var fretsInput = $("#frets");
  var fretsOut = $("#fretsOut");
  fretsInput.min = String(MIN_FRETS);
  fretsInput.max = String(MAX_FRETS);
  var rangeFrom = $("#rangeFrom");
  var rangeTo = $("#rangeTo");
  var rangeOut = $("#rangeOut");
  var rangeReset = $("#rangeReset");
  var DEFAULT_FRETS = 15;
  fretsInput.value = String(DEFAULT_FRETS);
  rangeFrom.max = rangeTo.max = String(DEFAULT_FRETS);
  rangeFrom.value = "0";
  rangeTo.value = String(DEFAULT_FRETS);
  var ROOT_OCTAVE_BASE = 48;
  var scaleMidis = [];
  ROOTS.forEach((r) => rootSel.add(new Option(pretty(r), r)));
  MODE_NAMES.forEach((m) => modeSel.add(new Option(m, m)));
  mixSel.add(new Option("None", ""));
  MODE_NAMES.forEach((m) => mixSel.add(new Option(m, m)));
  var stringSels = [];
  var stringToggles = [];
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
  var currentStrings = () => stringSels.map((s) => s.value);
  var saved = loadSaved();
  var lookupTuning = (name) => TUNINGS[name] ?? saved[name];
  function buildTuningOptions() {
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
  function applyPreset() {
    lookupTuning(tuningSel.value)?.forEach((n, i) => stringSels[i].value = n);
  }
  function syncPresetName() {
    const current = currentStrings().join(" ");
    const match = [...Object.keys(TUNINGS), ...Object.keys(saved)].find((t) => lookupTuning(t)?.join(" ") === current);
    tuningSel.value = match ?? CUSTOM;
  }
  var updateDeleteBtn = () => {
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
  function render() {
    const lowToHigh = currentStrings();
    const topToBottom = [...lowToHigh].reverse();
    const midiTopToBottom = tuningMidi(lowToHigh).reverse();
    const rootName = rootSel.value;
    const rootMidi = ROOT_OCTAVE_BASE + parseNote(rootName).pc;
    const modeName = modeSel.value;
    const mixName = mixSel.value;
    const labelMode = $('input[name="labels"]:checked').value;
    const mixing = mixName !== "" && mixName !== modeName;
    const scaleA = buildScale(rootName, MODES[modeName]);
    const scale = combineScales(scaleA, mixing ? buildScale(rootName, MODES[mixName]) : []);
    const title = `${pretty(rootName)} ${modeName}${mixing ? ` + ${mixName}` : ""}`;
    const chips = scale.map((n) => {
      const kind = noteKind(n, mixing);
      const cls = kind === "root" ? " root" : mixing ? ` ${kind}` : "";
      return `<span class="chip playable${cls}" title="${n.degree}" data-midi="${rootMidi + n.iv}">${n.name}</span>`;
    }).join("");
    const up = [...scale.map((n) => rootMidi + n.iv), rootMidi + 12];
    scaleMidis = [...up, ...up.slice(0, -1).reverse()];
    summary.innerHTML = `<strong>${title}</strong><span class="notes">${chips}</span>`;
    legend.innerHTML = mixing ? `<span><i style="background:var(--root)"></i>Root</span>
       <span><i style="background:var(--note)"></i>In both</span>
       <span><i style="background:var(--only-a)"></i>Only ${modeName}</span>
       <span><i style="background:var(--only-b)"></i>Only ${mixName}</span>` : "";
    const frets = Number(fretsInput.value);
    fretsOut.textContent = String(frets);
    const enabled = stringToggles.map((t) => t.checked).reverse();
    const range = [Number(rangeFrom.value), Number(rangeTo.value)];
    rangeOut.textContent = `${range[0]}\u2013${range[1]}`;
    rangeReset.disabled = range[0] === 0 && range[1] === frets;
    renderFretboard(board, { stringNames: topToBottom, tuningMidi: midiTopToBottom, scale, labelMode, mixing, frets, enabled, range });
  }
  function playOnClick(e) {
    const target = e.target.closest("[data-midi]");
    const midi = Number(target?.getAttribute("data-midi"));
    if (target && Number.isFinite(midi)) playMidi(midi);
  }
  board.addEventListener("click", playOnClick);
  board.addEventListener("click", (e) => {
    const label = e.target.closest("[data-string]");
    if (!label) return;
    const toggle = stringToggles[5 - Number(label.getAttribute("data-string"))];
    toggle.checked = !toggle.checked;
    render();
  });
  stringToggles.forEach((t) => t.addEventListener("change", render));
  summary.addEventListener("click", playOnClick);
  playBtn.addEventListener("click", () => playSequence(scaleMidis));
  buildTuningOptions();
  applyPreset();
  updateDeleteBtn();
  tuningSel.addEventListener("change", () => {
    applyPreset();
    updateDeleteBtn();
    render();
  });
  stringSels.forEach((s) => s.addEventListener("change", () => {
    syncPresetName();
    updateDeleteBtn();
    render();
  }));
  [rootSel, modeSel, mixSel].forEach((s) => s.addEventListener("change", render));
  fretsInput.addEventListener("input", () => {
    const followEnd = rangeTo.value === rangeTo.max;
    rangeFrom.max = rangeTo.max = fretsInput.value;
    if (followEnd) rangeTo.value = fretsInput.value;
    render();
  });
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
  document.querySelectorAll('input[name="labels"]').forEach((r) => r.addEventListener("change", render));
  render();
})();
