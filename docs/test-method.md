# Verification method

## V2 evaluation

Use this section with the [v2 specification](benchmark.md) and [scorecard](acceptance.md#v2-scorecard). It defines the new tests. The existing scripts cover parts of these tests. Keep raw captures and traces in the ignored `evidence/` directory or in temporary storage. Summarize the current results in the scorecard.

### Freeze inputs before comparing

1. Pin the starting and candidate revisions. Start each clean checkout with `npm start`, block all non-local requests, check console and shader errors, and run `npm test`. Capture the untouched startup screen before opening panels, selecting a destination or warming caches.
2. Use the exact seed strings `Aster`, `Voyager`, `Night` and `123`. For a blind comparison, have the evaluator draw two additional seed strings once after freezing the builds. Reuse them on every entry and publish them with the results. A missing destination is a recorded outcome. Do not silently replace the seed.
3. Save a manifest per run with build and generator versions, device/GPU, OS, browser and backend, power and refresh mode, CSS viewport, DPR, actual buffer sizes, quality, seed, route, world positions and basis, projection, simulation times, light, weather, inputs, capture method, sample counts, omissions and errors. Mark warm-up, diagnostic overrides and software rendering. Preserve failed runs.
4. Compare visuals at High, 1920 × 1080 actual pixels, DPR 1, identical settings and a fixed clock for matched stills. Use the same generation version for geometry comparisons. Treat an intentional generation change as a separate world comparison. Never substitute a new destination for a frozen coordinate in a renderer comparison.

### Routes and measurements

| Run | Procedure | Evaluate |
|---|---|---|
| Default round trip · C1 | Aster, Automatic, normal buttons, no reset. Fly Clear, then repeat separately in Storm. Walk at normal speed for 120 m, lift off, land and return. Repeat in the same tab. | Record both endpoints, all eight altitude bands in both directions, cloud entry and exit, terrain changes and the first manual input. Check actual eye clearance against drawn triangles. Inspect continuous playback at normal speed. |
| Explicit selection · C2 | Test the baseline ocean point, a temperate forest, a mountain ledge, a bank, a night-side land point and a miss outside the disc. Include off-center hits after zoom, rotation and resize. | Save the original ray, visible surface hit, offered alternatives, confirmed target and arrival. Measure reprojection in buffer pixels and ground error as `R × atan2(length(cross(a,b)), dot(a,b))` for unit directions. Repeat the visit after reseeding away and back. |
| Landmark journey · C1, C2, W1, W2 | On each reference seed, select the bank by its river mouth in low orbit. Descend through broken clouds, walk 1 km upstream, lift to 100 m clearance, fly 50 km and reverse to the start. Climb back to orbit. Repeat the pick and descent on the two blind seeds. | Keep one uninterrupted input-driven run per seed. Track a bend, a ridge and the river mouth whenever each resolves to at least 4 pixels and is visible. Compare against the same projected anchors with weather disabled in a separate replay. Check stream backlog, collision, wet/dry state, stable plant IDs and revisited coordinates. |
| Edge cases · C1, W1 | Cross ±180° longitude, both poles, all cube-face edge orientations and corners if used, and the local/global transition at 18–23 km or its successor. Reverse during pending terrain work. Test exact pole vectors separately. | Finite orthonormal basis, continuous heading, complete edges and no stalls at the site limit. Test pause/resume, boost, rapid descent, input blur and roll. Inspect fixed-pose pairs immediately before and after replacement. |
| Tour and UI · E1 | Run the entire tour in real time. In separate runs interrupt during cloud entry, low flight and both regional transfers, including immediately before and after each transfer. Try all shortcuts and adjust each setting independently. | Verify control on the next input, camera and environment continuity, shot coverage and duration. Check startup, selection and hidden HUD at desktop size and 320 × 400. Keep an uncut capture separate from timing. |

For small screens run `node tooling/compact-smoke.mjs` and `node tooling/console-smoke.mjs`. Compare the projected globe radius with the closest point on the console. Double-click the centre at startup, then check the marker, selection message, hidden HUD and focus restoration. Expand the console, resize with focus on the tour button, weather selector and seed field in turn, then Tab through the controls with Environment open. Each focused control must receive a hit at its centre. Collapse again and start a flight. Use `PLANET_BASELINE=1` on the first script to record startup overlap on an older build.

Run `node tooling/environment-smoke.mjs` for isolated changes to the environment controls. Hold the clock at 35 s and the drawing buffer at 1920 × 1080. Read RGB immediately after each control event. Require a difference of at least four levels in a channel on more than 100 pixels. Restore the setting, then require the original view, light and image exactly. Use orbit for graphics, weather, sun, exposure and field of view, the sea for waves, the forest for materials and objects, and both forest and the cloud layer for wind.

For global navigation run `node tooling/great-circle-smoke.mjs` with the local demo and `PLANET_CHROMIUM` set. Cross 23 km upward and 18 km downward at each site. Subtract the commanded change in height before comparing eye positions across a tick. At 800 km hold W, D and Shift at speed scale 6 for 306 virtual ticks of 50 ms. Define the great-circle plane using the initial radial and the intended diagonal travel direction. Check signed progress, perpendicular distance scaled to the planet radius and the camera axes against rotation in the original plane.

Run `node tooling/reentry-smoke.mjs` for free flight into a different site. Use `PLANET_RECORD=1` for a baseline lacking preparation. Offset the camera 26 km east and 3.5 km south at 44 km, enter global flight and hold Ctrl to 15 km. Record every animation callback without pixel reads. Compare the longest interval from one sample before the first local pose through two samples after that pose. Check radial progress, lateral drift within 1 cm, active worker preparation, completed mesh and GL status. In a separate virtual clock run hold worker replies during steering, **O**, **R**, a preset change, a forced late crossing and a turn with Ctrl still held.

Repeat with `PLANET_GLIDE=1` for powered forward flight. Hold Arrow Up throughout descent. Require at least 15 km of travel by first local entry, monotonic radial descent up to that point and less than 1 cm deviation from the plane through the global starting eye, forward axis and planet centre. Record the horizontal offset from the prepared origin separately. After local entry the eye follows terrain and radial altitude can increase.

For a terminator crossing run `PLANET_CLIPS=1 node tooling/terminator-smoke.mjs` at 1920 × 1080 with `PLANET_CHROMIUM` set. Use `PLANET_RECORD=1` to log a build without the radial height fix. Align with the sun at 36 km, select automatic exposure, allow 4.8 s of adaptation and fly forward and back at maximum boosted speed, with 336 simulated ticks of 50 ms each way. Check both the subsolar angle relative to the local horizontal and the disc crossing the geometric limb. Record mean luma and pixels at or above 250 in the central 720 × 720, verify equal camera paths across weather and require radial drift within 1 cm. The regression limits are 0.005 exposure change and three average luma levels per tick. The optional PNG sequences sample every fourth tick.

For the default round trip use a running demo and set `PLANET_CHROMIUM` to an installed Chrome executable. Choose fresh output directories for each comparison.

```sh
export PLANET_HEADLESS=1 PLANET_FIXED_1080=1 PLANET_QUALITY=high
export PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080
export PLANET_FLIGHT_WALK=1 PLANET_VERIFY_REENTRY=1
PLANET_WEATHER=0 PLANET_EVIDENCE=evidence/default-clear node tooling/continuous-flight.mjs
PLANET_WEATHER=1 PLANET_EVIDENCE=evidence/default-storm node tooling/continuous-flight.mjs
```

Each run saves two canvas recordings and two controller logs. Check samples within 10% of each target altitude in both directions. Require at least 120 m travel at median 4.7 m/s, three walking swaps, a manual lift to 15 m, a Tab landing and recovery of the original tracked GL allocations after each return. The recordings include diagnostic readback and resource tracking. Use a separate run for native performance.

For the two draws in the endpoint callback run `node tooling/endpoint-smoke.mjs`. Set `PLANET_RECORD=1` for the earlier build. In separate High 1920 × 1080 flights use Automatic in Clear and the Aster ocean at 17.762°, 30.367° in Storm. Enable auto exposure and the 900× day cycle. An observer in the flight callback saves the view and environment immediately after the final programmed draw and again after the first manual draw. Check the eye within 1 cm, axes and vertical field of view within 0.05°, the same clock, light and exposure, the ground or hover state at 2 m and both returns to orbit. The observer reads no pixels between draws.

For a single night round trip per weather setting, use the same commands with `PLANET_VERIFY_REENTRY=0 PLANET_NIGHT=1`. Record the sun at every camera pose and verify the site stays on the night side. Check automatic gain against the ground and orbit targets and report its largest step. Separately run `node tooling/night-cloud-smoke.mjs` to hold exposure at one in a storm. Compare the central 128 × 128 pixels and centre opacity at midnight and noon. The nighttime green mean should remain above five levels and below one quarter of noon at these four sites. Require less than two levels between HDR and fallback nighttime channel means.

With FFmpeg installed, run `node tooling/playback-continuity.mjs recording.webm` with one or more uncut captures. Keep the time base and scale each decoded frame to 320 × 180 with area averaging. The script records presentation timestamps, range, mean luma and mean absolute change in luma from the preceding frame. Inspect the eight largest changes at least a second apart in the original footage. The statistics locate possible interruptions. A rapid flyby can also cause a large change.

For a real-time decoding check, run `node tooling/playback-realtime.mjs recording.webm` with the same files. In Chrome each local file plays once at normal speed. Compare wall time with the media duration and check for waits, stalls or seeks after playback starts. Save the playback frame counts and dropped frames separately from game diagnostics. Review the original images for visual continuity. Smooth decoding alone cannot establish that the camera stayed continuous.

For the sea-to-sunset approach use `PLANET_BEACH=1 PLANET_QUALITY=high node tooling/tour-smoke.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. From 94 to 101 s sample the rendered camera and waterline at 24 Hz, including both endpoints. Check a single wet-to-dry transition and peak eye speed below 42 m/s for these seeds. Record the uncut Aster tour separately with `PLANET_CLIPS=1 PLANET_EXPECT_STAGED=1 node tooling/tour-stream.mjs`.

Run `PLANET_SEED=Aster node tooling/landmark-journey.mjs` with the local demo and `PLANET_CHROMIUM` set. Give each run a distinct `PLANET_EVIDENCE` directory. The default uses High, Partly cloudy, 1920 × 1080 and 50 km legs. A shorter diagnostic can set `PLANET_LEG_METRES=5500`. The script selects a point 250 m beyond the right edge of Reed, 6.5 km upstream from its mouth. It uses real pointer and keyboard events at speed scale 6 with Shift held during travel. It records stops, callback gaps, clearance, stream state and swap times. After returning, it compares the wet/dry state at the original flight start and packed roots within 60 m. The 50 m return radius and 5 cm root comparison are diagnostic limits. Screenshots and GPU readback exclude this run from P1 presentation results.

Run `PLANET_SOURCE=checkout PLANET_EVIDENCE=tracks node tooling/landmark-projection.mjs run/journey.json` against the checkout used for the recording. Multiple paths can share a checkout. The script checks the logged generator and resolution. It projects the outlet, bend and ridge at the logged samples and on both sides of each swap using that frame's complete basis and lens. Compare a centre inside the image and a nominal projected diameter of at least four pixels. Inspect the saved tracks for missing samples or one-sided appearances. No terrain or cloud occlusion is inferred from projection alone.

For a separate visibility run, set `PLANET_VISIBILITY=1` for both commands. At intervals of at least 200 ms, replay the visible scene passes in Clear immediately before Partly cloudy when an anchor projects into view. Keep the same geometry, pose, light and clock. A 3 × 2 diagnostic buffer samples 24-bit logarithmic depth, filtered cloud opacity and displayed RGB at the containing pixel centre. Cross-check RGB against the actual canvas at intervals of at least 2 s. Require matching depth across weather and a maximum one-level RGB discrepancy. Classify depth as aligned within the larger of 0.5 m and two projected pixels at the expected forward distance. Report missing orbital depth separately. Opacity through 25/255 counts as open and 230/255 or more as opaque. The extra draws and readbacks exclude these runs from timing results.

Use `PLANET_RIDGE=1 PLANET_SEED=Night node tooling/landmark-journey.mjs` to append a ridge crossing after revisiting the bank. This enables visibility sampling. The selected ridge centre and both flank samples must be dry. Approach from both directions at 220 m clearance and require an open, depth-aligned observation on each approach before returning to orbit. Keep this detour separate from the 50 km river legs when comparing flight times.

**C1.** Compare poses on each side of a controller change at the same simulation timestamp. Use Euclidean eye distance in metres, and for each normalized axis use `acos(clamp(dot(before,after),−1,1))` in degrees. The vertical FOV in the current renderer is `2 × atan(lens/2)`. Inspect adjacent displayed frames as well. Ordinary flight displacement between timestamps is a different quantity.

**C2.** Run `node tooling/bank-pick-smoke.mjs` to rotate and zoom to 400 km, then double-click seven rays across each reference river at the −30 km station. Compare the projected target and marker center with the click. An integer click falls between four pixel centers. At least one neighboring surface-mask pixel must agree with the selection label. Check both land and water in every group. The numerical [ray sweep](../test/navigation.test.js) also covers a wider lens and a 23 km test view. Use `node tooling/target-smoke.mjs` for the real-time bank landing and coordinate replay.

Run `node tooling/destination-replay-smoke.mjs` for the five Aster selections and sky miss. A virtual clock advances the normal flight after the terrain worker settles. Repeat each selection from saved six-decimal coordinates after regenerating Night and Aster. Compare 61 fixed world directions on the drawn terrain within 5 cm, then bisect the Reed wet/dry crossing 16 times. Read packed instance buffers after upload and recover the planet cell from each root within 100 m of the original target. Check cell identity, kind, size, seeded variation, yaw and horizontal position independently of upload order. The readback is for QA only.

**W1.** Reuse the four site directions from the [baseline calculation](#terrain-and-picking-probe). At each site, aim the camera horizontally at 240 m clearance and measure the active triangles against the dense procedural reference. Use the specified 1–12 km depth interval, 61 columns, 5 m spacing and nearest-rank p95 separately per seed. Repeat at 2.5 m to check convergence near the limit. Keep the reference generator fixed and report maxima. For a new renderer, replace the mesh query with the candidate's visible triangles including morphs. Never query the reference on both sides. For shoreline and ridge motion, freeze the eye, projection, time and wind, render both representations and compare corresponding edge masks in both directions by nearest edge distance. Exclude foam and plants from masks. Inspect the normal composite separately.

For the W1 transition check, use the static mean-water boundary with wave displacement disabled. Report the maximum edge shift in each direction separately from the p95 ridge error. Inspect the animated version for visible seams and phase resets under V2c.

Run `PLANET_CLIPS=1 PLANET_TIERS=low,medium,high,ultra node tooling/sea-limb-smoke.mjs` to check the ocean horizon below the blend. The control can use `PLANET_RECORD=1`. Look south at the Aster sea site in Clear, 1920 × 1080 at DPR 1. At fifteen heights from 2 to 4,200 m compare the full normal render and the local mesh with only sky behind it. Check color and the surface mask with waves off. Require no sky gaps and compare the last surface pixel in each column with the sea tangent. For camera position `p` in radii the cosine of the tangent direction with the radial axis is `−sqrt(1 − 1 / dot(p,p))`. Scale residuals by the unnormalized ray length and vertical focal length in pixels. Take nine timed redraws with one-pixel readback at 7 m. Repeat the color comparison on High for 96 frames at 24 Hz, yawing and pitching above moving swells.

Run `node tooling/ridge-transition.mjs` to compare each of 1,920 columns at the six [mountain sites](../tooling/ridge-sites.mjs). Test descent, ascent and a southward view at 4.5, 10 and 15.5 km. Require identical poses and environments, a visible skyline with no sky holes below it and no more than 2 px vertical shift. The far layer includes the skyline geometry used in the production composite. Use `PLANET_CLIPS=1 node tooling/ridge-motion.mjs` for the Survey-f82229cb90 return flight and samples 1 cm on each side of the three transition heights. Check the masks and normal color separately. Run `PLANET_HORIZON_PHASES=descent,ascent PLANET_HORIZON_ALT=17500,15500,13000,10000,8000,4500 node tooling/horizon-smoke.mjs` for the small Low composite and draw counts.

Repeat both ridge probes with `PLANET_QUALITY` set to each of `low`, `medium`, `high` and `ultra` and `PLANET_EVIDENCE=evidence/ridges/$PLANET_QUALITY` after setting the quality. Run `node tooling/ridge-presets.mjs` with the evidence root set to `evidence/ridges`. Compare each preset to High at identical camera poses and times, checking the two isolated layers and the composite skyline separately. Require no holes and at most 2 px vertical shift. Inspect the color frames separately for changes to lighting and haze.

For a moving local origin, run `PLANET_TIERS=low,medium,high,ultra node tooling/ridge-swap-smoke.mjs`. On each mountain approach the same point from 1,205 m east and west at 240 m and 1 km clearance. Look south with the default lens. At 240 m pitch up 0.26 rad on Voyager and Survey-f82229cb90 to fit the crest. Pause at the worker commit after the clearance check and compare the outgoing and first incoming masks. Check all three basis axes, the eye, the lens, the old-height weights and the absence of holes. Require the maximum nearest skyline distance from the highest surface pixel per column to be at most 2 px in each direction. `PLANET_RECORD=1` saves out-of-tolerance distances from the control. Repeat with `PLANET_TURN=1`. Build the outgoing terrain facing north and turn south before requesting the replacement. Compare the same outgoing and incoming camera bases on both builds.

Run `PLANET_TIERS=low,high node tooling/ridge-flight-smoke.mjs` for two 1 km clearance flights. The pilot moves left for 96 steps and right for 96 at 40 ms per step. Check the real worker swap, intermediate weights and reversals of skyline movement at fixed columns. In a separate measurement within the same flight, decode the 24-bit scene depth at each highest terrain pixel, recover its world point, then project it into both adjacent views. Search within three columns of each projection. Report misses over 2 px on either side and on both sides separately. A one-sided miss may indicate an occlusion. Require no isolated two-sided miss on these routes. Use `PLANET_RECORD=1` to measure a baseline and `PLANET_CLIPS=1` to save a separate color run with the normal compositor.

Run `node tooling/shoreline-smoke.mjs` against the local demo with `PLANET_CHROMIUM` set to a Chrome executable. The `?qa&edges` shader path colors the normal wet/dry decision and the sky before lighting. The script disables clouds, waves, wind and vegetation, then isolates the two terrain passes with matching poses and clocks. It saves the masks and a separate run of the normal composite at High 1920 × 1080. The water pixel adjacent to land identifies a shore. The surface pixel adjacent to sky identifies a horizon. [Edge distances](../tooling/edge-distance.js) use four-neighbor boundaries and Euclidean nearest matches in both directions. An absent edge is unmeasured. Missing required edges and one-sided disappearances fail the check.

Use `PLANET_SHORES=all node tooling/shoreline-smoke.mjs` for Reed and Vale on every reference seed. At 6.5 km upstream, point straight down and then toward the river mouth at each of 4.5, 10 and 15.5 km. Require a resolved shoreline in all 48 pairs. Check the original descent and ascent separately for the sea horizon.

Use `PLANET_SHORES=springs node tooling/shoreline-smoke.mjs` for the same three nadir heights 850 m downstream of each source. Compare all 24 shoreline pairs. Run `node --test test/headwaters.test.js test/inland-water.test.js` to check the analytic profile and the drawn Voyager channel across terrain frames at each quality.

Use `PLANET_SHORES=survey node tooling/shoreline-smoke.mjs` for the mouth, overhead and source checks on both survey seeds. Use `PLANET_SHORES=inland` for the southern lake margin and confluence on both rivers of all six seeds. Give each run its own `PLANET_EVIDENCE` directory. Require comparable edges in all 36 survey and 72 inland views.

Use `PLANET_SHORES=forks` to centre both passes on the tributary at station −31 km in each of the twelve basins. Require water at the centre of each image as well as comparable shorelines in all 36 pairs.

For the oblique control run `node tooling/fork-tip-smoke.mjs`. Look upstream from station −30.7 km on Night Reed. Sample 331 sections at 10 m spacing, including the rounded tip. Project five wet and two dry probes per section into the regular composite at 900 m and 1.5, 2 and 3 km, then into both passes at 4.2, 6.5 and 10 km. Check the rendered mask and underlying mesh separately. A red pixel over a wet triangle fails even when both layers agree.

Run `node tooling/estuary-smoke.mjs` to compare each pass with the generated waterline independently. On both flanks of each reference river, test 25–975 m upstream at 50 m intervals and 30–1,030 m beyond the nominal bank at 40 m intervals. Exclude a location if the waterline changes sign or comes within 30 cm of zero on a 3 × 3 stencil at 5 m spacing. Project the retained locations using the same datum as the orbital picks. Require the containing pixel to match the generated wet/dry state on both passes.

Run `node tooling/collision-smoke.mjs` to reproduce a boosted near-ground crossing on seed `123`. The virtual clock advances 50 ms per tick. The pilot accelerates at speed scale 6 with Shift and D held. The probe then places the moving eye 2.415 m west of the crest and records the next three steps. Rebuild the same near rings and sample 1,001 points along each chord. Require forward progress over the crest and positive clearance throughout. The synthetic and reverse-path checks are in [terrain-sweep.test.js](../test/terrain-sweep.test.js).

Run `node tooling/momentum-smoke.mjs` to interrupt the tour at 18 times. Estimate each world-space velocity from the preceding 1 ms. Compare with the first 16 ms of manual travel using a virtual clock. Multiply incoming velocity by `(1 − exp(−12 dt)) / (12 dt)` for the expected mean after intentional braking over `dt` seconds. The diagnostic flags a velocity error over 3% of incoming speed or an axis-rate error over 0.003 per second plus 3% of the incoming rate. These thresholds apply to this diagnostic. The same-time pose limits still apply independently.

Run `node tooling/ridge-error.mjs` and `PLANET_PROFILE_STEP=2.5 node tooling/ridge-error.mjs` for the four reference sites and both frozen survey mountain sites. Retain the full projections in the summary statistic and also report p95 for the visible subset. Fail if a reference column leaves the frame, if only one of a pair is visible, if they leave on opposite sides, or if no crest remains visible. In High both p95 values must meet the target.

For the [tour check](../tooling/tour-smoke.mjs) use a new `PLANET_EVIDENCE` directory per run. Capture the six-seed shots separately from the real-time tour. With multiple seeds the interruption and optional live checks use the last one. Check the biome at 72 s, the sea at 94 s and the ground at 101 s. The 45 s eye should be within 2.5–5.3 km of mean radius. Inspect entry and exit separately. The live timeline records changes of the displayed shot title. The optional recording captures only the canvas.

```sh
PLANET_EVIDENCE=evidence/shots PLANET_QUALITY=high node tooling/tour-smoke.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c
PLANET_EVIDENCE=evidence/director PLANET_QUALITY=high PLANET_REAL_TOUR=1 PLANET_CLIPS=1 node tooling/tour-smoke.mjs
```

For the [live transfer check](../tooling/tour-stream.mjs) run `PLANET_EXPECT_STAGED=1 PLANET_CLIPS=1 node tooling/tour-stream.mjs` with a fresh `PLANET_EVIDENCE` directory. To compare a synchronous build omit `PLANET_EXPECT_STAGED` and set `PLANET_PORT` to its server port. This starts the tour with **C** from a cold Aster tab, records callback intervals over 50 ms, counts completed site builds and checks for missing local terrain. Inspect the video timestamps separately. Run `node tooling/tour-cancel-smoke.mjs` to withhold worker responses, interrupt both transfers and reset during preparation. This fault check uses a virtual clock.

With `PLANET_IDLE=1`, time each idle callback and record which placement anchors it changed. Match work to gaps by comparing the start and duration of the callback with each interval ending at `ms`. Use a separate run without recording to limit encoder interference. While the surface is visible, estimate the horizontal draw radius for each band as `sqrt(range² − altitude²)` over flat ground. Subtract this and the horizontal camera offset from the placement radius. A negative margin indicates potential missing coverage. Add `PLANET_EXPECT_COVERAGE=1` to require zero negative margins in all four bands. Slopes, occlusion, tree height and distance fades still require visual inspection.

Run `PLANET_CLIPS=1 node tooling/deposition-smoke.mjs` with different `PLANET_EVIDENCE` directories and server ports (`PLANET_PORT`) for each build. Set `PLANET_COMPARE` to the earlier `sections.json` on the second run. The test compares the camera, environment, generator, bank colours and plume. Bend strips span ±300 m along the basin axis. The side is inferred from the second difference of the channel centre. The two motion sequences each travel downstream for two seconds and then rewind. Review the glint separately from the bank colours.

### Watershed cross-sections

**W2a · Drainage.** Trace both catchments per reference seed and repeat on the blind seeds. Check confluence IDs, cycles, continuous wet beds, lake levels and spill elevations. Sample the main stem every 100 m and tributaries every 50 m, including junctions and tile edges. Refine around suspected gaps. Report the largest downstream rise against the 5 cm tolerance.

Run `PLANET_TIERS=low,medium,high,ultra node tooling/river-transect.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. Trace from 50 m below each spring or ice terminus to 12 km past the mouth and along each fork from the −24 km station to its confluence. Join points separated by up to 50 m along the basin axis. Build rings in alternating order around consecutive 2 km sections. Clip the chords against indexed triangles in each local frame. Both ends of every span must have negative signed waterline. Allow at most 10 µm of numerical gap. Include any interior minimum in radial distance when measuring the largest downstream rise from the preceding low point. Require at most 5 cm of rise, height difference at a ring join or change of level when changing frames.

**W2b · Geographic plausibility.** Plot longitudinal bed and mean-water profiles from the headwaters through the actual coastline. Compare them with the surrounding relief. Inspect the lake rim for unintended lower exits and compare snow and planting on opposite sides of a ridge. Record width, gradient and the location of each change in channel shape.

- Cut transverse profiles through the lake, spillway, confluence, last bend, named landing, mouth and offshore continuation. Include both banks and enough terrain to reach the valley sides or open sea. Save bed height, water level, wet/dry state and the original terrain before river shaping where available.
- For Reed and Vale, use the basin axes in metres. From 20 km upstream to 12 km seaward of the nominal mouth, step 100 m along the basin axis. At each station sample every 25 m across ±4.5 km from the channel center. Include the exact bank edges and extend the section where necessary. Keep the 6.5 km upstream landing section as a separate regression check.
- Flag an elevated channel with sea on both flanks. Trace adjacent sections and inspect an oblique view to distinguish a real headland or delta from a narrow artificial embankment. Reject sustained river fill over open sea or banks extending offshore beyond the outlet. A single flank sample cannot establish the shape of a valley.

Run `node tooling/watershed-profile.mjs` to write the eight outlet grids, eight upstream files and a summary to `evidence/watershed/`. To repeat the six-seed survey use `node tooling/watershed-profile.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. Missing sites appear in the summary. Each upstream file includes the main stem from the last 100 m station below the source to 12 km offshore, the fork and transverse cuts at the lake, spillway and junction. Grade is the water drop divided by plan distance from the preceding station on the same reach. Width is the nominal channel half-width, omitted inside the lake interval.

The `-sides.csv` files record the visible surface at ±3.5 channel half-widths from the stem and tributary every 100 m. Use the higher of water and bed at each flank. Compare the water level at the centre to the higher flank and flag excesses greater than one nominal channel depth (24 m) for review. This additional regression check concerns inland fill. Keep the offshore checks separate. Set `PLANET_SOURCE` to a previous checkout to compare profiles. Run `node tooling/valley-smoke.mjs` on each build with separate output directories and `PLANET_PORT` set to the corresponding server. Inspect both Night fork paths and the Voyager, 123 and second survey spillways from 3 km above mean radius.

With the demo running, set `PLANET_CHROMIUM` to a local Chrome executable and run `node tooling/watershed-smoke.mjs` for High 1080p oblique views of both Aster outlets, landing sites and former bank stations. Set `PLANET_EVIDENCE` to a different directory per build. Compare the old station at the same basin coordinates separately from the relocated landing.

<details>
<summary>Reproduce the river profile table with Node from the repository root</summary>

This probe samples the center and endpoints of every section. It prints the landing values and longest flagged interval in the [scorecard](acceptance.md#river-profiles). Passing `null` to `relief` disables the basin carve in `aster-3`. Use the full transverse profiles and rendered views for the geographic review.

```sh
node --input-type=module <<'NODE'
import {seedFromText} from './src/world.js';
import {relief} from './src/landing.js';
import {basinForSeed, riverCenter, watershedDirection, localWaterLevel,
        waterlineFor} from './src/inland-water.js';

for (const name of ['Aster', 'Voyager', 'Night', '123']) {
  const seed = seedFromText(name), primary = basinForSeed(seed);
  for (const b of [primary, primary.secondary]) {
    const sea = d => {
      const bed = relief(d, seed);
      return bed < 0 && localWaterLevel(d, primary) === 0 &&
             waterlineFor(d, primary, bed) < 0;
    };
    let landing, run = 0, longest = 0, interval = 'none';
    for (let s = -12000; s <= 20000; s += 100) {
      const y = b.mouth + s, x = riverCenter(b, y);
      const d = watershedDirection(b, x, y);
      const left = sea(watershedDirection(b, x - 4500, y));
      const right = sea(watershedDirection(b, x + 4500, y));
      const base = relief(d, seed, null), bed = relief(d, seed);
      const water = localWaterLevel(d, primary);
      if (s === 6500) {
        landing = [base.toFixed(1), bed.toFixed(1), water.toFixed(1), left, right];
      }
      const wet = water > bed && waterlineFor(d, primary, bed) < 0;
      run = left && right && base < 0 && bed > 0 && wet ? run + 1 : 0;
      if (run > longest) {
        longest = run;
        interval = [(s - 100 * (run - 1)) / 1000, s / 1000].join('–');
      }
    }
    console.log(name, b.id, ...landing, interval);
  }
}
NODE
```

</details>

**W2c · Water continuity.** Generate neighboring tiles in opposite orders and after eviction. At the mouth, junction, lake and tile edges, compare each fixed probe on both rendered meshes against the 5 cm replacement limit. Check both sides of each shore against the wet/dry mask, telemetry, plant roots and picks. Repeat with waves enabled and verify that the same pick and 2 m hover use the mean level. Keep the W1 fixed-pose image check separate.

Run `PLANET_TIERS=low,medium,high,ultra node tooling/water-replacements.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. Build the required rings in opposite orders in two independent frames centred at offsets (−512, 0) and (1,536, 37) metres in the basin. Sample seven transverse cuts from −64 to 64 m around each of 14 stations. Cross both banks at 50%, 90% and 112% of nominal half-width, plus the centre. Use a fixed 1,024 m half-width inside the lake. Omit probes within 5 cm of zero signed waterline. Require the correct wet/dry sign, and at wet points check both the change across meshes and the absolute error from mean water level.

Run `node tooling/water-replacement-smoke.mjs` with Chrome and the demo running. At 900 m altitude check the visible mask and the mesh independently. Compare two origins per bank, 280 m apart, at Low and High with waves off and at maximum. Project a 41 × 21 grid at 10 m spacing onto each drawn mesh. A 3 × 3 stencil at 2 m spacing must stay on the same side of the waterline with over 5 cm of margin for a probe to count. Read the corresponding mask pixels and compare all wet heights, including the generated mean level.

Run `node tooling/bank-swap-smoke.mjs` to freeze the first accepted worker replacement in each case. Read the wet-side boundary at the same camera pose immediately before commit and on the first blended draw. Cover east and west approaches at 12, 100 and 1,000 m on Low and High. Use the same four river reaches as the live test, with the two outlet views 500 m upstream. Require a complete frame without sky, no more than 2 px nearest-edge displacement in either direction and identical edges at zero and maximum waves. Set `PLANET_OUTLETS=1` for both banks of every catchment at 1 km. Set `PLANET_INLET=1` for 27 heights from 8 m to 1.8 km on the negative cross-channel side of the Reed outlet on seed `123`. Use a separate evidence directory for each run. `PLANET_RECORD=1` keeps out-of-tolerance controls.

For the same inlet run `PLANET_CLIPS=1 node tooling/inlet-smoke.mjs`. Look straight down over the channel edge and compare the mask with CPU ray picks on a 16 px lattice. Exclude samples within 5 cm of zero signed waterline and those without the same margin and sign two pixels away along each axis. Count horizontal wet/dry changes in the full mask as a check for fragmentation. In the color run time nine draws with a one-pixel readback per height. Inspect the 8–158 m ascent and return at 24 Hz, including the thin bar between the river and sea. Require all 48 return frames to repeat the outbound images with the same wave clock. For an optimization set `PLANET_COMPARE` to the earlier `results.json` from the same probe. This requires identical poses and matching SHA-256 digests of the full RGBA color and mask buffers at all eleven heights.

Run `node --test test/inland-water.test.js` to bisect the shoreline along 1,440 rays per lake in normalized basin coordinates. Sample at 0.0001, 0.01 and 0.05 normalized radii inside the rim and 0.0001 outside. Count contiguous wet arcs on the upstream and downstream sides. Run `node tooling/lake-rim-smoke.mjs` to revisit the largest former bed protrusion at the 0.01 inset on each lake, rounded to the nearest metre. Compare the drawn terrain, eye altitude, telemetry and instance buffers with waves disabled and at maximum.

For live replacements run `node tooling/water-stream.mjs` with the local demo. The test flies at 100 m across Voyager Vale's last steep reach, the Aster Reed confluence and one estuary on each survey seed. Each flight starts 1,360 m west of the bank and reverses after at least 2,720 m of eastward travel. Low and High use maximum waves at fixed 1080p. Sample fixed directions at five stream stations with offsets from 5 to 200 m on both sides of the bank. Compare each water height with the reference and earlier observations on each swap, each animation callback during the blend and every twelfth callback otherwise. Record camera jumps, clearance, wet/dry changes, refused swaps and the return coordinate. Use `PLANET_PORT` for a pinned build.

For each crossing, double-click two dry and two wet rays from 400 km at both wave extremes. Project the selected positions back into the drawing buffer. Add those directions to the mesh probes. Compare the eye's wet/dry telemetry against the supporting triangle outside a 5 cm band around the edge. Read the uploaded instance buffers within 70 m on swaps, every twelfth callback and every sixth during blending. Include the old-height term in the root position. Require dry support and less than 1 cm error from the intended 3 cm embedment. Revisit one wet selection per route at 2 m in a separate fixed pose. Changing waves must preserve the eye height exactly. Buffer readbacks affect timing.

### Landscape routes

The [landscape flights](../tooling/landscape-route.mjs) set local noon at the selected site and start at 400 km. The controller receives key, wheel and drag events to follow the same checkpoints at each quality. The probe reads the actual camera, terrain and packed instances. The real-time feedback loop can produce different inputs on the two runs. Keep the two input logs and both videos. Use a fresh directory per run.

```sh
export PLANET_CLIPS=1 PLANET_REVISION="$(git rev-parse HEAD)"
for route in cold dry tropical alpine
do
  for quality in high low
  do
    PLANET_ROUTE="$route" PLANET_QUALITY="$quality" PLANET_EVIDENCE="evidence/$route-$quality" node tooling/landscape-route.mjs
  done
  node tooling/compare-landscape.mjs "evidence/$route-high/route.json" "evidence/$route-low/route.json"
done
```

The default `cold` route starts on Voyager Reed's glacier 3,300 m above the reference station. The `dry` route uses Aster's plateau south of the dune field. The `tropical` route starts on the Night cape northwest of the bay. The `alpine` route crosses the snowy headwall and lake of Reed on 123. Inspect both directions and compare the radial height of the rendered triangles and the wet/dry state at fixed water probes. At the forest, apron, grove and western shore respectively, compare IDs, kinds, sizes, variation and root positions within 60 m. The probe allows 25 m steering error at intermediate flight checkpoints. Keep the stricter 5 m limit for the initial and return landings. Review the uncut canvas video separately from native performance.

Run `PLANET_CLIPS=1 node tooling/headwater-smoke.mjs` to sample six Reed views each on Voyager, 123 and Aster. The Voyager clips move upstream from the valley and downstream from the ice at 8 m per frame for 96 frames at 1 km clearance. Use `PLANET_PORT` and `PLANET_EXPECT_VERSION` for a pinned comparison server. Compare exact eye positions before using each pair, especially when the underlying terrain has changed. Check both walls, the floor and the source profile separately with `node --test test/headwaters.test.js`.

Run `PLANET_CLIPS=1 node tooling/glacier-smoke.mjs` for two cold basins, including the margin, downhill view, snowfield and ice surface. The 96-frame fixed-time walk must move and return to the same image at 2 m clearance. The probe checks telemetry and reads instances within 45 m of the two ice sites. With `PLANET_EXPECT_VERSION` set it captures the historical build without assuming the same ice extent.

Run `node --test test/dry-landforms.test.js` for the four 8 km dry sections. Run `PLANET_CLIPS=1 node tooling/dry-smoke.mjs` for eight Aster morning views and two 96-frame sequences. Repeat with `PLANET_QUALITY=low` and a separate output directory. The first three views specify height above mean radius, while the remaining views follow the surface. Compare actual world poses before judging images. For the gorge, fly 390 m east and back at constant clearance. For the sand, walk 4 m north and return. Verify motion, clearance, the first and last image and the recorded instance counts on the apron and sand.

Cover all four routes across the reference set. Freeze a seed, coordinates, approach, named landmarks, light and input trace for each route before comparing renderers. Apply the same site-selection rules to the two blind seeds and record which routes are available. Log missing features and destinations. A different climate on a blind seed is valid. Changing a seed or splicing unrelated sites to complete a route invalidates that comparison.

| Route | Continuous path | What to recognize on return |
|---|---|---|
| Cold coastal watershed | Follow the snowy headwaters through the lake outlet, pine slopes, mixed valley and confluence to a pebble beach. Walk upstream from the bank. | The spillway, forest opening, last bend and breaker line over the shoal |
| Tropical coast | Round a headland, skim a shallow bay and walk from the wet margin through palms into broadleaf shade. | The shoal, canopy gap, wet sand and vegetation boundary |
| Alpine lake and glacier | Cross a cirque rim and snowline, follow exposed ice through a U-shaped valley and round the lake from its sheltered cove to the exposed shore. | The rock face, snow patches, ice margin and spillway or closed rim |
| Dry canyon and dunes | Fly from a plateau down a canyon, cross a scree apron and walk over a dune into the basin. | The cliff strata, rockfall, dune crest and sparse scrub |

For each route capture low orbit, 1 km, 100 m and 2 m above the local surface. Save matched stills and uncut motion in both directions across terrain replacements and detail transitions. Repeat the same approach on a lower preset and compare landmark positions, forest boundaries and persistent tree IDs. Keep the original landmark journey and its distance checks.

### Visual comparison

For the transition to Clear, run `PLANET_RECORD=1 node tooling/cloud-fade-smoke.mjs` on the earlier port. Run without that flag and with `PLANET_COMPARE` pointing to the earlier `results.json` on the candidate. At fixed simulation time 35 s, bisect the rising and falling 0.015 crossings on the cinematic track. Compare the last and first frames on either side. At five fixed poses allow fractional density inputs and compare adjacent 0.000001 steps at zero and around the old threshold. Require less than four levels of RGB change in each channel. Compare unchanged Clear and Partly cloudy controls separately.

Run `PLANET_CLIPS=1 node tooling/weather-smoke.mjs` for Clear and Storm at nine poses plus a moving forest edge at 24 Hz. Record an earlier build with `PLANET_RECORD=1` to allow a nonzero leak count. Omit that flag for the candidate and set `PLANET_COMPARE` to the earlier `results.json`. Use distinct ports and evidence directories. Compare normal images and a separate readback of filtered cloud opacity and 16-bit logarithmic depth. Reconstruct surface positions in world coordinates. When both eye and surface are below 1,490 m, require zero opacity. Check a dense core and open sky separately. Every fourth frame of the out-and-back motion gets a depth check on each preset.

Run `node tooling/cloud-shadow-smoke.mjs` to compare the local shadow lookup with direct sampling of both cloud layers. Diagnostic shaders write the two attenuation values into separate channels before tone mapping and identify prop pixels. Read the centre 720 × 720 of eight downward views, rotate 90 degrees, advance 360 s and rewind. Compare objects to the exposed terrain underneath them at the same pixels. Allow for the different receiver heights. Repeat the ordinary color checks with `node tooling/cloud-motion-smoke.mjs` and `node tooling/reflection-smoke.mjs`.

For grazing views run `PLANET_RECORD=1 node tooling/cloud-horizon-smoke.mjs` on the control. Set `PLANET_COMPARE` to its `results.json` and run with `PLANET_CLIPS=1` in another directory on the candidate. At six poses and four weather settings freeze the clock at 35 s. Turn 90° in roll, undo the rotation in pixel space and compare the central 720 × 240 RGB strip. Require identical pixels on return. The regression limits are 0.05 RMS in Clear and 1.6 otherwise. Against the control require at least 10% lower mean cloudy RMS, a lower peak channel difference, over 85% of aggregate 16-pixel horizontal contrast and at most five levels of green range lost per view. Inspect the 96-frame turn above the storm for stripes and require all 48 return frames to match their outbound PNGs. These limits test this sampling change. Visual review also needs a peak silhouette outside a whiteout.

Use `PLANET_CLIPS=1 node tooling/peak-smoke.mjs` on each build. Set `PLANET_COMPARE` to the control's `results.json` on the second run. Keep exposure locked at 1. In a separate diagnostic draw, pack cloud opacity and 16-bit scene depth before tone mapping. At six mountain sites select vertical neighbours where projected depth at least doubles, with the closer pixel between 600 m and 8 km. Roll by 180°, pair the same rays within one depth code and compare the opacity on each side. Also compare with samples four pixels away where the surface stays within 160 depth codes and the cloud opacity varies by at most three levels two pixels farther in. Record root mean square differences and excursions of eight levels or more. For four wider views, compare mean display luma over 600–3,500 m and 8–40 km forward depth. The last sequence removes the diagnostic shader and traverses the snowy crest on seed 123 in both directions.

Repeat the [14 named views](../tooling/scenic-gallery.mjs) with the HUD hidden. Capture the actual startup view separately with the HUD on. Include motion through a ridge, a forest edge, a shoreline and a cloud bank. For each pair, hide the build labels, randomize left/right placement and keep framing and exposure settings identical. Review at playback speed first, then inspect individual frames. Record the reviewer and distinguish self-review from independent review.

To prepare a blind review, serve the control and candidate on separate ports, set `PLANET_CHROMIUM` to an installed Chrome executable and put FFmpeg on the path. Set `CONTROL` and `CANDIDATE` to the two revisions. Use a fresh directory for each capture and kit.

```sh
export PLANET_IDENTIFY=1
PLANET_REVISION=$CONTROL PLANET_PORT=4174 PLANET_EVIDENCE=evidence/control node tooling/scenic-gallery.mjs
PLANET_REVISION=$CANDIDATE PLANET_PORT=4173 PLANET_EVIDENCE=evidence/candidate node tooling/scenic-gallery.mjs
PLANET_REVISION=$CONTROL PLANET_PORT=4174 PLANET_EVIDENCE=evidence/control node tooling/motion-review.mjs
PLANET_REVISION=$CANDIDATE PLANET_PORT=4173 PLANET_EVIDENCE=evidence/candidate node tooling/motion-review.mjs
PLANET_REVISION=$CANDIDATE PLANET_PORT=4173 PLANET_EVIDENCE=evidence/water node tooling/water-review.mjs
node tooling/review-kit.mjs evidence/control evidence/candidate evidence/water evidence/kit
node tooling/review-smoke.mjs evidence/kit
```

Give the reviewer only `evidence/kit/review/`. Open its `index.html` locally. Keep `key.json` private until observations are complete. The form presents three shuffled water clips, eight shuffled 100 m biome views four synchronized flyovers and fourteen still pairs with randomized sides. Reviewers record their name, role and visible cues before downloading their answers. Score the returned file with `node tooling/review-kit.mjs score evidence/kit/key.json aster-review.json`. Keep uncertain answers and disagreements. The smoke check uses synthetic answers and discards the download. Inspect startup and the other biome altitudes separately.

Each [motion capture](../tooling/motion-review.mjs) advances in 1/24 s steps, with 96 frames on each path. Cross the Aster forest at 18 m, pass its coastline at 120 m, descend from 8.5 to 1.1 km over the sea through Partly cloudy weather and move laterally across the Voyager ridge at 1 km. Keep the original PNGs under each gallery until the kit is complete. Compare both builds' world versions, route seeds, views, light, clock and exposure for every pair. FFmpeg stacks the original 1920 × 1080 frames horizontally with randomized sides. Require 96 output frames with FFprobe. Use normal playback before stepping through the synchronized pair and record the time range of each observation. These are fixed-step visual samples. Use the separate continuous flights for real-time pacing. Galleries without either motion manifest retain the earlier 25-item form.

| Criterion | Required evidence |
|---|---|
| V1a · Sky and exposure | Capture deep space, orbit, atmosphere, sunrise, sunset and night. Identify the terminator, shadow direction, retained highlights and a navigable dark foreground. Check for a brightness jump as cloud coverage crosses zero and as the sun drops below the horizon. |
| V1b · Landscape lighting | Lock exposure. Walk from sunlit gravel into canopy shade. Inspect ground contact at roots and stones, detail in shadow and backlit foliage. Compare the same near and far ridges in Clear and overcast light. |
| V2a · Clouds and shadows | Fly above, inside and below each cloud regime with Clear as control. Freeze time and rotate, then advance wind over land and water. Check shadow attachment, reflection motion, bands, peak halos and trails after turns. |
| V2b · Water appearance | At fixed time view the same shoal, riverbed and lake margin from above and at grazing angles. Compare depth, sediment, glint, reflections and bank contact against the measured cross-section. |
| V2c · Water motion | Randomize unlabeled ocean, river and lake clips. Record the viewer's identification and visible cues. Track foam past two fixed rocks and through a bend. Compare pools with rapids, sheltered with exposed lake water, and passing crests with breakers over a fixed shoal. Inspect the near silhouette against the sky. Cross a terrain swap, reverse and run the [ripple check](../tooling/water-rebase.mjs). Reject phase resets, sliding sources, stripes and tiled foam. |
| V3a · Landforms | Record unlabeled biome identifications. Compare silhouettes and slope breaks under two sun angles. Follow strata, rockfall, snowline and vegetation limits from the ridge to the ground. |
| V3b · Surfaces | Move sideways past wet and dry pebbles under fixed light. Compare highlights and fine relief. Repeat across litter, sand, scree, snow and ice on their respective routes. Check for texture repetition, shimmer or sliding through a terrain swap. |
| V3c · Vegetation | Track the same forest edge, clearing and individual crowns on approach and retreat. Compare seeded positions, heights and crown shapes where resolved. Walk among trunks to inspect branches, roots, wind, deadfall and understory. Reject floating roots, repeated cones and simultaneous appearance of entire bands. |

For every scene record **better**, **unchanged**, **worse** or **inconclusive**, with a frame or time range and the visible reason. A relative win alone does not satisfy a requirement. Mark a visual ID as passed only after its required cues and motion checks are present. Disclose regressions and unresolved reviewer disagreements.

Run `PLANET_CLIPS=1 node tooling/orbit-light-smoke.mjs` for the startup frame, weather controls and 96-frame orbital descent and return. Use separate `PLANET_PORT` and `PLANET_EVIDENCE` values on each build and set `PLANET_COMPARE` to the earlier `results.json` for the second run. After startup, freeze at 35 s. Sample every fourth pixel in the central 640 × 640 region. The CPU pick and elevation functions distinguish sunlit land above 300 m with heat above 0.32 from ocean deeper than 1,200 m away from the specular peak. Compare the Euclidean distance between median RGB triplets. In Clear with waves disabled, check the central 8 × 8 pixels at 2 km intervals from 140 to 18 km for changes in brightness.

Run `PLANET_CLIPS=1 node tooling/night-smoke.mjs` on each build with separate output directories and ports. Set `PLANET_COMPARE` to the earlier `results.json` on the second run. Inspect nine ordinary views at fixed exposure 1 and a Clear 2 m walk at 4.7 m/s, sampled at 24 Hz and retraced with the clock reversed. A separate diagnostic blacks out object materials and reads added blue light multiplied by 24 in an 8-bit channel before tone mapping. Retain visible object pixels at least 600 m away. Compare night, dusk and noon at the same forest edge, including an Overcast night control.

For a fixed Reed bank comparison, run `node tooling/bank-smoke.mjs` with the server on port 4173. The [probe](../tooling/bank-smoke.mjs) saves six 2 m poses and stills. Positive offsets are metres inland from the analytic east bank. Compare the Clear and Overcast edge at the same pose. For each pose, the probe toggles terrain detail and measures the RGB byte RMS difference over a 512 × 256 patch starting at (704, 180) from the lower left. Check the dry gravel and submerged bed both respond and the eye, basis and clearance stay fixed.

For a cross-section at two angles use `PLANET_RECORD=1 node tooling/water-section-smoke.mjs` on the control. On the candidate replace the record flag with `PLANET_CLIPS=1` and set `PLANET_COMPARE` to the earlier `results.json`. On Aster, Voyager and Night take 36 m sections across the tour beach, the Reed east bank 6.5 km upstream and the west shore of Vale lake. Aim both cameras toward the same low sun in Clear. Sample the 42 m overhead and 42 m horizontal views at 35 s. Project each model direction at the mesh surface elevation. In separate draws without props or waves, read waterline, surface classification, Fresnel weight, transmission, sky, glint, channel and sediment response. Compare display red minus blue 1–18 cm above and below the waterline in the ordinary views, excluding pixels within 80 columns of the central glint. The optional lateral sequences move 8 m and back under broken clouds at 4 m clearance.

For river motion, run `PLANET_CLIPS=1 node tooling/flow-smoke.mjs` to capture four 24 Hz sequences and eight fixed views. The probe aims the top of the image downstream using the CPU centerline. It searches vertical shifts from −44 to +44 pixels for the smallest squared green-channel difference at a 0.25 s interval. It checks the direction in five reaches, compares apparent speed at the bend and pool and tests lake motion with two wind settings. Each patch must repeat exactly after rewinding the clock. The speed estimate assumes a locally flat surface 12 m below the eye. Inspect the oblique views separately.

Use `PLANET_CLIPS=1 node tooling/lake-light-smoke.mjs` for the west shore of Vale on Aster and Night. At fixed dusk and a 2 m eye compare 4 m inland, 8 m into the water and the centre. Set waves to one and compare wind at zero and 2× against the still control. In the lower central 620 × 440 pixels count warm highlights with red above 160 and at least 46 levels above blue. Compare RMS motion over 0.6 s and check exact rewind. Require less than a tenth as many foreground highlights in calm or shallow water as in open wind and less than a fifth of the motion, with some residual motion. Inspect the reflected disc outside the foreground patch.

Run `PLANET_CLIPS=1 node tooling/wake-smoke.mjs` for Aster Reed 38 km downstream from the lake centre, 16 m inside the east bank. Centre a nadir view 28 m above each of the two closest boulders. At 35 and 35.25 seconds take the positive red-channel change from enabling objects, excluding the central rock. Compare the strips one to three rock sizes upstream and downstream. Find the downstream shift with the largest normalized dot product in ±0.8 m. Check zero density, rewind and the 96-frame joint view from 36 m. The signal can include other objects or shadows, so inspect the stills as well.

Run `PLANET_CLIPS=1 node tooling/swell-smoke.mjs` to capture a High 1080p ocean horizon and Reed shoal at 24 Hz. Compare the still-water mask with 12 samples at maximum intensity from 32 to 43 seconds. Record the highest water pixel and reject sky holes below it in each ocean column. Require identical wet and dry masks at the shoal. Check the normal color pass separately and count the additional draw and triangles. Run `node tooling/water-rebase.mjs` for the frozen morning and noon origin changes.

Run `PLANET_CLIPS=1 node tooling/shoal-smoke.mjs` for Voyager Reed. Compare the same 960 m nadir view four solar hours before noon at 35 through 44 s. In the central 576 × 384 pixels, average positive red differences from still water over 4 × 4 blocks. Sample every other block in both axes for Pearson correlation with offsets on a four-pixel grid out to ±48 blocks. Reject peak correlation above 0.4 at 26–130 m separation. Check signal strength and motion to guard against vanishing foam. This local proxy includes reflections. Review the 1 km oblique crossing, surf at 100 m and bank at eye level separately. The crossing sequence runs forward and back at 24 Hz and checks the final image against the first.

Run `PLANET_CLIPS=1 node tooling/forest-smoke.mjs` to capture a fixed-buffer approach, a nearby trunk, mixed crowns, warm coast and tropical canopy. The probe advances and rewinds wind, captures a 4 s lateral move at 24 Hz, changes sites and quality, then returns to the High stand. Require equal pose, prop counts and PNG bytes on return. Compare `node tooling/props-swap-pixels.mjs` separately to test staged placement against a fresh scatter at walking offsets.

Run `PLANET_CLIPS=1 node tooling/wind-pine-smoke.mjs` to inspect wind-shaped conifers at eye level and 100 m. Use `PLANET_PORT` and `PLANET_BASELINE=1` for an earlier build without this tree form. Give each build its own `PLANET_EVIDENCE` directory. Compare camera poses, nearest roots, heights, headings, counts within 120 m, submitted geometry, synchronized readbacks and the 96-frame Voyager walk. Check the same stand with `node tooling/ground-worker-smoke.mjs`.

Run `PLANET_CLIPS=1 node tooling/canopy-smoke.mjs` for the distant canopy. At 1,800 m compare the mean absolute RGB change between disabled and full vegetation with the packed tree count in each of 225 squares of side 40 m. Project 100 points per square against the drawn terrain. At 9,500 m isolate the two terrain passes and compare their changes in mean RGB per pixel in the central 960 × 540 region. Use Pearson correlation for both checks. The diagnostic flags correlations below 0.45 for counts or 0.5 for pass agreement. These measurements supplement the visual review. The 96-frame sequence descends from 1,800 m to about 200 m and reverses at fixed time.

Run `PLANET_CLIPS=1 node tooling/floor-smoke.mjs` to record the 2 m lateral move over woodland litter and open grassland. The probe also samples a 41 × 41 grid at 18 mm intervals in separate downward views without vegetation at the temperate stand, the automatic landing and the Grassland destination. Project each direction onto the drawn terrain and bilinearly sample its displayed luminance. Compare eight walking steps and a fixed-eye rebuild 32 m east with controls at the original screen positions and four adjacent positions 2 px away. Require less than half the RMS error of the best adjacent offset. The terrain slider must reproduce the original patch on restoration.

Use `PLANET_SCREE=1 PLANET_CLIPS=1 node tooling/floor-smoke.mjs` for the same tracking test at the Aster canyon apron and dune, 2.2 km east of the Aster ridge and at all six ridge sites. Require 48 distinct outbound images for each 1.4 m lateral move over the apron, sand and alpine bench. Reverse the camera and wind clock and compare each PNG byte for byte. Set `PLANET_RECORD=1` on a control build to retain out-of-tolerance tracking measurements. Before comparing runs, check `view` and `env` in each row of `views.json`.

Run `node tooling/strata-smoke.mjs` on both builds with separate output directories and set `PLANET_COMPARE` to the earlier `results.json` on the second run. Compare matched High morning views at 240 m and 1 km over the six mountain sites. Decode the scene depth at alternate rows and columns. Keep 800–6,800 m forward depth, excluding jumps over 3% to any of four samples 6 px away. Measure the length of the horizontal and vertical luma differences across each 12 px cross. For each planet axis, bin the mean by position within a 32 m period at 2 m intervals and divide the first harmonic amplitude by the mean. Check the snow control separately. Require at least a halving of the mean modulation elsewhere, and under 3% per axis on Voyager with no loss of RMS contrast. This diagnostic targets the previous grid. Inspect other scales and patterns visually.

For the original rock comparison use `0f9318b` and `70ac25d`. For snow use the `d768410` control and set `PLANET_SNOW=1` on the comparison run. Require the mean modulation on the two snowy views of seed `123` to drop by half, with less than 3% per axis, no loss of contrast and less than 1% contrast change on each of the ten mostly bare views.

Run `PLANET_SNOW=1 PLANET_CLIPS=1 node tooling/floor-smoke.mjs` to repeat the walking and rebuild tests over the glacier tongue and adjacent snowfield on seeds `123` and Voyager. Set `PLANET_RECORD=1` for the earlier build. Use 9 mm spacing to keep the uphill samples in the frame on steep ice. Compare all 48 return frames to the outward walk with the clock reversed on seed `123`.

Run `PLANET_COLOR=1 node tooling/ridge-swap-smoke.mjs` for full-frame luminance differences across the same frozen commits as the silhouette test. Lock morning light and unit exposure. Record RMS and pixel counts above ten levels out of 255. Inspect the two High color flights from `PLANET_CLIPS=1 node tooling/ridge-flight-smoke.mjs` at 25 Hz for motion through the transition.

For a forest replacement check run `PLANET_TIERS=low,medium,high,ultra node tooling/forest-edge-smoke.mjs`. Compare the first draws on either side of the worker commit after the clearance gate. Freeze at 35 s and save the complete image. Match the packed species, size and variation for each tree with a projected centre at 68% of its height inside the frame and within 94% of its seeded draw range in either draw. Include its current terrain offset. Require no lost identities and p95 within 2 px as a regression guard. Use `PLANET_BASELINE=1` for pre-change controls on a pinned server, including the former 7,600 m cruise trigger. These static comparisons are separate from the input-driven flights.

Run `PLANET_CLIPS=1 PLANET_EXPECT_DEFER=1 node tooling/forest-flight.mjs` to cross the Aster temperate and tropical stands in both directions at 100 m and 1 km. Record a 700 × 360 m strip at the midpoint. During the 4.4 km approach and return, check the uploaded species, size, variation and transported heading on each change of the placement windows or terrain frame. Sample distances every 90 ms and at those changes. Require every reference tree within its seeded clip distance minus a 4 m height allowance to be present. Count projections through the fade and nearer range on both legs separately from occlusion. At the end of each 1 km flight hold Ctrl and Shift down to 60 m and require a complete window by each draw altitude. Omit `PLANET_EXPECT_DEFER` for the older control. Time the terrain commit through placement upload separately from recording gaps.

Run `PLANET_CLIPS=1 node tooling/cloud-motion-smoke.mjs` to capture a descent and return through each weather regime. The probe disables waves and vegetation. Compare the central 720 × 720 RGB patch at 35 s and 95 s against a frozen 90° roll with the patch rotated back. Require exact repeats on rewind, in calm air and with identical wind travel at twice the speed. Clear must be invariant to wind. For a separate 15-view comparison run `PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080 node tooling/cloud-structure.mjs`. Set `PLANET_EVIDENCE` separately per build and check the recorded poses before comparing.

Run `PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080 PLANET_CLIPS=1 node tooling/daylight-views.mjs` to capture 13 lighting views and a fixed-eye sunset at 2 m. Step the solar slider by 0.05 h through 48 intervals and reverse, holding exposure and wave phase fixed. Compare mean RGB in 64 × 32 patches at (50%, 84%), (35%, 47%) and (50%, 20%) from the lower left. Inspect the horizon separately from the sun disc. Require a warm horizon near +2°, blue twilight near −5° and exact rewind. For automatic exposure run `node tooling/exposure-smoke.mjs` on a separate global flight.

For calm water run `node tooling/reflection-smoke.mjs`. With a level camera at 2 m compare 35 s and 395 s, then rewind. Compare mirrored changes in mean green over 8 × 8 blocks in rows 88–167 and 392–519 pixels from the middle. Subtract each row's mean change before computing Pearson correlation and the slope of water change against sky change. Check that the slope increases toward the horizon. Along the sunset bearing compare the peak red excess over the mean of pixels 64 px to either side. Require a visible glint at +2.6° and no narrow bright streak at −2.1° and −5.1°.

Run `PLANET_CLIPS=1 node tooling/glint-smoke.mjs` to descend from 18 km to 750 m and return over the Aster sea at sunrise. Inspect the 96 normal frames at 24 Hz. Separately, the diagnostic run disables the overlapping limb on the orbital pass and isolates reflected sunlight in each water shader. Over fully wet pixels in a 960 × 320 window, compare red intensity after compression by `r/(1+r)`. Record the peak, intensity-weighted centre and standard deviations on both axes at each wave setting. Check for absent highlights, a centre shift of 1 px or more, RMS of at least one byte or a rounded reflection in rough water. Set `PLANET_BASELINE=1` for the older build to record known differences.

Run `node tooling/prop-reversal-smoke.mjs` to delay placement during four rapid returns to a fixed pose at each of four sites. Compare the entire drawing buffer and visible counts immediately after releasing idle callbacks. Check the number of pending requests, the original anchors and an intervening return followed by a new westward request. The delayed callbacks simulate scheduling pressure and cannot measure frame pacing. Start the next scans with exhausted idle deadlines. Confirm the forest anchor has not moved after one slice. Interrupt the scans with another return, request a move west again and drain the callbacks. Check the positions of all four bands.

Run `node tooling/ridge-light-smoke.mjs` to isolate ridge attenuation in Clear over five 240 m views. Separate terrain and object pixels in the central 720 × 720, disable shadows and move the light grid away and back. Include Aster at 13.10 and 13.15 solar hours to follow the advancing edge. Check deep shade on Voyager and Night, direct sun on Night and partial shade on Aster. Repeat with `PLANET_COLOR=1 PLANET_CLIPS=1` for the unmodified shaders and a 96-frame out-and-back over the Aster shadow edge. Use `PLANET_PORT` and separate `PLANET_EVIDENCE` directories to compare revisions.

For the riverbank walk run `PLANET_RECORD=1 PLANET_CLIPS=1 node tooling/canopy-walk-smoke.mjs` on the control. On the candidate omit `PLANET_RECORD` and set `PLANET_COMPARE` to the earlier `results.json`. Use separate evidence directories. Start 12 m inland of the Reed tributary at station −32,600 m on Aster and −29,100 m on Voyager. Set exposure to 1. Hold W for six simulated seconds at 24 Hz, raising the view from the gravel to the crowns. Separately, sample eleven poses every 3 m. Compare the lower central 960 × 384 with shadows on, off and back on. In an instrumented draw remove diffuse and skylight terms. Measure coverage, direct reflection ×16 and dry ground in separate channels. For fully shaded and partial samples require an unobstructed reading of at least four levels. Exclude saturated controls from the partial calculation. Compare the direct reflection with the control scaled by one minus coverage.

Run `PLANET_CLIPS=1 node tooling/contact-smoke.mjs` to compare High Aster grass, a rock, broadleaf roots, crown and backlight. Hold the morning sun and compare the central 960 × 960 green channel with shadows off and on. Require exact replay after moving the light grids and returning. At wind 3 compare 35 and 35.5 s, counting shadow changes only where unshadowed green is constant. Record the moving tile's triangle and draw counts separately from the cached draw. Examine thin tips and the base of each object. This difference test can include self-shadow.

For broadleaf detail set `PLANET_LEAVES=1` on the contact check. Move 1.3 m sideways under the same backlit tree and reverse. At wind 1, step time by 1/24 s and reverse it on the return. Check all 48 return PNGs and compare the camera, selected instance and submission counts to the earlier build. In this fixed Clear sky view classify pixels with blue more than six levels above green as gaps. Count horizontal and vertical neighbours with different classifications. This gives a silhouette comparison for the selected tree, including any visible background.

For moving sunlight use `PLANET_RECORD=1 node tooling/shadow-time-smoke.mjs` as a baseline. Run again with `PLANET_CLIPS=1` and `PLANET_COMPARE` set to the earlier `results.json`. Keep the camera, simulation time, wind, weather and exposure fixed. Set the sun slider to accept fractional hours and dispatch its input event in increments of the day rate divided by 216,000, corresponding to 60 Hz. Subtract the green channel with shadows on from the matching control with shadows off. For each adjacent pair count changes of eight or more levels in the central 720 × 720. Check the maximum, RMS, shaded area, exact rewind and tile reuse once the light stops. With clips enabled compare all 48 return images against the outbound frames. The 60 Hz interval is simulated.

### Performance and endurance

Use `PLANET_DEPTH=1 node tooling/prop-batch-views.mjs` to test the background pass with full-buffer comparisons. Set `PLANET_PORT` and `PLANET_EVIDENCE` separately for each build. Set `PLANET_BASELINE` to the earlier directory on the comparison run. These 14 views include maximum swell in Clear and Storm, trees and coast in Storm, night, sky, a downward view and the terrain blend, including 4,199, 4,200 and 4,201 m. Repeat `PLANET_CLIPS=1 node tooling/ridge-motion.mjs` and compare the two `flight` directories for motion.

**P1.** Follow the [native procedure](#native-performance). For each available device and preset, separate the first launch without explicit warm-up, warmed flight, walking and low flight. Run three warmed trials each for Clear and Storm, alternating build order. Use the same route. Keep recording, pixel readback, allocation tracking and GPU queries out of the primary pacing run. Compare fixed 1080p and automatic scaling separately.

For a separate visibility diagnostic, run `node tooling/prop-batch-views.mjs` with `PLANET_PORT` pointing to the baseline and then the candidate. Give the runs distinct `PLANET_EVIDENCE` directories and set `PLANET_BASELINE` to the first directory for the candidate run. Compare all 13 full RGBA buffers at fixed 1080p. Require identical browser, poses, settings and bytes and no increase in submitted object triangles. The timing loop uses three warmups and twelve redraws with one-pixel readback. For motion, repeat `PLANET_CLIPS=1 node tooling/forest-smoke.mjs` on both ports and compare the two `walk` directories.

Run `node tooling/prop-overdraw-smoke.mjs` against each port with distinct evidence directories. Set `PLANET_COMPARE` to the earlier `results.json` on the second run. Keep instance selection, wind, vertex positions and material tests unchanged. In a separate diagnostic draw, disable depth testing and add one to the HDR framebuffer per rasterized fragment, using separate channels for all props and tree foliage, before and after the shader discard conditions. Require exact integer counts below 2,048 and identical statistics when returning from Low. These totals bound overlapping fragments in the colour pass. They exclude shadows, the terrain and hardware-specific hidden surface elimination.

Include the densest forest approach and the most demanding surf view from the frozen routes on the Apple M5. Time each separately under the same protocol. In separate diagnostic replays, report visible instances, shadow casters, water triangles, sprite overdraw where applicable, upload time and queue peaks against declared budgets. Compare each milestone with its predecessor. Still images, software Chromium runs and callback timings cannot establish native display pacing.

For the [landscape trials](../tooling/landscape-cadence.mjs), set `PLANET_CHROMIUM` to an installed Chrome. Serve the pinned baseline and candidate locally on ports 4175 and 4173. Set `PLANET_BASE_REVISION` and `PLANET_REVISION` to their commit IDs. Override the ports with `PLANET_BASE_PORT` and `PLANET_PORT`. Use a new directory per run.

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

**P2.** Run a separate 30-minute same-tab soak with at least ten descent, walk, ascent and reseed cycles, alternating presets, weather and resize. Declare the cache and queue limits before running. After warm-up, sample identical settled orbital states after each cycle. Report peak and settled bytes, handles, worker jobs, queue depth, available heap data and measurement scope. Require no growth beyond declared bounds, no accumulating live jobs or allocations, and no unexpected errors. Reproduce worker delay, cancellation, fallback and deliberate context loss separately. The expected safety hold or reload belongs only to the injected fault case.

For the [stability run](../tooling/stability-soak.mjs) set `PLANET_CHROMIUM` to a local Chrome executable and run `PLANET_SOAK_MINUTES=30 PLANET_SOAK_CYCLES=10 node tooling/stability-soak.mjs`. The test finishes the current cycle after meeting both minima. Use `PLANET_PORT` when serving a pinned build on another loopback port. Each cycle walks through a terrain change, switches from Low Clear at 640 × 400 to High Storm at 720 × 450 and back, returns to orbit, changes seed and restores Aster.

Keep the same exported `PLANET_PORT` for the separate fault cases. Run `node tooling/ground-worker-cancel.mjs`, `node tooling/ground-worker-smoke.mjs`, `node tooling/launch-controls-smoke.mjs`, `node tooling/terrain-recovery-smoke.mjs` and `node tooling/context-loss-smoke.mjs`. With `PLANET_TRACE=1 PLANET_WARMUP=0 PLANET_HEADLESS=1 PLANET_QUALITY=low PLANET_WEATHER=0` exported, run `node tooling/continuous-flight.mjs` once with `PLANET_LAUNCH_DELAY=16000` and separately with `PLANET_LAUNCH_FALLBACK=1`. Record each case in a fresh directory.

For these viewports the test allows under 64 MiB each of tracked buffers and textures, one active and one staging set of 21 rings (84 additional buffers and 42 vertex arrays), a single terrain worker job and one staged replacement. The watershed cache holds eight seeds. Plant cells retain one footprint per band. Settled orbital GL counts and byte totals must match the initial state, with no pending terrain or active jobs. The observer records GL allocation peaks and samples terrain state and available JS heap data at 100 ms intervals. Heap values can be rounded and exclude worker heaps. The counts omit driver allocations.

### Camera handoff probe

To inspect the two baseline controller transitions, open `http://127.0.0.1:4173/?qa` after starting the app, select Clear, then run the following in the browser console from the default Aster orbit. Leave the controls untouched until the return finishes. This diagnostic observes the last flight draw and the first idle draw, including same-callback draws on `6f2059a`. It does not measure displayed motion or performance. If future builds submit only one frame at the boundary, log the two controller poses directly instead.

<details>
<summary>Inspect both changes with the existing QA interface</summary>

```js
await (async () => {
  const probe = window.planetProbe, button = document.querySelector('#flight');
  const gl = document.querySelector('#sky').getContext('webgl2');
  const draw = gl.drawArrays, rows = [];
  const angle = (a, b) => 180 / Math.PI * Math.acos(Math.min(1, Math.max(-1,
    a.reduce((sum, n, i) => sum + n * b[i], 0))));
  let previous;
  gl.drawArrays = function (...args) {
    const phase = probe.nav().phase, view = probe.view();
    if (previous && previous.phase !== 'idle' && phase === 'idle') {
      const a = previous.view;
      rows.push({ from: previous.phase,
        metres: 6371000 * Math.hypot(...view.eye.map((n, i) => n - a.eye[i])),
        forward: angle(a.forward, view.forward), right: angle(a.right, view.right),
        up: angle(a.up, view.up), lensDelta: Math.abs(a.lens - view.lens) });
    }
    previous = { phase, view };
    return draw.apply(this, args);
  };
  try {
    for (const label of ['Descend', 'Return to orbit']) {
      if (button.textContent !== label) throw Error('Start at the default orbit');
      button.click();
      const deadline = performance.now() + 90000;
      do {
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (performance.now() > deadline) throw Error('Flight timed out');
      } while (probe.nav().phase !== 'idle');
    }
    if (rows.length !== 2) throw Error('Incomplete transition samples');
    console.table(rows);
  } finally {
    gl.drawArrays = draw;
  }
})();
```

</details>

### Terrain and picking probe

Run `node tooling/ridge-error.mjs` from the repository root. The [probe](../tooling/ridge-error.mjs) evaluates High geometry on four frozen mountain sites. Use `PLANET_PROFILE_STEP=2.5` to check convergence or `PLANET_QUALITY=low` to compare against uniform rings. The level camera sits 240 m above the site, looking opposite local north. Vertical lens span is 1.17 at unit depth. The reference solves for procedural height at fixed tangent coordinates accounting for curvature. The [target controller test](../test/target-controller.test.js) covers explicit selection, a missed click and replay.

## Browser checks

Run `npm test` for logic tests. For browser QA, start the app with `npm start` and run the following from the same checkout in another terminal. The optional packages are used by the test scripts only.

```sh
npm install --no-save --package-lock=false @sparticuz/chromium playwright-core
```

The following scripts use bundled software Chromium on Linux. The gallery uses a 960 × 600 viewport and provides reference poses. Capture the scored views separately at 1920 × 1080.

```sh
node tooling/browser-smoke.mjs
PLANET_REAL_FLIGHT=1 node tooling/flight-smoke.mjs
PLANET_REAL_TOUR=1 node tooling/tour-smoke.mjs
node tooling/scenic-gallery.mjs
```

Use [continuous flight](../tooling/continuous-flight.mjs) with `PLANET_FLIGHT_WALK=1 PLANET_VERIFY_REENTRY=1` for two trips in one tab. Keep tracing and warm-up off for this check. Use [stability soak](../tooling/stability-soak.mjs) and [context loss](../tooling/context-loss-smoke.mjs) separately for resource checks and recovery.

### Desktop regression checks for aster-3

With `npm start` running, these scripts can use an installed Chrome and just the optional `playwright-core` dependency. Use a fresh evidence folder for each run. The example uses macOS.

```sh
npm install --no-save --package-lock=false playwright-core
export PLANET_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export PLANET_REVISION="$(git rev-parse HEAD)" PLANET_HEADLESS=1
run="$(mktemp -d)"
PLANET_EVIDENCE="$run/journey" node tooling/journey-smoke.mjs
PLANET_EVIDENCE="$run/target" node tooling/target-smoke.mjs
PLANET_EVIDENCE="$run/controls" node tooling/environment-smoke.mjs
PLANET_EVIDENCE="$run/compact" node tooling/compact-smoke.mjs
node tooling/global-flight-smoke.mjs
node tooling/flight-input-smoke.mjs
PLANET_EVIDENCE="$run/console" node tooling/console-smoke.mjs
PLANET_EVIDENCE="$run/tour" PLANET_REAL_TOUR=1 node tooling/tour-smoke.mjs
PLANET_EVIDENCE="$run/ripples" node tooling/water-rebase.mjs
export PLANET_QUALITY=high PLANET_FIXED_1080=1
PLANET_EVIDENCE="$run/clear" PLANET_WEATHER=0 PLANET_FLIGHT_WALK=1 node tooling/continuous-flight.mjs
PLANET_EVIDENCE="$run/storm" PLANET_WEATHER=1 node tooling/continuous-flight.mjs
```

The [target check](../tooling/target-smoke.mjs) flies to the Reed river mouth bank in real time, returns to orbit and verifies the marker, coordinates, confirmation and flight button. It regenerates Night and then Aster, submits the saved coordinates and measures both arrivals against the original target.

The [manual flight check](../tooling/global-flight-smoke.mjs) presses **Esc** during a climb and drag, then repeats **Space** while the console has focus. Altitude and heading must stay fixed as the clock advances. It starts another climb and checks that **Tab** into the seed field ends it.

The same check holds **W**, pauses with **P** and drags the view while walking, flying locally and flying globally. It compares the camera, navigation state and environment across the pause, then checks that motion and the accelerated clock resume.

After reentering local flight, the check climbs back into global flight, switches to orbit with **O** and selects the Reed river mouth. It compares the eye, basis and lens immediately before and after starting descent in the same browser callback. On the first sample below 16 km it measures the distance between the direction under the eye and the selected point.

The [local flight check](../tooling/flight-input-smoke.mjs) enters and leaves fullscreen with **F**. At 100 m over the sea it applies a wheel input, then advances the browser clock in fixed steps. Compare **WASD** and the corresponding arrow keys over 320 ms from rest, then compare forward travel with the wheel setting and with **Shift**. Measure **Q** and **E** roll from the drawn camera basis and check that auto-level restores the horizon.

The journey script saves the actual startup view and fixed-clock samples, verifies the first manual pose and environment in the Escape handler, checks a resized pick and records a Low worker swap. It then reloads with `?qa&ldr` to exercise 8-bit composition. The continuous runs record the canvas. Use the separate native protocol for timing.

For a deterministic long route without Chrome, run `PLANET_QUALITY=high node tooling/route-distance.mjs`. The default seed is Aster and the destination is Temperate forest. Override with `PLANET_SEED` and `PLANET_SITE`. The controller fixture advances in 50 ms steps and drains idle work between steps. It asserts walking and airborne clearance, position continuity and progress through terrain replacements. It cannot measure visible motion or worker backlog.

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
node tooling/presentation-feedback-cli.mjs "$run/flight/chrome-flight-trace.json"
```

Repeat flight with `PLANET_WEATHER=1` for Storm, `PLANET_FIXED_1080=0` for preset scaling or `PLANET_WARMUP=0` for first-flight latency. Use a new output path per run. Repeat the walk with `PLANET_WEATHER=1` for Storm. Both commands accept `PLANET_PORT` to select a pinned local build. The walk records callback cadence separately from render entry, swap overlap and draw submission intervals. Inspect the actual drawing buffer and the flight and walk traces in DevTools.

Check `backgroundSamples` in `flight-timing.json`. Exclude runs with unfocused or hidden motion samples from the foreground comparison. The `motion` field combines callback intervals within descent and ascent, excluding the intervening idle time. Thresholds count gaps strictly greater than 33.3, 50 and 100 ms. The CLI reports feedback during both terrain transitions and whole phases. It separates events with missing identifiers, repeated sequences, distinct timestamps and pipeline state counts by report start time. A pipeline report can have no corresponding feedback, or several reports can share one sequence. These metrics cannot establish distinct displayed canvas frames.
