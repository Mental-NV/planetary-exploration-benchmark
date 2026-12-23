# E1 · Direction and usability

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#e1--direction-and-usability) · [Method](../testing/tour.md) · [Architecture](../architecture/navigation.md)

## Findings and next checks

Low and High tours completed in real time. The [latest tour](#integrated-tour) ran in 116.04 s. [All twelve shots](#tour-coverage) were sampled on each reference and survey seed. [Worker staging](#live-tour-transfers) removed the long transfer gaps. The [sunset approach](#sunset-approach) crosses one shore. [Flight controls](#flight-controls), [environment controls](#environment-controls) and [hidden HUD controls](#hidden-console) have browser checks. [Playback](C1-control.md#recording-playback) completed at 1×. [Placement scheduling](#placement-scheduling) reduced the worst callback gap through cloud and forest.

## Flight controls

In Chrome 159 on Apple M5, the [local control check](../../tooling/flight-input-smoke.mjs) entered and exited fullscreen with F. At 100 m over the sea, each arrow matched its WASD equivalent to within 1 cm. A 320 ms forward press moved 6.68 m, rising to 9.01 m after scrolling by −200 pixels. Shift multiplied forward travel by 2.30. E banked the camera to 0.32 rad and the bank held on release. Q reversed the bank to −0.32 rad. Enabling auto-level reduced it to −0.0021 rad after 1.008 s. These motion checks used the virtual clock at Low on a 960 × 600 viewport.

## Environment controls

The [settings check](../../tooling/environment-smoke.mjs) covered 18 independent changes in Chrome 159 on Apple M5 at fixed 1920 × 1080. Each changed at least 36,428 pixels by four or more levels in a channel. Returning to the original setting reproduced every RGB byte. At 50,000 km, turning off wind after 35 s changed the image by only two levels at most. In the cloud deck and at 2 m among trees it changed 181,194 and 478,414 pixels respectively by at least four levels. The original field-of-view slider rounded 1.00 to 1.01 and could only reach 1.49. The finer step preserves the 1.01 default framing and accepts 0.65, 1.00 and 1.50 exactly.

Resizing to a compact screen during keyboard navigation sometimes closed the panel between the tour button and the environment controls. A focused tour button reproduced the collapse on `338cd3a` at 320 × 400. The panel now stays open through a resize with focus on the tour button, weather selector or seed at all three compact sizes. All 27 controls remained reachable. The material slider and plant and rock controls now describe their separate effects.

## Hidden console

On `34bc614`, the centre of the startup globe was behind the console at 320 × 400, 375 × 667 and 667 × 320. At 320 × 400 a click there hit **Descend**. With the compact console the [selection check](../../tooling/compact-smoke.mjs) reached the canvas at all three sizes and 1920 × 1080. At default zoom the console cleared the full disc by at least 3.6 CSS px even after selecting a target. Both primary actions stayed visible. The 27 keyboard controls remained reachable on all three small screens. Resizing with the seed field focused preserved focus. Desktop Tab order, context loss and launch controls passed in Chrome 159.

On `76c7500`, pressing **Tab** after clicking the canvas and hiding the HUD left the pilot grounded. The [manual flight check](../../tooling/global-flight-smoke.mjs) now verifies lift-off, landing, canvas focus and **Esc** revealing and focusing the console. Normal focus traversal before clicking the canvas still works. [Console checks](../../tooling/console-smoke.mjs) passed in Chrome at 960 × 650, 375 × 667, 320 × 400 and 667 × 320.

## Tour coverage

The [High tour probe](../../tooling/tour-smoke.mjs) sampled all twelve shots on the four reference and two survey seeds. At 45 seconds in `45373f8` five of the six eyes exceeded the 5,300 m test ceiling. Only Aster fell in the target range. The highest eye was 6,482.71 m. The revised path sets the cloud knot at 45 seconds and subtracts local ground elevation from 4,500 m, with 650–4,000 m clearance. The six measured heights were 4,499.88–4,550.70 m. Cloud coverage at a particular point still depends on weather.

On Chrome 159, M5, 1920 × 1080, the revised run captured all 72 views and passed the nine interruption checks. The forest assertion now reads the biome separately from the shot title. All six reported temperate forest with 3,775–4,740 visible instances. Each sea pass was over water at 7 m and each sunset over dry land at 2 m. The 18 [momentum samples](C1-control.md#tour-momentum) also passed. All 138 logic tests passed.

A separate live Aster recording traversed all twelve phases in order and returned to orbit. The 116.047 s VP8 file decoded to 1,802 frames. Gaps of 1.451, 1.341 and 5.827 s occurred at the start and the two regional changes where terrain was built synchronously. The longest gap extended into the sea shot. These are capture timestamps under concurrent load. Native display pacing remains unverified.

## Live tour transfers

The [real-time check](../../tooling/tour-stream.mjs) used fresh Aster tabs, High 1920 × 1080, Chrome 159 on Apple M5. It started with **C** and observed the controller and canvas through all twelve phases and the return to orbit. The runs were sequential. The pinned `51a83f9` build generated terrain synchronously. The revised director starts each job during the global view.

| Measurement | Pinned | Worker |
|---|---:|---:|
| Key to orbit (s) | 116.037 | 116.038 |
| Observed callbacks | 6,335 | 6,651 |
| Longest callback interval (ms) | 4,148.1 | 140.2 |
| Decoded VP8 frames | 3,303 | 3,455 |
| Largest video timestamp gap (ms) | 4,183 | 141 |

The earlier pauses occurred on startup, at 62 s and at 84.5 s. In the revised run the mountain, forest and coast were ready at 0.959, 59.872 and 87.138 s. Preparation took 926, 833 and 5,099 ms including 1.4, 0.8 and 9.6 ms staging uploads. There were no missing local surfaces, safety waits or stale jobs at the end. The longest remaining callback interval was at 46.44 s during cloud passage. This is a functional recording with a callback observer. It cannot certify native presentation.

The [cancellation check](../../tooling/tour-cancel-smoke.mjs) withheld four worker responses. Escape preserved the eye, basis, lens and environment on startup and both transfers. Holding the coast job into local descent preserved the last global pose. Reset also cancelled a pending job. All four workers terminated. The [controller fixture](../../test/tour-velocity.test.js) completed the route without a worker. The complete logic suite passed 139 tests.

## Sunset approach

The [frame scan](../../tooling/playback-continuity.mjs) flagged Aster at 99.949 s on the build with the cloud fade fix. The mean absolute luma change across that frame was 27.41 levels. In self-review the camera rushed through shallow water, dry islands and trees. Sampling the path at 60 Hz found seven shore crossings and a peak horizontal speed of 1,629 m/s between 94 and 101 s. On Night and 123 the peak was 2,443 m/s. A first shorter approach still looked inland at sunset on Voyager and Night.

The revised director found a 192 m approach for all six benchmark seeds. In Chrome 159 on Apple M5 at High 1920 × 1080, the [mesh check](../../tooling/tour-smoke.mjs) sampled 169 poses per seed. Each path crossed one shore with a peak eye speed below 41.15 m/s. The sun and water were both visible in each 2 m sunset frame. The 72 stills and nine interruption checks passed separately on High and Low. All 25 foreground samples in the Low ocean control remained covered by the local mesh.

The revised Aster recording completed 12 shots in 116.03 s with no missing terrain or waits. At 94–101 s the largest mean absolute luma change fell to 7.64 levels and p95 from 18.06 to 6.60. The two recordings had 181 and 210 frames in that interval under different concurrent loads. In the revised clip foam gave way to a single beach and the reflection remained in view during the retreat. The largest callback gap was 164.2 ms during cloud passage. The longest encoded timestamp gap was 167 ms. This leaves pacing work outside the coastal shot. Unseen seeds can still fall back to the wider transect.

## Integrated tour

The [live tour](../../tooling/tour-stream.mjs) on `edbe204` ran in headless Chrome 159 on Apple M5, Aster High at 1920 × 1080 and DPR 1. It traversed all twelve shots and returned to orbit after 116.04 s, with three staged builds and no terrain waits. The longest interval among 6,541 callbacks was 69.5 ms during cloud passage. The 475 placement slices took 1,930.2 ms in total and at most 6.1 ms each. Across 5,794 samples the smallest estimated flat-ground margins were 155.9 m for mature trees, 57.3 m for young trees, 44.4 m for grass and 6.39 m for stones.

The recording overlapped the endurance run. It decoded to 3,438 frames over 115.99 s with a maximum timestamp gap of 72 ms and no flat frames. Normal-speed replay took 116.024 s with one dropped video frame and no interruptions. The later endpoint change in `961f77b` affects automatic flight.

## Placement scheduling

In an [instrumented Aster tour](../../tooling/tour-stream.mjs) on `70ac25d`, all six callback gaps over 50 ms overlapped placement of trees, stones or grass. The longest was 164.4 ms at 46.45 s during cloud passage. The forest scan occupied 164.1 ms of that interval. The next longest was 100.0 ms in the valley with 99.6 ms spent placing young trees.

In fresh Chrome 159 tabs on Apple M5, High 1920 × 1080 at DPR 1, all four measured tours below completed twelve shots and returned to orbit in 116.03–116.04 s with three worker builds and zero terrain waits. Each row gives the worst interval between callbacks, the longest and total placement work on the main thread, and the number of frames per band with a potential gap at the edge of a flat surface. Frame counts vary with timing. Some runs overlapped CPU tests.

| Scheduling | Gap (ms) | Longest work (ms) | Total work (s) | Forest | Young trees | Grass | Stones |
|---|---:|---:|---:|---:|---:|---:|---:|
| `70ac25d` | 151.4 | 151.2 | 1.31 | 1 | 20 | 10 | 18 |
| Short slices | 38.3 | 6.5 | 2.06 | 20 | 52 | 56 | 25 |
| Earlier start | 41.3 | 6.0 | 2.97 | 0 | 0 | 0 | 0 |
| Earlier start and cache reuse | 38.4 | 7.4 | 1.96 | 0 | 0 | 0 | 0 |

In the last run, 459 slices produced 65 completed uploads across 6,634 observed frames. The smallest estimated margins over 5,911 band samples were 174.9 m for mature trees, 42.4 m for young trees, 5.4 m for grass and 56.5 m for stones. Starting earlier increased the total work relative to the original 42 uploads. The four [reversal checks](V3-landscape.md#fast-reversals) also interrupted partial jobs and changed a forest request from 525 to 925 m west. The active centre went straight from 0 to 920 m west in all four cases. Full buffers matched on return. These checks cover sampled placement and callback timing. Occlusion, sloped terrain and displayed frame rate require separate evidence.

One concurrent VP8 capture had a 1,351 ms gap at startup, before the first placement callback. The first shot was observed 1.37 s after **C**. Repeating the same instrumented recording with no other test running yielded 3,454 decoded frames over 115.987 s, a maximum timestamp gap of 65 ms and no flat frames. The worst callback gap was 60.6 ms during cloud passage. The longest placement slice took 6.1 ms. Both recordings kept nonnegative estimated margins. In self-review at 45–51 s the hill emerged gradually through cloud. At 69–75 s the individual trees resolved at different distances, though distant woodland still showed strong light and dark patches. The isolated run did not reproduce the startup delay. Its cause is unresolved.

## Tour coast checks

On 23 December 2026, the [tour](../../src/tour.js) at `6214e5f` flew over dry land at 94 seconds on Voyager and 123. The revised search found ocean on both seeds and preserved the camera poses on Aster and Night. Two additional [regression seeds](../../test/tour.test.js) cover a first choice in polar day (`Survey 2`) and a first search with no coastal candidate (`Survey 42`).

Headless Chrome 159.0.8154.113 on Apple M5, ANGLE Metal, sampled all six seeds at High (1920 × 1080) and Low (614 × 345). At 94 seconds the mesh waterline was negative and telemetry reported Ocean on every visit. Eye altitude above mean sea level was 7.00 m on High and 6.87–7.00 m on Low. At 101 seconds all sites were dry with the sun at 2.87°. The [browser test](../../tooling/tour-smoke.mjs) also completed the 116-second Aster tour on Low and checked nine interruptions without errors. These checks do not measure display pacing or the visibility of the sun through terrain.
