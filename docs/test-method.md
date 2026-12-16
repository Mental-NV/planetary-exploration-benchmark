# Verification method

Keep three gates independent:

1. **Functional:** The real orbit-to-surface-to-orbit buttons reach their endpoints and the ground controls respond. The numbered stills are separately sampled multiscale diagnostics, not frames taken from that flight.
2. **Continuous visual evidence:** Record an uncut fixed-seed round trip. Inspect it at ordinary speed and review the 16 km to 4.2 km terrain blend, in both directions. Check for horizon jumps, color shifts, cloud or terrain occlusion errors, cracks, and motion stutter. A low-resolution acceptance aid is not a polished video or a performance result.
3. **Performance:** Run separately with recording disabled. Document commit, seed, weather, renderer, browser, preset, viewport, DPR, actual WebGL buffer, and sample duration. Measure frame presentation and dropped frames in a foreground browser trace; report p50, p95 and tail counts. The optional rAF cadence sampler is a development check, not presented FPS or GPU time. A GPU timer query, when available, should be reported separately. Apple Silicon remains unverified until there is a measured on-device run.

`tooling/continuous-flight.mjs` uses headless Chromium and the real flight buttons. It saves the canvas recording via MediaRecorder and a phase/altitude-tagged callback log. Set `PLANET_STATS_ONLY=1` to skip recording and collect callback cadence only. The sample defaults to an 800 × 500 CSS viewport and Low; `PLANET_VIEWPORT_WIDTH`, `PLANET_VIEWPORT_HEIGHT`, and `PLANET_QUALITY` let you select other configurations. Neither mode certifies hardware performance unless independently validated on the target hardware.

Copy `tooling/blend-coverage.mjs` alongside the flight harness. The JSON reports the number of callback samples in the 4.2–16 km window and the longest gap overlapping that window, including entry, exit and pairs that skip it entirely. Missing brackets, fewer than two in-band samples, or a gap over 100 ms make visual evidence inconclusive. The 100 ms cutoff only rejects sparse evidence; passing it does not certify smoothness. Review both directions in the actual clip, and do not sign off if the recorder skips either transition. As a negative example, the milestone 12 log contains three descent and one ascent callbacks in the window, with overlapping gaps of 700 ms and 916.5 ms respectively. The endpoints passed; motion remains unverified.

## Atmosphere revision check

One full descent and ascent was recorded in Linux headless Chromium using ANGLE SwiftShader, the Aster seed, partly cloudy weather, Low, DPR 1 and an 800 × 500 CSS viewport (512 × 320 WebGL buffer). The full software run completed without browser errors. In the [review contact sheet](preview-flight-review.jpg), the blue sky fades in and out across the approach instead of switching with the local terrain. The cloud/terrain layering regressions pass at four altitudes. The cloud texture still shows ray-step artifacts, and the software recording sampled only five descent and three ascent callbacks through the terrain blend. This is not a smoothness sign-off or a hardware performance result.

## Regeneration resource regression

The WebGL test harness counts live objects by wrapping resource creation and deletion. Across six regenerations plus a ground render each, the settled counts were 50 buffers, 25 vertex arrays, and 3 programs, with no pending shader objects or WebGL exceptions. Total created buffers exceeded the live count because old terrain rings were deleted on regeneration. This check covers API object lifetime, not driver memory, garbage collection, or long-run GPU resource behavior.

## Local hardware reproduction

For a target-hardware check, set PLANET_CHROMIUM to the path of a locally installed Chromium or Google Chrome executable. The harness uses that browser without the bundled software-browser launch flags. Set PLANET_STATS_ONLY=1, PLANET_VIEWPORT_WIDTH=1920, PLANET_VIEWPORT_HEIGHT=1080, and PLANET_REVISION to the exact commit. Use a foreground visible browser, and do not record video in that run. Low and Medium can downscale a 1920 × 1080 viewport; only call a run native 1080p if the JSON reports a 1920 × 1080 WebGL buffer. PLANET_DPR, PLANET_QUALITY and the committed scene settings must be included in any comparison. The script measures callback cadence; use the browser's frame timeline for presented frames, and rely on WebGL timer results only when the extension returns non-disjoint samples.

## Cloud-compositor verification

The Low cloud pass marches into a 235 × 147 volume buffer when the main WebGL buffer is 512 × 320. This is roughly 21% as many cloud-ray pixels, not a measured frame-rate gain. A test compares visible terrain in clear and storm settings and confirms that a storm covers land viewed from inside the cloud layer, but does not cover the close ground when viewed from underneath. Six regeneration cycles retain the same 3 textures and 2 framebuffers, alongside the 50 buffers and 25 vertex arrays; the active program count is 5.

The fixed-view shader-cost harness is intentionally only a GL synchronization and error check on SwiftShader. In the cloud revision it did not show a reproducible gain from the reduced cloud buffer. Do not use that harness as a surrogate for browser presentation or infer a hardware price/performance result from software-renderer behavior.

## Low-flight terrain streaming

In headless Chromium SW rendering, with the simulation clock frozen, the test moves the camera to 115 m clearance near the edge of the loaded region and waits for a new local mesh. The world-position before and after the atomic swap matches within the 5 cm test threshold; the measured difference in the run was 0 m at reported precision. The check also cancels a staged rebuild via Reset and verifies orbital state. This is positional continuity at a selected point, not a frame-time or visually seamless mesh/prop replacement result. A second pass crosses the 7.6 km boundary using the normal flight keys, with the simulation clock frozen to retain the measured 4.09 m height correction. The first draw after the moving swap contains procedural instances. Ctrl + Shift brings the camera down to 2 m, measured from the actual world eye against the rendered mesh; Space lifts it again. The test verifies rendering state, not the absence of a visible hitch. Foliage-window overlap retains planet-fixed cell identities and reprojects roots onto the active mesh. Low submits fewer instances than High.


`tooling/low-flight-stream-smoke.mjs` complements the 115 m and 36 m checks. It places the airborne camera just inside the adaptive streaming radius, crosses it with the normal flight key, and descends with Ctrl. On the Aster seed in Clear/Low Linux Chromium (SwiftShader), swaps at 8, 12 and 22 m occurred at roughly 113 m, 219 m and 2.05 km from the old reference. First-frame change to the world eye was below 1 mm in all three tests; all three landings measured 2 m above their new rendered surface. The simulation clock is frozen for this geometry test, so it does not demonstrate uninterrupted image motion, frame pacing or the behavior of every seed.

`tooling/terrain-recovery-smoke.mjs` leaves the renderer clock running at a rough Aster mountain location. Starting at 8 m, it confirms that a higher replacement mesh is refused, uses Shift+Space to climb, verifies the eventual swap preserves the first-frame eye, and checks at least 2.2 s of post-swap motion. The signed height correction is rate-limited to 2 m per second of accumulated renderer time and actual sampled clearance stays at or above 2 m. The final Ctrl+Shift landing checks 2 m against the current mesh. This is one software-rendered terrain fixture, not evidence of presented cadence or overall smoothness.

## Grounded terrain streaming

`tooling/ground-stream-smoke.mjs` starts the Aster camera one metre inside the 32 m request radius and holds the normal strafe and boost keys through two successive terrain swaps without resetting. It checks the full look basis and limits displacement caused by the swap to 12 cm. The test samples actual eye clearance against the current mesh after both swaps, then confirms normal Space lift-off. The renderer clock is paused for geometry verification; this is not a test of frame pacing or indefinite walking. Set `PLANET_WALK_MOUNTAIN=1` for the separate mountain route.

`tooling/ground-stream-soak.mjs` runs the mountain or ordinary walk with the render clock active and defaults to 12 swaps. Use `PLANET_WALK_MOUNTAIN=1` for the mountain route, and run `PLANET_WALK_RESOURCES=1` separately so allocation instrumentation does not affect the timing comparison. On the Aster mountain route at Low (332 × 217 drawing buffer, headless Linux Chromium/SwiftShader), the median wall time from swap commit through prop preparation fell from 713 to 126 ms after prop-cell reuse. A previous gap summary attributed only intervals containing the swap start; it could miss the following interval containing the first draw. This does not affect the commit-through-props measurement. The soak now intersects full swap spans with adjacent render-entry intervals. These intervals are not presented frames. With allocation monitoring enabled on a separate run, handle counts settled at 50 buffers, 25 vertex arrays, four textures and three framebuffers. The starting pose restored the same 685,752 buffer bytes and 2,331,360 logical texture bytes after reset. These checks measure app-issued WebGL allocations, not JavaScript heap or driver memory.

Walking-specific ring staging now attempts one ring per idle callback and only continues the batch when the first work was short and the callback still has time. It does not preempt a ring partway through. In two private 12-swap Aster mountain runs per variant at the same preset, the longest measured staging batch fell from 151–160 ms to 66–75 ms; median time between the first and last staging batch grew from 642–688 ms to 1,218–1,244 ms. All four routes kept the 2 m clearance and accepted all 12 swaps without a refusal. Worst render-entry gaps in these runs were 0.91–1.26 s before and 0.53–0.60 s after, but non-staging gaps still occur and the paired routes are not identical frame by frame. A separate original-batching six-swap Chromium trace found multiple long gaps overlapping the SwiftShader GPU-service thread, outside measured app work. This is not native-GPU causality or smoothness evidence. Airborne staging still allows three rings per callback.

## Near-ground lighting
Run `tooling/shadow-smoke.mjs` with headless Chromium. At a frozen forest waypoint it captures the same sun angle and visible vegetation with shadows on, off, and back on. It checks that the image differs only when changing the shadow state, that shadows are disabled beyond their altitude window and at the site's darkest hour, and that WebGL reports no error. This validates rendered contribution, not lighting realism or hardware performance.


## Inland water
`tooling/inland-water-smoke.mjs` captures the default lake from 26 km, the near shore, inside the basin before and after a moving terrain rebase, and a dry control outside the basin. It measures the same world location against the active terrain triangles before and after the swap. One east-shore transect compares the interpolated mesh shoreline to the analytic profile within 250 m, and compares the lake surface within 0.35 m. The reference run measured a 22 m shoreline shift and a 3.9 cm surface height change at the sampled location. This is not a claim about every shoreline or about seamless motion. The optional `PLANET_REAL_LAKE=1` path uses the normal destination and descent controls to verify the 2 m landing near the lake.


## Mountain terrain and local light
`tooling/mountain-smoke.mjs` uses the real destination menu and Local light control. It compares three renders from the same world camera, verifies the slider against the computed local sunrise/noon/sunset values, and checks for browser errors. Optional `PLANET_REAL_MOUNTAIN=1` follows a normal descent to the default seed's selected mountain site and measures 2 m of mesh clearance. Unit tests cover destination selection for five seeds and the rising/setting derivatives of the computed sun angle.

## Seeded tributary

`tooling/river-smoke.mjs` uses the real destination menu, captures the regional shader at 58 km and the terrain mesh at 790 m, then puts the camera near the terrain boundary and crosses it using input. It measures the same world location before and after the moving swap. Both banks must remain dry, the center stays wet, and sampled mesh water elevation must stay within 4 m of the analytic profile in both meshes. `PLANET_REAL_RIVER=1` also flies the normal descent to the riverbank and measures 2 m above its rendered ground surface. In the Aster run the measured center moved about 1.68 m across the swap, both tested bank points remained dry, and the riverbank landing had 2.000 m of clearance. Unit tests check the mouth, uphill grade, dry edges and center samples in independent patch frames. This does not certify the full shoreline or flowing-water physics.

## Shared single-scattering atmosphere

`tooling/atmosphere-smoke.mjs` takes fixed matched views with clear weather at orbit, 38 km, 12 km, 2.7 km, ground level, and the same mountain view in three solar settings. The comparison uses the Aster seed, 800 × 500 CSS, Low, DPR 1 and headless Chromium. The [comparison stills](preview-atmosphere.jpg) are independent of the continuous clip. They show a broader, less sharply drawn horizon but also less contrast in the orbital landmass.

The [uncut flight contact sheet](preview-atmosphere-flight.jpg) samples one continuous canvas capture with the upgraded atmosphere on Linux Headless Chromium 158, ANGLE/SwiftShader, Clear, 640 × 400 CSS and a 409 × 256 Low buffer. The normal buttons reached 2.000 m above the rendered ground and returned to 50,000 km with no browser errors. The capture has 46 video packets across about 61 s, including a long start-up gap. The terrain blend had only three descent and one ascent callbacks, and the capture shows a second apparent horizon during the terrain handoff. This verifies behavior, not visual continuity or performance. `PLANET_WARMUP=1` prepares a ground draw before reset; `PLANET_WEATHER=0` selects Clear.

## Terrain handoff depth regression

`tooling/horizon-smoke.mjs` takes fixed, Clear Aster views of only the sky, the analytic globe, the opaque mesh, and the normal blend. Use `PLANET_HORIZON_PHASES=descent,ascent` for both camera bases. These isolated views revealed that the strongest extra band appeared only in the blend: the older path alpha-blended farther terrain triangles before nearer ones. The renderer now resolves mesh depth before applying the color blend, only within the altitude band. At 10 km before the fix, 11,169 CSS pixels in the sampled descent capture differed from the predicted single-layer RGB blend by more than eight levels. The corrected still had zero such deviations. See the [matched before/after images](preview-handoff.jpg). The live regression reads the WebGL framebuffer directly and checks the same single-layer invariant at 13, 10 and 8 km in both camera poses. Fixed poses do not prove all moving transitions are visually seamless; the extra draw submissions also do not imply any measured FPS effect.

## Graphics loss and repeated exploration

`tooling/continuous-flight.mjs` now fails on a lost graphics context or an invalid, blank framebuffer. It reads a small grid of rendered pixels and checks that the landing and orbital views differ. These checks complement the 2 m and 50,000 km navigation assertions. The readbacks are endpoint verification, not timing samples for presentation.

Copy `tooling/stability-soak.mjs`, `tooling/gl-observer.mjs` and `tooling/context-loss-smoke.mjs` into the temporary browser-test package and start the application. The soak optionally takes `PLANET_SOAK_CYCLES` (default 3). It compares the same seed, controls and viewport after complete repeated cycles, not arbitrary points with different allocations. The test records the sizes requested through the app's buffer and texture APIs, with 3 logical bytes per depth pixel, and counts live objects, framebuffer errors and context losses. It does not measure browser or driver memory, deferred frees, heap retention, or all possible WebGL allocation APIs. A separate test intentionally loses the context during flight and checks that the app freezes navigation, presents a Reload demo button and renders with a fresh context after reload. It does not promise automatic in-place recovery. In a negative control on milestone 11, the lost context still reported ready and descent altitude kept changing. The revised build freezes navigation and returns to a rendered orbit only after reload.

Reference run: 280.59 seconds after warm-up, three complete cycles in one Linux Headless Chromium 158 tab on ANGLE/SwiftShader. Each cycle used a real orbit→2 m→orbit flight, a moving rebase, a 720 × 450 High/Storm frame, and reset/reseed back to 640 × 400 CSS / 409 × 256 Low. Settled storage stayed at 556,776 buffer bytes and 1,607,344 logical texture bytes, with 50 buffers, four textures and three framebuffers. Buffer and texture peaks were 844,752 and 3,618,732 bytes respectively and did not rise after cycle 1. No context or WebGL errors; 21 framebuffer completeness checks. This is representative short-cycle evidence, not proof of indefinite stability, heap behavior, or hardware frame rate.

## Same-build scenic viewpoints

Run `tooling/scenic-gallery.mjs` next to the installed Chromium and Playwright QA dependencies while the local server is running. It captures the specification's 14 named views at one seed and one fixed simulation time. The default is High, DPR 1 and a 960 × 600 WebGL buffer; weather and lighting are listed per view. The optional QA URL exposes deterministic camera poses but uses the normal renderer. Capture tests verify a nonblank WebGL readback and context health for each scene, plus 2 m ground clearance, cloud-shell heights, twilight and night sun elevations, and visible biome labels where applicable. Read the resulting `gallery.json` and inspect the actual images; passing these checks does not prove visual fidelity or moving continuity.

## Offline terrain transition sequence

`tooling/clocked-handoff.mjs` uses the real Descend and Return controls with Playwright's virtual clock. Copy `tooling/blend-coverage.mjs` alongside it. The script advances the normal controller, reads the actual phase, clock time and altitude, and takes a canvas image after each draw. It checks ordered altitude changes, distinct frames, both terrain boundaries, no capture gap above 100 simulated milliseconds inside the blend, and the 2 m and 50,000 km endpoints. The default capture interval is 64 simulated milliseconds; the first reference run used 80.

The Clear reference used the Aster seed, headless Linux Chromium 158, ANGLE/SwiftShader, Low and a 256 × 160 WebGL buffer (400 × 250 CSS). It rendered 37 descent and 34 ascent images, including 19 and 15 in the 4.2–16 km blend, respectively. All 71 frames were distinct and both endpoints passed. A residual pale lower arc is visible on descent even before the blend starts; this is separate from the duplicate band previously fixed in the depth regression. This is a densely sampled diagnostic of the path, not a continuous wall-clock recording, a visual sign-off, or a hardware performance claim.

For the residual descent arc, run `tooling/limb-smoke.mjs`: it keeps the camera fixed while switching between the normal composite, analytic globe alone at 6 and 20 air samples, analytic globe with air disabled, and sky alone. The thin lower arc at 21.37 and 12.74 km aligns with the analytic land–ocean boundary and persists with air disabled. Increasing the air samples did not remove it. This separates that coastline from the M11 transparent-mesh artifact; it does not certify every horizon, seed, weather condition, or preset. See the [clocked handoff clip](preview-clocked-handoff.mp4), [selected frames](preview-clocked-handoff.jpg), and [matched isolation](preview-limb-isolation.jpg). The clip joins the two sampled windows; the cut between descent and ascent is intentional.

## Cloud-shell continuity at the inner tangent

`tooling/cloud-shell-smoke.mjs` reads the exact center of an odd-sized cloud buffer at a fixed 3.45 km camera altitude. Two QA modes separately encode the visible outer span and the sampleable distance to 0.1 km. Neither tangent ray hits the surface. The old march shortened at the inner boundary, jumping from 427.1 to 152.0 km; the corrected visible span goes from 427.1 to 427.4 km. At the second pitch, 11.6 km is clear cavity, so 415.8 km is sampleable. At 1.65°, 187.9 km of the visible span is clear. The shader allocates the same 12 High samples over the occupied segments and uses separate cover estimates on Low/Medium for disjoint segments. The center alpha stays nearly saturated at the original tangent pair, so this is not evidence that clouds look better. A downward ray still clips at sea level, the 7 m control stays cloud-free in the foreground, and the four-view Clear/Storm depth regression passes. Six matched High views had no pixels with any channel more than eight RGB levels from the previous build. This is not a GPU benchmark.

## Responsive console

Run `tooling/console-smoke.mjs` in the browser tools package. It uses the normal application entry point at 960×650, 375×667, 320×400 and 667×320. It checks sequential keyboard focus, touch taps for non-desktop viewports, collapsing and reopening, scrolling to the controls reference, switching to Low and observing its drawing-buffer width, hiding/restoring the HUD and console focus recovery on desktop. All four passed in Linux headless Chromium; they do not establish device or browser compatibility.

## Terrain texture and clearance

`tooling/terrain-detail-smoke.mjs` sets fixed forest, desert, highland-slope, ocean and regional cameras, then uses the live slider input path to switch texture strength between zero and one. Land images change without changing the saved camera, navigation or collision state. Both landings remain 2 m above the mesh; the region above the terrain blend and the fixed ocean control render identically. Compare with the previous source using `PLANET_DETAIL_BASELINE=1`. The prior, full and off images come from software-rendered Chromium at the same camera. Unit checks cover negative coordinates and crossing integer blocks. The separate moving-terrain test checks pose and actual mesh clearance through a streaming rebase; this is not frame-by-frame proof of texture or geometry continuity.

## Terrain swap viewing orientation

`tooling/rebase-view-smoke.mjs` records the last old and first new rendered view after a paused terrain swap at 115 m and an 8.25 km horizontal displacement. It projects three unchanged directions onto both view bases, normalized to 1080 drawing-buffer rows. This isolates camera orientation rather than comparing images of different mesh samples. The test uses an along-track camera, a cross-track camera and a rolled pose. With the previous yaw-only remap, the largest projected changes were 1.82, 0.63 and 1.76 px respectively, with no change in eye position. The full yaw/pitch/roll remap brings all nine projected changes below 0.00001 px. This is projection math on actual view states, not 1080p rendering or a claim that the transition is visually smooth. A separate motion test exercises normal input, 2 m landing, lift-off and cancellation after a moving terrain swap.

## Foreground Chrome hardware trace

Run this separately from the functional recording. Install the two browser-test packages in a temporary directory, copy `tooling/continuous-flight.mjs` and `tooling/blend-coverage.mjs` there, and start the same commit with `npm start`. On Apple Silicon with installed desktop Chrome:

```sh
PLANET_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
PLANET_TRACE=1 PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080 \
PLANET_DPR=1 PLANET_QUALITY=high PLANET_WEATHER=.38 \
PLANET_REVISION="<served commit SHA>" node continuous-flight.mjs
```

With a native Chrome path and no `PLANET_HEADLESS=1`, the trace run uses a visible browser. Keep its window foreground and avoid resize, screenshots, DevTools docking, or other work during the flight. The trace harness warms up before capture and disables compositor video and forced WebGL readbacks. It still checks navigation and context health. The output includes the actual drawing buffer, viewport, DPR, renderer, revision label, weather, and altitude-tagged callback samples. At 1920×1080 CSS/DPR 1, the preset math gives 1228×691 Low, 1593×896 Medium, and 1920×1080 High. Use the actual buffer in any reported result.

Load `chrome-flight-trace.json` in the Chrome DevTools Performance panel. The Timings track marks the first sampled entry and exit of the 16–4.2 km terrain blend for each direction. Inspect the Frames track within each pair of marks as well as over the whole flight. Record normal, partial and dropped frames and long presentation gaps where the trace supports them. Do not count raw PipelineReporter events as unique frames: Chromium can emit more than one report for the same sequence. If the track or presentation feedback is absent, mark those metrics unverified rather than treating callback cadence as presented FPS. Record ordinary-speed visual evidence separately including the low-flight patch swap. See [Chrome’s Frames track reference](https://developer.chrome.com/docs/devtools/performance/reference#frames).

The capture path was exercised in headless SwiftShader at 409×256 actual buffer. It wrote all eight time marks, trace frame events and valid endpoints, without video/readback or errors. That run does not qualify Apple Silicon or native 1080p.


## Cinematic camera route

`tooling/tour-smoke.mjs` uses the Aster seed, headless SwiftShader, the Low preset and a 640 × 400 CSS viewport (409 × 256 render buffer). It captures the actual renderer at 12 times on the production route, including the cloud shell, mountain glide, forest segment, low over ocean, ground sunset and wide lunar frame. It checks clearance over the ocean and the forest biome, and checks eye and all three view axes after Esc at nine positions. With `PLANET_REAL_TOUR=1` it also starts from the actual button, observes the low ocean phase and waits for the full wall-clock tour to return to orbit. Still previews at the scripted poses are not evidence of live cadence or motion smoothness.


### Cloud base and interior comparison

`tooling/cloud-structure.mjs` fixes the Aster camera, noon lighting and animation time, saves canvas-only images plus central premultiplied RGBA from the volume buffer. High at 640 × 400 CSS and render pixels, DPR 1, SwiftShader. Compare the same inside and offset cameras at 3.45 km, cloud-base views at 2.15 km with east offsets 2.1 km and 6.5 km, dense storm, above-cloud and ground controls. The new cells make the base boundaries visible in the two partly cloudy views; the storm interior remains relatively uniform. These are matched stills, not motion/performance evidence. `tooling/weather-smoke.mjs` checks that storm clouds obscure distant terrain but do not cover the near foreground below the shell.


## Terrain sample reuse comparison

Run `PLANET_BASE_CHECKOUT=/path/to/baseline node tooling/terrain-build-cost.mjs` with the pre-cache baseline (commit `af82d88`) checked out separately. The three Aster camera frames cover mid-latitude, highland and coast. It builds 21 rings per site, asserts exact equality of vertices, indices and reference centers against the baseline, and alternates 10 timed builds per version after the equality warmup. It reports process CPU and elapsed wall time separately. This isolates terrain construction; it excludes GPU upload, viewport drawing, browser frame pacing and macOS performance.

One cloud Node 24.24 run with 10 builds per version measured median CPU time of 107 → 82 ms (mid-latitude), 360 → 209 ms (highland), and 101 → 60 ms (far shore), with exactly equal geometry in all three. Other concurrent work can affect wall-clock time; these numbers are not frame times or a native-device benchmark.

## Matched highland material checks

At the same viewport, seed and settings, run `PLANET_DETAIL_BASELINE=1 PLANET_EVIDENCE=/tmp/aster-mountain-before node tooling/terrain-detail-smoke.mjs` on the baseline source with the current harness and QA pose helper. Then run without `PLANET_DETAIL_BASELINE` against the candidate. Compare unlike material only at matched camera poses; inspect the forest, desert, ocean and 19.5 km neutral controls for unintentional changes. The after run also checks the terrain-detail slider. Run `PLANET_REAL_MOUNTAIN=1 node tooling/mountain-smoke.mjs` separately for the real destination control and landing. These checks do not substitute for live native playback across altitude bands.


## Live transition review, High/Clear and High/Storm

Recorded two actual control-driven 50,000 km → 2 m → 50,000 km round trips of the M34 renderer with the raw-save harness change, default Aster seed, and a 360 × 225 CSS viewport and drawing buffer. Both passed the 25-pixel endpoint check and reported no browser errors. The [contact sheet](preview-flight-transition.jpg) uses five nearby decoded video frames per direction and weather; approximate altitudes come from the nearest sampled callback, not synchronized frame metadata. The sampled Clear frames show the pale distant coastline during descent; in Storm the cloud veil gives way to the surface on the way down and to the cloud tops on the way up. No obvious duplicate horizon appears in the selected scenes. Neither the contact sheet nor the WebM is a display-level cadence measurement.

| Condition | Descent: in-band callbacks / largest overlapping gap | Ascent: in-band callbacks / largest overlapping gap |
|---|---:|---:|
| High/Clear | 16 / 267 ms | 16 / 83 ms |
| High/Storm | 10 / 317 ms | 8 / 183 ms |

Three traversals were too sparse for live visual sign-off under the harness's 100 ms evidence rule. The denser Clear ascent is a reference, not a native FPS or scene-cut pass. Compare hardware playback and compositor presentation before making either claim. A separate Low/Clear trace deliberately injected a 16-second launch delay with the normal no-hold gate enabled. It reached both endpoints safely and exited nonzero on that gate, preserving the raw settings, hold and readiness marks, samples and Chrome trace, while writing no success JSON.
