# P1 · Performance

[Test method](index.md) · [Scorecard](../acceptance.md)

## Performance and endurance

Use a fresh output directory for each capture. Flight and walk traces use `.json.gz` and full pixel buffers use `.rgba.gz`. The feedback reader and buffer comparisons also accept older uncompressed files. See [evidence storage](evidence.md) for cleanup and recovery.

Use `PLANET_DEPTH=1 node tooling/prop-batch-views.mjs` to test the background pass with full-buffer comparisons. Set `PLANET_PORT` and `PLANET_EVIDENCE` separately for each build. Set `PLANET_BASELINE` to the earlier directory on the comparison run. These 14 views include maximum swell in Clear and Storm, trees and coast in Storm, night, sky, a downward view and the terrain blend, including 4,199, 4,200 and 4,201 m. Repeat `PLANET_CLIPS=1 node tooling/ridge-motion.mjs` and compare the two `flight` directories for motion.

**P1.** Follow the [native procedure](#native-performance). For each available device and preset, separate the first launch without explicit warm-up, warmed flight, walking and low flight. Run three warmed trials each for Clear and Storm, alternating build order. Use the same route. Keep recording, pixel readback, allocation tracking and GPU queries out of the primary pacing run. Compare fixed 1080p and automatic scaling separately.

For a separate visibility diagnostic, run `node tooling/prop-batch-views.mjs` with `PLANET_PORT` pointing to the baseline and then the candidate. Give the runs distinct `PLANET_EVIDENCE` directories and set `PLANET_BASELINE` to the first directory for the candidate run. Compare all 13 full RGBA buffers at fixed 1080p. Require identical browser, poses, settings and bytes and no increase in submitted object triangles. The timing loop uses three warmups and twelve redraws with one-pixel readback. For motion, repeat `PLANET_CLIPS=1 node tooling/forest-smoke.mjs` on both ports and compare the two `walk` directories.

Run `node tooling/prop-overdraw-smoke.mjs` against each port with distinct evidence directories. Set `PLANET_COMPARE` to the earlier `results.json` on the second run. Keep instance selection, wind, vertex positions and material tests unchanged. In a separate diagnostic draw, disable depth testing and add one to the HDR framebuffer per rasterized fragment, using separate channels for all props and tree foliage, before and after the shader discard conditions. Require exact integer counts below 2,048 and identical statistics when returning from Low. These totals bound overlapping fragments in the colour pass. They exclude shadows, the terrain and hardware-specific hidden surface elimination.

Include the densest forest approach and the most demanding surf view from the frozen routes on the Apple M5. Time each separately under the same protocol. In separate diagnostic replays, report visible instances, shadow casters, water triangles, sprite overdraw where applicable, upload time and queue peaks against declared budgets. Compare each milestone with its predecessor. Still images, software Chromium runs and callback timings cannot establish native display pacing.

For the [landscape trials](../../tooling/landscape-cadence.mjs), set `PLANET_CHROMIUM` to an installed Chrome. Serve the pinned baseline and candidate locally on ports 4175 and 4173. Set `PLANET_BASE_REVISION` and `PLANET_REVISION` to their commit IDs. Override the ports with `PLANET_BASE_PORT` and `PLANET_PORT`. Use a new directory per run.

```sh
run="$(mktemp -d)"
PLANET_SCREEN=1 PLANET_PORT=4175 PLANET_EVIDENCE="$run/old" node tooling/landscape-cadence.mjs
PLANET_SCREEN=1 PLANET_COMPARE="$run/old/screen.json" PLANET_EVIDENCE="$run/new" node tooling/landscape-cadence.mjs
PLANET_QUALITY=low PLANET_EVIDENCE="$run/flight" node tooling/landscape-cadence.mjs
```

The first two commands use headless Chrome at High. They sample two forest and four coastal poses at the cold and tropical waypoints with waves at 3. Count submitted instances, shadow casters and extra swell triangles. Take the upper median of twelve draws with one-pixel readback after three warm draws. The optional `PLANET_COMPARE` requires identical final pixel buffers at all twelve combinations of pose and weather. Omit it for intentionally different images.

The third command opens visible Chrome. Leave it in focus. Use a single preset or a comma-separated list. It times the fixed Night canopy and Voyager breakers approaches separately at 100 m clearance and local noon. Each begins at simulation time 35 s and warms for 100 callbacks without movement, then holds W for 112 m. The weather clock runs during warm-up. Input time and distance on the last tick can vary. Three paired trials alternate build order in Clear and Storm. Compare the worst callback percentiles and maxima across trials. Use the saved compressed traces for compositor analysis. These short passes exclude worker replacements and do not establish displayed FPS.

Run `PLANET_UPLOADS=1 PLANET_EVIDENCE="$run/uploads" node tooling/landscape-cadence.mjs` as a separate headless diagnostic. Select one preset with `PLANET_QUALITY` or use the default High. The same 112 m approaches begin without a warm-up. Measure the main-thread call duration of `bufferData`, submitted instances and bytes, and outstanding idle callbacks. The route stays inside the terrain window. Expect no pending replacement and at most one scheduled callback per placement band, four total. A 3–5 ms slice can run longer while finishing a cell group or an upload. Queued work at the end of the segment is outside the measurement. CPU call time excludes asynchronous GPU execution.

Report click-to-first-moving-submission time, p50/p95/p99 and maximum frame interval, plus gaps over 33.3, 50 and 100 ms per phase and over the whole route. Count only distinct, completely presented canvas frames attributable to the moving scene. Report partial, repeated, dropped and unattributable events separately. If the trace cannot distinguish them, mark displayed FPS **Unverified**. Keep rAF cadence, GPU durations and compositor feedback in their own columns.

For the 60 FPS target, use a display capable of at least 60 Hz. Require at least 59.4 distinct frames/s over each moving phase, p95 interval ≤18 ms and no gap over 50 ms in each trial. The 1% rate allowance accommodates fractional refresh. Publish the worst trial. Report missed refreshes even when the sustained rate meets the target.

## Resuming forest and surf trials

Run the following from the repository root for the [23 December checkpoint](../approach-timing.md). Use the original evidence directory on the measurement machine. Raw data stays local. On another machine, point `PLANET_EVIDENCE` at a copy of the complete directory. An absent directory gives an empty plan with 96 pending trials.

```sh
export PLANET_BASE_REVISION=6444cc2 PLANET_REVISION=eda1f94
export PLANET_QUALITY=low,medium,high,ultra
export PLANET_EVIDENCE=evidence/trials.6z6jOY/final
npm run --silent cadence -- --plan
npm run --silent cadence -- --report
```

Both commands are read-only and need only Node. The plan lists missing IDs in execution order. Each ID gives preset, weather (0 Clear, 1 Storm), trial, build (0 baseline, 1 candidate) and site. The report includes all validated samples in the totals and only complete three-pair groups in the tables.

For new measurements, serve **the two named revisions** from separate clean checkouts on ports 4175 and 4173 respectively. Verify each checkout with `git rev-parse --short HEAD`. The revision variables are operator-supplied labels. The runner cannot infer a server's commit from its URL. Keep the same Chrome version, device and conditions. Set `PLANET_CHROMIUM` and run `npm run cadence -- --resume` in the foreground with the same exports. Use one writer per directory. A fresh run without this flag rejects existing trials.

The runner rechecks flight samples and compressed traces, compares settings and skips completed IDs. It writes the trace first, then the validated trial JSON, then atomically refreshes `results.json`. Failed measurements with a captured trace stay under `failed/` and are excluded from the index. A trace alone is preserved as an orphan when retried. The index can lag a completed trial. A missing trace, conflicting index, different revision or corrupt sample stops the run. Keep the original data for investigation. Use a new directory for changed builds or settings.

## Native performance

For a separate first-use diagnostic, run `node tooling/first-use.mjs` with the original build on `PLANET_BASE_PORT` (default 4175) and the revision on `PLANET_PORT` (default 4173). The probe alternates build order in four pairs. An unreachable color branch beyond the viewport gives the sky and foreground fragment shaders a new cache key in each tab. Record navigation to first readback and the first five draws including readback at 12,999 m and 600 m. Use ordinary, unmodified shaders for flight traces and full-buffer comparisons. The diagnostic only separates the location of first-use cost.

Use a visible, hardware-accelerated Chrome window. Keep it in the foreground. This example uses the macOS Chrome path and a fresh output directory. Set the path to the installed executable on other platforms.

```sh
export PLANET_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export PLANET_REVISION="$(git rev-parse HEAD)"
export PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080 PLANET_DPR=1
export PLANET_QUALITY=low PLANET_WEATHER=0 PLANET_FIXED_1080=1
unset PLANET_HEADLESS
run="$(mktemp -d)"
PLANET_TRACE=1 PLANET_WARMUP=1 PLANET_EVIDENCE="$run/flight" node tooling/continuous-flight.mjs
PLANET_TRACE=1 PLANET_WALK_PACE=normal PLANET_WALK_SWAPS=3 \
  PLANET_EVIDENCE="$run/walk" node tooling/ground-stream-soak.mjs
node tooling/presentation-feedback-cli.mjs "$run/flight/chrome-flight-trace.json.gz"
```

Repeat flight with `PLANET_WEATHER=1` for Storm, `PLANET_FIXED_1080=0` for preset scaling or `PLANET_WARMUP=0` for first-flight latency. Use a new output path per run. Repeat the walk with `PLANET_WEATHER=1` for Storm. Both commands accept `PLANET_PORT` to select a pinned local build. The walk records callback cadence separately from render entry, swap overlap and draw submission intervals. Inspect the actual drawing buffer and the flight and walk traces in DevTools.

Check `backgroundSamples` in `flight-timing.json`. Exclude runs with unfocused or hidden motion samples from the foreground comparison. The `motion` field combines callback intervals within descent and ascent, excluding the intervening idle time. Thresholds count gaps strictly greater than 33.3, 50 and 100 ms. The CLI reports feedback during both terrain transitions and whole phases. It separates events with missing identifiers, repeated sequences, distinct timestamps and pipeline state counts by report start time. A pipeline report can have no corresponding feedback, or several reports can share one sequence. These metrics cannot establish distinct displayed canvas frames.
