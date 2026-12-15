# Aster native-resolution QA procedure

Use the identical revision in all passes. Run npm start in one terminal. For the harness install its local test dependencies with `npm install --no-save --package-lock=false @sparticuz/chromium playwright-core` if needed.

Select a foreground hardware-accelerated Chrome executable; on macOS the standard installation is `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. Check chrome://gpu normally for hardware WebGL; do not force acceleration. Record browser version, OS, machine, power and refresh mode. Keep the window in front. Run:
```sh
export PLANET_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080 PLANET_DPR=1
export PLANET_QUALITY=low PLANET_WEATHER=0 PLANET_WARMUP=1 PLANET_TRACE=1
PLANET_FIXED_1080=0 PLANET_EVIDENCE=/tmp/aster-scaled node tooling/continuous-flight.mjs
PLANET_FIXED_1080=1 PLANET_EVIDENCE=/tmp/aster-native1080 node tooling/continuous-flight.mjs
```

Both traces use the original Aster seed and ordinary flight controls, same shader and weather settings, with warm-up outside the timed flight. Actual WebGL buffer sizes are reported at orbit, touchdown and return, separate from viewport/CSS/DPR. If the screen cannot make the requested window visible, run both passes at the same smaller 16:9 CSS viewport and report the scaled pass’s actual size. The fixed pass keeps 1920×1080. Do not infer performance from one-off canvas sizing or software Chromium.

Open each trace in Chrome DevTools Performance. Review Frames between terrain handoff marks and across the rest of moving flight. Separate completely presented, partially presented and dropped frames; don’t count compositor-only updates as timely canvas frames. Do not double count Chrome pipeline fragments with the same frame sequence. Report actual motion cadence and render-call timings separately. Idle display cadence and optional GPU queries need separate runs, not pooled with the flight trace. Repeat an untraced run if trace overhead is material. One M5 outcome can inform Low on integrated hardware, not Medium and High device tiers.

## Ground streaming is a separate run

The flight harness lands and returns to orbit without walking. Use the same Chrome, seed, preset, power/display state and resolution mode to test walking separately:

```sh
PLANET_WALK_SWAPS=3 PLANET_FIXED_1080=0 PLANET_EVIDENCE=/tmp/aster-walk-scaled node tooling/ground-stream-soak.mjs
PLANET_WALK_SWAPS=3 PLANET_FIXED_1080=1 PLANET_EVIDENCE=/tmp/aster-walk-native1080 node tooling/ground-stream-soak.mjs
```

Keep `PLANET_TRACE=1` and the other exports from the flight procedure. From a staged starting pose the harness holds ordinary movement keys; it records accepted terrain replacements while walking at 2 m, then verifies lift-off outside the trace. To repeat the same pair in steeper terrain, set `PLANET_WALK_MOUNTAIN=1` and use distinct evidence directories. Keep the compass direction, preset and route fixed within each pair.

In `chrome-walk-trace.json`, use the `aster:walk` marks to compare windows around each swap with uninterrupted walking on the same pass. Each swap has a start, a `staged` or `fallback` foliage marker, and a draw-submitted marker. The last is a CPU timestamp, **not** when pixels reached the display. Use the Chrome Frames track to classify complete, partial and dropped frames; count unique frames, not nested trace events. `walk-timing.json` records the buffer, renderer, swap handling, terrain correction and render-entry gaps separately. Report the largest gap and sample count with each classification. Do not pool walking and flight, or native and software-rendered runs.
