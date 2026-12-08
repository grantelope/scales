# Scales

Visualize scales and modes across a guitar fretboard.

- Pick a root note and a mode (7 modes, major/minor pentatonic, whole-half and half-whole diminished)
- Mix two scales from the same root (e.g. major + minor pentatonic), color-coded by which scale each note comes from
- Built-in tunings (Drop D, Drop C♯, DADGAD, open tunings, …), per-string custom tuning, and saved tunings
- Click any note to hear it, or press **▶ Play scale**

## Run

Open `index.html` in a browser. No server needed. `dist/app.js` is committed, so it works without building.

## Develop

```sh
npm install
npm run watch       # rebuild dist/app.js on save
npm run check       # type-check + build
```

Source is TypeScript in `src/`:

| File | What it does |
|---|---|
| `music.ts` | Notes, modes, spelling, combining scales (no DOM) |
| `tunings.ts` | Tuning presets, saved tunings, string octaves |
| `fretboard.ts` | SVG fretboard rendering |
| `audio.ts` | Plucked-string synth (Web Audio, Karplus–Strong) |
| `main.ts` | Wires the controls together |
