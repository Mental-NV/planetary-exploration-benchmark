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
