# Aster native-resolution QA procedure

Use a clean checkout pinned to one commit for the entire session. Run `npm start` from that checkout in one terminal; verify it is the server listening on port 4173 before testing. For the harness install its local test dependencies with `npm install --no-save --package-lock=false @sparticuz/chromium playwright-core` if needed.

Select a foreground hardware-accelerated Chrome executable; on macOS the standard installation is `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. Check chrome://gpu normally for hardware WebGL; do not force acceleration. Record browser version, OS, machine, power and refresh mode. Keep the window in front. Run:
```sh
git status --short  # stop if any tracked file differs from HEAD
export PLANET_REVISION="$(git rev-parse HEAD)"
unset PLANET_HEADLESS
RUN_DIR="$(mktemp -d "${TMPDIR:-/tmp}/aster-$(git rev-parse --short HEAD)-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")"
export PLANET_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080 PLANET_DPR=1
export PLANET_QUALITY=low PLANET_WEATHER=0 PLANET_WARMUP=1 PLANET_TRACE=1
PLANET_FIXED_1080=0 PLANET_EVIDENCE="$RUN_DIR/flight-scaled" node tooling/continuous-flight.mjs
PLANET_FIXED_1080=1 PLANET_EVIDENCE="$RUN_DIR/flight-native1080" node tooling/continuous-flight.mjs
```

Both traces use the original Aster seed and ordinary flight controls, same shader and weather settings, with warm-up outside the timed flight. Actual WebGL buffer sizes are reported at orbit, touchdown and return, separate from viewport/CSS/DPR. If the screen cannot make the requested window visible, run both passes at the same smaller 16:9 CSS viewport and report the scaled pass’s actual size. The fixed pass keeps 1920×1080. Do not infer performance from one-off canvas sizing or software Chromium.

Open each trace in Chrome DevTools Performance. Review Frames between terrain handoff marks and across the rest of moving flight. Separate completely presented, partially presented and dropped frames; don’t count compositor-only updates as timely canvas frames. Do not double count Chrome pipeline fragments with the same frame sequence. Report actual motion cadence and render-call timings separately. Idle display cadence and optional GPU queries need separate runs, not pooled with the flight trace. Repeat an untraced run if trace overhead is material. One M5 outcome can inform Low on integrated hardware, not Medium and High device tiers.

### Summarize saved flight feedback

```sh
node tooling/presentation-feedback-cli.mjs "$RUN_DIR/flight-native1080/chrome-flight-trace.json"
```

This works offline on an already saved trace. It requires one set of ordered terrain-blend markers from the same renderer thread. It counts unique Chrome begin-frame source/sequence pairs, separates shared feedback timestamps from duplicate sequence events, and lists the sets of matching reporter states. It does **not** infer displayed FPS or count dropped canvas frames. More than one reporter state can match a single sequence: in the saved M5 Low/Clear descent all 145 feedback sequences matched both `STATE_PRESENTED_ALL` and `STATE_PRESENTED_PARTIAL`, while the 124 ascent sequences matched only `STATE_PRESENTED_ALL`. Read the DevTools Frames track and review visible motion separately. Chrome trace fields are version-specific; zero valid feedback (nonzero CLI exit) is inconclusive, not a failed GPU target.

## Descent launch is separate from flight cadence

At the fixed buffer size, repeat with a fresh browser process and no explicit harness warm-up:

```sh
PLANET_TRACE=1 PLANET_WARMUP=0 PLANET_FIXED_1080=1 PLANET_EVIDENCE="$RUN_DIR/flight-native1080-no-warmup" node tooling/continuous-flight.mjs
```

Compare `launchTiming` against the `flight-native1080` pass. Each trace uses the real Descend button click, then marks the beginning and end of synchronous flight setup and the first draw submission after camera motion. `clickToMotionSubmissionMs` is a CPU-side response proxy, not a GPU completion, presentation, or input-to-photon time. The descent cadence starts after setup and must not be used to infer click latency. The no-warm-up pass still loads and renders the initial orbital view, and does not clear OS or driver caches; it is not a machine-cold benchmark. Keep the first descent separate from later runs or shader warm-up.

## Keep evidence when the flight fails a review gate

After both endpoints are reached, the harness saves `flight-raw.json` (settings, endpoints, marks and callback samples) and any requested video before final acceptance checks. A successful run also produces `flight-timing.json`; do not mistake a raw file or Chrome trace for a pass. An unexpected 18 km hold fails the normal traced run even if touchdown and return were safe. Look at `aster:launch:guard-hold`, `site-ready` and the blend marks to separate those outcomes. If navigation fails before both endpoints, the harness may exit before collecting full evidence.

To validate artifact retention deliberately, run the deferred-fallback command below with `PLANET_REQUIRE_UNIMPEDED=1`. Expect a nonzero exit, raw JSON and Chrome trace, and no success JSON in that fresh output directory. This is a QA control, not an example native run.

## Ground streaming is a separate run

The flight harness lands and returns to orbit without walking. Use the same Chrome, seed, preset, power/display state and resolution mode to test walking separately:

```sh
PLANET_WALK_PACE=normal PLANET_WALK_SWAPS=3 PLANET_FIXED_1080=0 PLANET_EVIDENCE="$RUN_DIR/walk-normal-scaled" node tooling/ground-stream-soak.mjs
PLANET_WALK_PACE=normal PLANET_WALK_SWAPS=3 PLANET_FIXED_1080=1 PLANET_EVIDENCE="$RUN_DIR/walk-normal-native1080" node tooling/ground-stream-soak.mjs
```

Keep `PLANET_TRACE=1` and the other exports from the flight procedure. The normal pace uses default movement (4.7 m/s target), with no wheel adjustment or Shift. Keep the boosted route separately as a streaming stress check: use `PLANET_WALK_PACE=stress` (default for compatibility) and a fresh evidence path. It selects 6× speed and Shift boost, a ~64.9 m/s target. Do not pool pace modes. The harness records accepted terrain replacements while walking at 2 m, then verifies lift-off outside the trace. To repeat the same pair in steeper terrain, set `PLANET_WALK_MOUNTAIN=1` and use distinct evidence directories. Keep the compass direction, preset and route fixed within each pair.

In `chrome-walk-trace.json`, use the `aster:walk` marks to compare windows around each swap with uninterrupted walking on the same pass. Each swap has a start, a `staged` or `fallback` foliage marker, and a draw-submitted marker. The last is a CPU timestamp, **not** when pixels reached the display. Use the Chrome Frames track to classify complete, partial and dropped frames; count unique frames, not nested trace events. `walk-timing.json` records the buffer, renderer, swap handling, terrain correction, observed tangent speed, omitted samples and render-entry gaps separately. If the bounded diagnostic buffer drops a sample, shorten and repeat the trace; it is not a demo failure. Report the largest gap and sample count with each classification. Do not pool walking and flight, or native and software-rendered runs.

For a functional check at the same fixed 1080p, without a recording, run:

```sh
PLANET_TRACE=0 PLANET_STATS_ONLY=1 PLANET_FIXED_1080=1 PLANET_EVIDENCE="$RUN_DIR/flight-functional" node tooling/continuous-flight.mjs
```

This reads 25 pixels at each key pose to reject missing or blank frames. Trace mode deliberately skips readback; the functional check does not validate presented frame rate or visual continuity. Run a separate valid Storm pass (`PLANET_WEATHER=1`) when assessing the cloud crossing.

## Software smoke for launch markers

One sequential pair with Low/Clear, 360×225 CSS and a 230×144 SwiftShader buffer verified all four launch marks in the Chrome trace. Without explicit warm-up the click-to-motion submission was 865 ms, including 861 ms in synchronous setup; with warm-up it was 221 ms, including 217 ms in setup. Both reached 2 m and returned to 50,000 km without browser errors. These are individual Linux software runs, not estimates of hardware latency, a controlled attribution of the warm-up difference, or a frame-rate result.

## Deferred preparation during standard descent

For a fresh descent starting at 1,000 km or higher, the destination frame is computed on click. The local mesh and foliage are prepared after the first moving draw submission. The trace's `site-ready` mark means the app has submitted mesh and foliage uploads, not that display hardware presented them. The flight waits above the terrain blend at 18 km if preparation is late; a shorter start below the threshold keeps synchronous preparation. Compare `siteReadyMs`, `readyBeforeBlendMs`, and frame gaps separately from click latency.

To exercise the guard and the existing local-build fallback together in a separate software trace, run:

```sh
PLANET_TRACE=1 PLANET_WARMUP=0 PLANET_LAUNCH_DELAY=16000 PLANET_LAUNCH_FALLBACK=1 \
 PLANET_EVIDENCE="$RUN_DIR/deferred-fallback" node tooling/continuous-flight.mjs
```

The injected delay and worker failure are QA-only. Do not compare those flight times to a normal case. `node tooling/launch-controls-smoke.mjs` exercises pause/resume, reseeding before delayed prep starts, and a lower orbit reached using the zoom control.

In one no-warm-up SwiftShader pair (230×144 buffer, Low/Clear), the earlier synchronous launch took 865 ms to submit its first moving frame; the deferred candidate took 11 ms. The site was ready 2.93 s after click and 10.39 s before the observed terrain blend. In the deferred trace, the largest descent callback gap was still 567 ms at roughly 6.3 km, well after preparation. Faster startup does not establish smooth flight or native performance.

A second ordinary trace reproduced the 11 ms submission and kept 10.58 s of preparation margin. In the injected delay/worker failure trace, 84 observed waiting samples stayed at 18 km. When preparation completed, the flight clock restarted at that same pose rather than counting time blocked in the fallback; the observed blend entry followed 147 ms later. Touchdown and orbital return both passed. These guard and fallback results do not mean the fallback was smooth.
