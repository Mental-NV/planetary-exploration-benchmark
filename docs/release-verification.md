# Release-candidate verification

Renderer revision: [M37](https://github.com/Mental-NV/planetary-exploration-benchmark/commit/c7c68d0012095cd48b37771f6be299ca1ca1da0a). Results below are from Linux Chromium with the ANGLE/SwiftShader software renderer unless noted. They verify behavior, not device FPS.

| Check | Result |
|---|---|
| Clear and Storm round trips, High, 420 × 260 actual buffer | Both descended to 2 m and returned to 50,000 km on the normal controls. Each passed 25 pixel checks, with no browser errors. |
| Two landings in a single tab, Low, 268 × 172 actual buffer | Descent, three streamed boundaries on foot at normal speed, ascent, then a second landing and ascent without reset. Measured clearance stayed at 2 m on the checked swaps; maximum eye adjustment was 4.34 cm. Tracked orbital WebGL allocations returned to their initial settled counts. |
| Live cinematic, High/Clear, 420 × 260 actual buffer | Normal button click to return to manual orbit took about 116 seconds. No browser errors. A separate Low run checked live Esc and preserved the camera on nine fixed-phase Esc checks. |
| Offshore camera, Low/Clear | The [fixed camera coverage test](near-plane.md) detects the missing foreground on M36 and passes all 25 samples on M37. |
| Six-cycle stability check in one tab | 349 seconds. Each cycle descended to 2 m, crossed a terrain boundary under normal input after a QA position setup, rendered a resized High/Storm view, returned to orbit, and reseeded. All six settled snapshots matched the initial tracked WebGL handles and bytes (556,776 buffer bytes and 1,607,344 texture bytes), with 41 framebuffer checks and no browser errors. This measures app-issued allocations, not browser or driver memory. |

## Motion review and limits

The High/Clear tour recording covered the repaired offshore shot (~92–97 seconds). The missing-foreground band did not reappear in the sampled frames; 46 video frames decoded in that window, with a largest video timestamp gap of 300 ms. Video timestamps are only approximately aligned to tour time. This shows the repaired shot in motion, not smooth presentation. At the following shoreline turn the existing route crosses both wet and dry shoals at low height, producing a quick change in foreground material.

The longest render callback gaps overlapping the terrain blend were approximately 250/117 ms (Clear descent/ascent) and 317/183 ms (Storm). Render callbacks are not displayed frames. The full near/far handoff and 1080p target still require [native review](native-performance.md).

## Cloud-only recheck after vegetation batching

[Revision 4f603dd](https://github.com/Mental-NV/planetary-exploration-benchmark/commit/4f603dd84e48938f3fd6a6760834c34703cda69d) passed a Low/Clear round trip with a true 1920 × 1080 WebGL buffer (1280 × 720 CSS viewport, DPR 1). It reached 2 m and returned to 50,000 km, with 25 sample pixels at each key pose and no browser errors. At this buffer size, the largest software render callback gaps overlapping the terrain blend were 1.23 s on descent and 1.17 s on ascent. This is a resolution and navigation check, not a smoothness pass.

A separate High/Storm round trip at 420 × 260 actual pixels passed the same functional checks; the largest overlapping callback gaps were 350/183 ms. An injected WebGL context loss froze the camera; a reload restored the orbital view and a nonblank WebGL readback with no error. This verifies recovery via reload, not continuation of the interrupted scene. No native hardware measurements were made.
