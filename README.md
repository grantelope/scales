# Scales

Visualize scales and modes across a guitar fretboard. Live at **https://grantelope.github.io/scales/**

- Pick a root note and a mode: 7 modes, major/minor pentatonic, minor/major blues, whole-half and half-whole diminished
- Mix two scales from the same root (e.g. major + minor pentatonic), color-coded by which scale each note comes from
- Built-in tunings (Drop D, C♯ standard, DADGAD, open tunings, …), per-string custom tuning, and saved tunings
- Turn strings on and off, set 15–21 frets, and limit notes to a fret range (e.g. one pentatonic box)
- **Shapes:**
  - **Rock Box (X system):** two repeating boxes (short and long) on string pairs 6+5, 4+3, 2+1 that tile the whole neck, for the 7 modes and pentatonics ([source](https://www.reddit.com/r/guitarlessons/comments/1qs6iv0/rock_box_an_easier_way_to_visualize_the_fretboard/))
  - **Blues boxes:** Albert King, BB King #1 and #2 ([Creative Guitar Studio](https://creativeguitarstudio.blogspot.com/2020/04/blues-box-shape-checklist-solo-in.html)) and House of Blues (Guitar4you), placed in any key and tuning
- Click any note to hear it, or press **▶ Play scale**
- Every setting is in the URL: press **🔗 Copy link** to share the exact view

## Linkable settings

All query params are optional; defaults are left out of the URL.

| Param | Example | Notes |
|---|---|---|
| `root` | `root=Cs` | Sharps as `s` (`Cs`, `Fs`), flats as `b` (`Bb`) |
| `mode` | `mode=minor-pentatonic` | Lowercase, dashes: `dorian`, `whole-half-diminished`, … |
| `mix` | `mix=major-pentatonic` | Second scale to overlay |
| `tuning` | `tuning=drop-d` | Built-in preset: `drop-cs`, `cs-standard`, `dadgad`, `open-g`, … |
| `strings` | `strings=D-A-D-G-A-D` | Any tuning, low → high (overrides `tuning`) |
| `off` | `off=1,6` | Hidden strings, guitar numbering (1 = high E, 6 = low E) |
| `frets` | `frets=18` | 15–21 (default 15) |
| `from`, `to` | `from=5&to=8` | Fret range where notes show |
| `labels` | `labels=degrees` | Show scale degrees instead of note names |
| `shape` | `shape=rock-box` | `rock-box`, `albert-king`, `house-of-blues`, `bb-king-1`, `bb-king-2` |
| `boxfret` | `boxfret=17` | Blues boxes: root fret on the 4th string (picks the position) |

Example: [A minor + major pentatonic, Drop D, frets 5–8](https://grantelope.github.io/scales/?root=A&mode=minor-pentatonic&mix=major-pentatonic&tuning=drop-d&from=5&to=8)

## Develop

```sh
npm install
npm run dev        # http://localhost:5173/scales/
npm run build      # type-check + production build → dist/
npm run preview    # serve dist/ locally
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Layout

| Path | What it does |
|---|---|
| `src/lib/music.ts` | Notes, modes, spelling, combining scales |
| `src/lib/tunings.ts` | Tuning presets, saved tunings, string octaves |
| `src/lib/appState.ts` | App state ↔ URL query params |
| `src/lib/rockbox.ts` | Rock Box (X system) boxes |
| `src/lib/boxes.ts` | Blues box shapes and placement |
| `src/lib/dots.ts` | Builds the dots for the current view |
| `src/lib/audio.ts` | Plucked-string synth (Web Audio, Karplus–Strong) |
| `src/components/Fretboard.tsx` | SVG fretboard |
| `src/components/Controls.tsx` | Control panel |
| `src/components/ScaleSummary.tsx` | Scale title, note chips, legend |
| `src/App.tsx` | State, URL sync, layout |
