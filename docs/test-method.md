# Verification method

Keep three gates independent:

1. **Functional:** The real orbit-to-surface-to-orbit buttons reach their endpoints and the ground controls respond. The numbered stills are separately sampled multiscale diagnostics, not frames taken from that flight.
2. **Continuous visual evidence:** Record an uncut fixed-seed round trip. Inspect it at ordinary speed and review the 16 km to 4.2 km terrain blend, in both directions. Check for horizon jumps, color shifts, cloud or terrain occlusion errors, cracks, and motion stutter. A low-resolution acceptance aid is not a polished video or a performance result.
3. **Performance:** Run separately with recording disabled. Document commit, seed, weather, renderer, browser, preset, viewport, DPR, actual WebGL buffer, and sample duration. Measure frame presentation and dropped frames in a foreground browser trace; report p50, p95 and tail counts. The optional rAF cadence sampler is a development check, not presented FPS or GPU time. A GPU timer query, when available, should be reported separately. Apple Silicon remains unverified until there is a measured on-device run.

`tooling/continuous-flight.mjs` uses headless Chromium and the real flight buttons. It saves the canvas recording via MediaRecorder and a phase/altitude-tagged callback log. Set `PLANET_STATS_ONLY=1` to skip recording and collect callback cadence only. The sample defaults to an 800 × 500 CSS viewport and Low; `PLANET_VIEWPORT_WIDTH`, `PLANET_VIEWPORT_HEIGHT`, and `PLANET_QUALITY` let you select other configurations. Neither mode certifies hardware performance unless independently validated on the target hardware.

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
