# C1 · Continuous control

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#c1--continuous-control) · [Method](../testing/continuity.md) · [Architecture](../architecture/navigation.md)

## Findings and next checks

[Endpoint tests](../../test/flight-controller.test.js), [paired endpoint draws](#endpoint-draws), [low orbit descent](#low-orbit-descent), [focus loss](#focus-loss), [manual pause](#manual-pause), [boosted collision](#boosted-collision), [great circles](#great-circles), [global height](#terminator-crossing), [local reentry](#local-reentry) and [tour momentum](#tour-momentum) pass. Four [landmark journeys](C2-destination.md#landmark-journeys) and four sets of four round trips on [earlier](#default-round-trips) and [recent](#integrated-flights) builds completed. [Playback](#recording-playback) checks cover the full files and selected visual sequences.

## Pinned flight and reentry comparison

On `9b75fea`, headless Chrome 159 on Apple M5 at 1920 × 1080, the [flight harness](../../tooling/continuous-flight.mjs) completed two High round trips per weather setting. Each included a 2 m landing, a 120 m walk, manual lift, Tab touchdown and return to orbit.

| Weather | Longest same-phase ascent or descent callback gap, ms | Largest recorded frame gap, ms | Frames dropped during 1× playback |
|---|---:|---:|---:|
| Clear, first / repeat | 16.8 / 16.8 | 68 / 52 | 0 / 1 |
| Storm, first / repeat | 33.4 / 33.4 | 69 / 52 | 0 / 0 |

All 9,788 recorded frames decoded. Playback finished without interruption, within 35 ms of each recording’s duration. Eight-frame sequences around the largest Clear changes showed nearby leaves crossing the view at 44.96 and 49.96 s. In Storm the cloud pattern expanded on descent (8.86 and 8.87 s) and contracted on ascent (73.89 and 73.58 s). No cut was apparent in these samples. This is not a full visual sign-off or a measurement of displayed FPS.

The [reentry probe](../../tooling/reentry-smoke.mjs) crossed into prepared local terrain in all eight Clear descents. In Low mountain, Low sea, High mountain and High sea order, maximum callback gaps at handoff were 20.5, 17.0, 18.5 and 17.5 ms vertically and 20.2, 18.5, 17.0 and 17.0 ms under forward power. All stayed within 1 cm of the intended radial line or flight plane. The 19.8–161.8 m offsets under power measure distance from the prepared mesh origin, not trajectory error. With worker replies held, orbit, reset, steering, late entry, quality change and redirection left no pending job or WebGL error.

## Endpoint draws

At touchdown and return to orbit the flight controller renders twice inside one animation callback. A [browser observer](../../tooling/endpoint-smoke.mjs) captured each pair in Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. On `c7ab5cc` the second draw advanced simulation time by 1.1 and 0.5 ms on Automatic in Clear and by 0.4 and 0.3 ms over the selected ocean site in Storm. At a 900× day rate the largest change corresponded to 0.99 seconds of solar time. The pose was already within tolerance.

With the shared timestamp all four pairs had identical solar time, simulation time, sun vector, weather and exposure. Maximum eye displacement was 3.29 µm at the ocean site. All basis changes were below 0.000001° and the lens did not change. Both flights reached 2 m within 1 µm, grounded on land and hovering over water. Both returned to 50,000 km. The controller test also advances a simulated wall clock during draw submission.

## Default round trips

The [continuous flight harness](../../tooling/continuous-flight.mjs) used pinned `c3f742a`, Aster, Automatic, High 1920 × 1080 at DPR 1 in headless Chrome 159 on Apple M5, ANGLE Metal. Each weather ran twice in one tab without resetting. The four walks measured 120.26–120.29 m at median 4.7 m/s. Each lifted to 15.08 m and landed with Tab at 2 m within 1 cm. All 12 walking replacements used staged placements. Eye corrections stayed below 0.001 mm. Both tabs recovered their original tracked GL allocation counts and bytes on both returns, with zero context losses or incomplete framebuffer checks.

Each ascent and descent sampled all eight altitude bands within 10% of target. The longest flight callback intervals were 16.8 ms in Clear and 33.4 ms in Storm. The two Clear canvas recordings decoded to 2,447 and 2,445 frames over 81.58 and 81.53 s. The two Storm recordings decoded to 2,446 and 2,443 frames over 81.60 and 81.58 s. Encoded timestamps increased throughout, with maximum gaps of 94, 98, 104 and 106 ms respectively. The recorder can omit visual events between frames. These checks do not establish display rate or replace a normal-speed visual review.

## Integrated flights

Two further sets of [round trips](../../tooling/continuous-flight.mjs) used Aster Automatic, High fixed 1920 × 1080 at DPR 1 in headless Chrome 159 on Apple M5. Each row represents one trip with the normal walk, manual lift, Tab landing and return to orbit. The second trip used the same tab. All eight altitude bands were observed in both directions. Each build had 12 walking swaps with staged placements. Each return restored the tracked GL resources.

| Revision | Weather | Trip | Largest ascent or descent callback gap (ms) | Decoded frames | Largest video gap (ms) | Dropped at 1× replay |
|---|---|---:|---:|---:|---:|---:|
| `c7ab5cc` | Clear | 1 | 66.7 | 2,134 | 500 | 4 |
| `c7ab5cc` | Clear | 2 | 16.8 | 2,446 | 51 | 0 |
| `c7ab5cc` | Storm | 1 | 33.5 | 2,446 | 136 | 0 |
| `c7ab5cc` | Storm | 2 | 50.1 | 2,425 | 137 | 173 |
| `961f77b` | Clear | 1 | 16.8 | 2,448 | 52 | 0 |
| `961f77b` | Clear | 2 | 16.8 | 2,445 | 52 | 107 |
| `961f77b` | Storm | 1 | 33.5 | 2,448 | 101 | 3 |
| `961f77b` | Storm | 2 | 33.5 | 2,444 | 84 | 61 |

On `961f77b` the walks measured 120.25–120.26 m at median 4.7 m/s, with eye corrections under 1 µm. Each lift reached 15.08 m before the return to 2 m. Including ground activity, the longest callback interval was 83.4 ms in Storm. All 9,785 frames decoded with increasing timestamps and no flat images. In sampled frames I saw similar patches of grass and exposed earth during the walks. In Storm the distant cloud cover looked speckled during ascent at 74–77 s.

Other tests overlapped capture and playback, especially the first set of flights. During the half-second recording gap ending at 38.85 s, the controller still logged 30 animation callbacks. The [player](../../tooling/playback-realtime.mjs) finished all eight files without a wait, seek or stall after playback started. The table separates callback intervals, encoded timestamps and the player's dropped frames. These runs cannot establish a change in display performance.

## Recording playback

A second four-flight set on `651d35a` used the same Aster Automatic settings, Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. The walks measured 120.28–120.31 m at median 4.7 m/s. All twelve walking swaps had staged plants. Both tabs repeated the lift, landing and return to orbit. The two Clear clips had 2,447 and 2,446 frames with maximum timestamp gaps of 131 and 113 ms. The two Storm clips had 2,446 frames each with maximum gaps of 118 and 135 ms.

The [normal-speed check](../../tooling/playback-realtime.mjs) played these four recordings and the [sunset tour](E1-experience.md#sunset-approach) through to the end in headless Chrome. No waits, stalls or seeks were logged after playback began. Elapsed time and media duration differed by less than 35 ms per file. Chrome reported 1, 1, 0, 167 and 6 dropped playback frames respectively while other tests ran. Replaying the same second Storm file separately dropped 39. These are decoding and playback results. They cannot establish game display rate.

In self-review, sampled frames around the eight largest separated changes per clip showed foliage passing the camera during the walks, rapid changes in apparent cloud scale, and the coast and water reflection during the tour. The tour recording includes a change from the startup globe to the opening shot at 0.05 s. No intervening loading screen was apparent. The grassland between plants looked unusually flat. This inspection samples images from each recording. A viewer's uninterrupted visual review is still open.

## Great circles

The [Chrome probe](../../tooling/great-circle-smoke.mjs) completed six Clear circuits at High 1920 × 1080 with a virtual clock. Four started at 0°, 0° and crossed both poles or the date line in opposite directions. Two started on the exact polar axes. Across 1,836 boosted diagonal steps, the maximum cross-track displacement at mean radius fell from 67,385.91 m on `59179bf` with the same test positions to below 0.001 m. Maximum camera axis vector error fell from 0.00755 to below 1e−12. All 12 local and global handoffs preserved the lens and kept residual eye displacement below 0.022 mm after removing the change in altitude. These values measure the controller in double precision.

## Tour momentum

The [takeover probe](../../tooling/momentum-smoke.mjs) interrupted 18 shots and transitions in Chrome 159 on Apple M5, Aster, High 1920 × 1080. On `6ed1869` the first manual tick lost pitch and roll rates and dropped too much horizontal speed. After accounting for intended braking over 16 ms, the largest velocity error relative to incoming speed fell from 8.69% to 1.57%. The largest absolute difference in a unit camera axis rate fell from 0.427 to 0.0043 per second. Terrain slope, curvature and differences between finite sampling intervals contribute to the residual.

At the instant of takeover the maximum eye shift was below 0.000001 m. Basis vectors agreed within 0.000001 in Euclidean norm. Lens, weather, light, clock and exposure were unchanged. [Controller tests](../../test/tour-velocity.test.js) check the basis rates at 1 ms and compare one 50 ms coast with ten 5 ms ticks.

## Boosted collision

The [collision probe](../../tooling/collision-smoke.mjs) used seed `123`, High 1920 × 1080 and 50 ms virtual ticks in Chrome 159 on Apple M5. At a mountain crest 9.8 km west and 1.8 km south of the vista, a 4.83 m low-flight step on `6ed1869` put the line between two safe camera poses 0.612 m below terrain. The sweep shortened that step to 2.415 m. The next step cleared the crest at full speed. Sampling 1,001 points per segment over three steps gave a minimum gap of 1.554 m. The drawn endpoints retained 2 m clearance. [Tests](../../test/terrain-sweep.test.js) cover both directions, shared edges, vertices and a changing terrain weight.

The [accelerated controller route](../../tooling/route-distance.mjs) on High covered 1,001.30 m walking across 30 swaps, then 50,001.32 m out and 50,000.89 m back across 81 more swaps. Maximum same-time eye corrections were below 0.000002 m. The return ended 4.21 m from the flight start. This uses synchronous idle work and no-op GL. It establishes controller and mesh coverage only.

## Local reentry

At a new site, crossing from global to local flight built every ring and the surrounding objects on the main thread. In [four vertical descents](../../tooling/reentry-smoke.mjs) the maximum gap between animation callbacks at the handoff changed as follows. Each cell represents one run on Aster in Clear at 1920 × 1080, DPR 1, Chrome 159 on Apple M5. These timings measure callback intervals, not displayed frames.

| Site | Preset | `2c4eecf` | With preparation | Request to ready |
|---|---|---:|---:|---:|
| Mountain | Low | 393.0 ms | 18.1 ms | 535.3 ms |
| Sea | Low | 243.2 ms | 17.4 ms | 366.7 ms |
| Mountain | High | 986.1 ms | 18.1 ms | 1,218.6 ms |
| Sea | High | 376.6 ms | 18.2 ms | 518.5 ms |

The largest gap anywhere on the four prepared descents was 18.9 ms. Radial height decreased monotonically, lateral drift stayed below one micrometre and all four sites were ready before entry. With the worker held, steering, switching to orbit, resetting and changing quality canceled the original job. A late handoff built the site synchronously and preserved the commanded eye within 1 cm. That fallback can still stall.

With forward thrust held throughout, the worker now aims at the predicted crossing. The same setup on `b5a6bf8` saw handoff gaps of 396.0 and 242.1 ms on Low and 625.8 and 351.0 ms on High, mountain first in each pair. With prediction they measured **18.1, 17.1, 18.4 and 16.9 ms**. All four flights covered more than 15 km horizontally. The actual eye was 19.2–162.3 m from the prepared centre and stayed within a micrometre of the commanded great-circle plane through entry. A boosted [turn test](../../test/flight-controller.test.js) deliberately changed the forecast and compared the full pose with uninterrupted global flight at the crossing. Fast or repeated turns can still invalidate a site too late for the replacement to finish.

## Terminator crossing

The [global flight](../../tooling/terminator-smoke.mjs) crossed the terminator towards the sun and reversed with the same heading. At 36 km on `e2532e5`, horizontal input alone moved the eye up to **6,900.28 m** vertically over mountain terrain. The largest change was 1,152.45 m in a 50 ms tick. Holding radial height in global flight brought the total variation below one micrometre. Both weather runs followed identical camera paths across 672 ticks each in Chrome 159 on Apple M5, High 1920 × 1080.

The solar centre rose past the geometric limb at tick 63, crossed the horizontal at 161 and reversed those crossings at 514 and 611. In self-review the dark blue sky acquired a red rim before the disc emerged. In Clear a reflection extended across the water. In Storm the cloud tops brightened while gaps stayed dark. Across sunrise and sunset, at most 130 of 518,400 central pixels reached luma 250 in one draw. No such pixels appeared with the disc more than 0.006 radians below the limb. The largest mean luma step fell from 1.31 to 0.86 levels in Clear and 1.73 to 1.22 in Storm. Exposure changed by less than 0.00275 per tick.

The six [great-circle checks](../../tooling/great-circle-smoke.mjs) retained the commanded climb and descent through both handoffs. The largest eye discrepancy after removing the 50 ms radial input was below one micrometre. [Controller tests](../../test/flight-controller.test.js) cover automatic ascent and descent into the local frame over a mountain. The browser also passed pause, **O**, descent to a selected destination, 18 tour takeovers and cancellation during regional transfers.

## Low orbit descent

On `4f6ea42`, switching to orbit with **O** at 23.006 km and starting a descent moved the eye by 1,018.61 m at the same simulation time. In a separate descent to the Reed bank, the first 50 ms sample below 16 km put the eye direction 5,541 km from the site by straight-line distance across the sphere.

On 23 December 2026 the [controller tests](../../test/flight-controller.test.js) preserved the pose through **O** and descent from global flight near 23, 50, 110 and 160 km. The [browser check](../../tooling/global-flight-smoke.mjs) measured a 1,004.95 m jump on the old build and 0 m after the fix. At the start of the mesh blend the direction under the eye matched the selected bank within 1 cm. The run used headless Chrome 159, Aster, Low and an 800 × 500 CSS viewport. This checks camera alignment. Shoreline and ridge motion during the blend still need visual comparison.

The [continuous flight check](../../tooling/continuous-flight.mjs) used the same browser and preset with a 16-second terrain delay from high orbit. Descent held at 18 km. The site was ready 162.5 ms before the mesh blend began, and the round trip finished without browser errors.

## Focus loss

On `89dd686`, holding **Space** as the canvas lost focus increased altitude from 101.4 m to 133.9 m in one simulated second. The revised [controller test](../../test/flight-controller.test.js) compares canvas and window focus loss with releasing **W**, **Shift**, **E** and **Space** together. Even with key repeats after focus loss, the camera poses match after one second of coasting and again after a fresh press of **Space**.

On 23 December 2026 the [flight check](../../tooling/global-flight-smoke.mjs) confirmed that **Esc** ended the climb and drag when focus moved to the console. A second climb stopped when **Tab** moved focus into the seed field. The run used headless Chrome 159, Aster, Low and an 800 × 500 CSS viewport.

## Manual pause

On `9692eb5`, holding **W** for one simulated second after pressing **P** moved the eye 4.59 m on foot, 32.82 m in local flight and 6.84 km in global flight. The revised [controller tests](../../test/flight-controller.test.js) hold the pose and clocks through a three-second pause. The first 16 ms after resuming matches the same step without a pause. A terrain replacement that finishes during pause is discarded and retried on resume if still needed.

On 23 December 2026 the [Chrome check](../../tooling/global-flight-smoke.mjs) held the view, navigation state and environment steady under forward input and a drag in all three modes. Motion and the 900× solar clock resumed. The run used headless Chrome 159 on Apple M5, Aster, Low and an 800 × 500 CSS viewport.

## Recorded flights

Aster Automatic, High, fixed 1920 × 1080, 800 × 500 CSS viewport, DPR 1. Canvas recording and readback were enabled. The figures below measure requestAnimationFrame callback intervals. The [native procedure](../testing/performance.md#native-performance) requires separate presentation evidence.

| Run | Descent p95 | Ascent p95 | Longest descent blend gap | Longest ascent blend gap |
|---|---:|---:|---:|---:|
| Clear with walking, lighting worktree | 16.8 ms | 16.7 ms | 116.6 ms | 16.8 ms |
| Storm, `89dc9b2` | 16.7 ms | 16.8 ms | 16.8 ms | 33.3 ms |
| Clear with walking, `298be55` | 16.7 ms | 16.7 ms | 116.6 ms | 16.8 ms |
| Clear with walking, startup pass preparation | 16.8 ms | 16.8 ms | 16.8 ms | 16.8 ms |

All four runs landed within 0.001 m of the 2 m clearance target and returned to 50,000 km. The first Clear recording has a sparse descent interval between 15,522 m and 15,286 m, so visual continuity there is inconclusive. The second Clear run reproduced a 116.6 ms gap on terrain entry. With the production startup preparation included in `5710cc0`, the longest blend gap in one repeat was 16.8 ms in both directions. The repeat had no callback gaps above 33.3 ms during descent or ascent. The effect on time to the first startup frame is unmeasured.

Three walking swaps at 4.7 m/s used staged props with zero refusals. At settled orbit the tracked GL buffer and texture requests totaled 47,952 and 33,958,592 bytes respectively before and after flight. These counts exclude driver overhead, browser memory and worker heap. Storm was a flight-only run. Recordings and JSON results are under `evidence/high-clear`, `evidence/high-storm`, `evidence/high-clear-final` and `evidence/high-clear-primed` in table order. The last run exercised the startup change before the elevated-water selection adjustment in the same commit.
