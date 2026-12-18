# Aster acceptance tracker

## V2 scorecard

V2 implementation · baseline `6f2059a` · 18 December 2026 · [Requirements](benchmark.md) · [Test method](test-method.md)

Automatic flight reaches both endpoint heights. The controller now preserves pose at both endpoints. Explicit picks now bypass automatic scouting. The remaining requirements have partial coverage or lack measurements.

| ID | Result | Finding and next check |
|---|---|---|
| C1 · Control | Partial | [Controller regression](../test/flight-controller.test.js) passes for both endpoints, exact poles and pause/resume. Both switches measured 0° axis change and less than 1 cm displacement. Repeat the [pose comparison](test-method.md#camera-handoff-probe) and inspect both transitions in motion. |
| C2 · Destination | Partial | The [center click and coordinate replay](../test/target-controller.test.js) now return to within 0.1 m of the original ocean target and hover at 2 m. Test full browser input across seeds. |
| W1 · Terrain | Partial | All four [High ridge profiles](#terrain-baseline) are below 2 px at p95. Stitched edges and local collision tests pass. Long routes remain unverified. |
| W2 · Geography | Partial | One basin and tributary. Connected watersheds, confluences and an outlet to the ocean are missing. |
| V1 · Sky and light | Partial | Shared single scattering and solar controls. Exposure adaptation, unified HDR composition and terrain self-shadowing are missing. |
| V2 · Clouds and water | Partial | Volumetric clouds and planet-fixed ripples. Check Storm banding, cloud shadows, reflections, displaced waves and foam stability. |
| V3 · Foreground | Partial | Eight land classifications, two tree forms, grass and stones. Check biome recognition, canopy variety and ground cover in motion. |
| E1 · Tour and UI | Partial | 116-second tour and collapsible controls. Check lighting and weather on takeover, shot substitutions, hidden status text and keyboard operation. |
| P1 · Display performance | Unverified | M5 callback intervals do not establish displayed FPS. Low, Medium and High need presentation measurements. Ultra cost is unmeasured. |
| P2 · Stability | Partial | Run the 30-minute browser soak with resource budgets and cancellations. |

C1 uses the flight controller with a controlled clock, stub DOM and no-op WebGL calls. It measures the pose on each side of the controller switch. A fresh browser run is still needed to assess visible motion. C2 compares ray hit, selected destination and final hover in the same fixture.

## Terrain baseline

The [terrain probe](test-method.md#terrain-and-picking-probe) compares the active ring geometry with the procedural surface at 22,701 locations per seed. The projected ridge measurements use 61 columns of a 1080p camera over a 1–12 km depth interval. They estimate geometry error independently of clouds, shading and camera motion.

| Seed | Height error p95 | Height error max | Ridge error p95 | Ridge error max |
|---|---:|---:|---:|---:|
| Aster | 85.34 m | 366.30 m | 35.89 px | 49.83 px |
| Voyager | 282.59 m | 646.98 m | 131.47 px | 160.97 px |
| Night | 91.10 m | 308.02 m | 41.41 px | 44.30 px |
| 123 | 169.75 m | 835.29 m | 41.47 px | 51.67 px |

The same High profiles on the M5 Mac after adaptive subdivision, measured with Node. The final column repeats the ridge test with half the 5 m sampling interval.

| Seed | Height error p95 | Height error max | Ridge error p95 | Ridge error max | Finer p95 |
|---|---:|---:|---:|---:|---:|
| Aster | 3.23 m | 39.36 m | 0.74 px | 2.50 px | 0.74 px |
| Voyager | 2.54 m | 122.65 m | 0.73 px | 1.21 px | 1.32 px |
| Night | 3.25 m | 75.46 m | 0.87 px | 1.55 px | 0.85 px |
| 123 | 2.60 m | 40.99 m | 0.99 px | 1.37 px | 0.98 px |

The 21 rings contain 237k–623k triangles before culling for these views. Voyager is sensitive to the sampling interval. Aster has one or more errors above 2 px. The test does not measure temporal stability or the orbital blend.
