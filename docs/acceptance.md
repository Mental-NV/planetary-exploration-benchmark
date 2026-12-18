# Aster acceptance tracker

## V2 scorecard

Baseline `6f2059a` · 18 December 2026 · [Requirements](benchmark.md) · [Test method](test-method.md)

Automatic flight reaches both endpoint heights. Camera continuity, destination accuracy and terrain shape fail the v2 criteria. The remaining requirements have partial coverage or lack measurements.

| ID | Result | Finding and next check |
|---|---|---|
| C1 · Control | Fail | At touchdown the forward axis turns 171.98°. On return the right axis flips 180° and the eye shifts 1,018.61 m. Repeat the [pose comparison](test-method.md#camera-handoff-probe) and inspect both transitions in motion. |
| C2 · Destination | Fail | Clicking the center of Aster’s initial ocean view selects land 344.66 km away. Test explicit picks separately from automatic scouting. |
| W1 · Terrain | Fail | All four [ridge profiles](#terrain-baseline) exceed 2 px at p95. Stitched edges and local collision tests pass. Long routes remain unverified. |
| W2 · Geography | Partial | One basin and tributary. Connected watersheds, confluences and an outlet to the ocean are missing. |
| V1 · Sky and light | Partial | Shared single scattering and solar controls. Exposure adaptation, unified HDR composition and terrain self-shadowing are missing. |
| V2 · Clouds and water | Partial | Volumetric clouds and planet-fixed ripples. Check Storm banding, cloud shadows, reflections, displaced waves and foam stability. |
| V3 · Foreground | Partial | Eight land classifications, two tree forms, grass and stones. Check biome recognition, canopy variety and ground cover in motion. |
| E1 · Tour and UI | Partial | 116-second tour and collapsible controls. Check lighting and weather on takeover, shot substitutions, hidden status text and keyboard operation. |
| P1 · Display performance | Unverified | M5 callback intervals do not establish displayed FPS. Low, Medium and High need presentation measurements. Ultra cost is unmeasured. |
| P2 · Stability | Partial | 64 Node tests passed. Run the 30-minute browser soak with resource budgets and cancellations. |

C1 uses the flight controller with a controlled clock, stub DOM and no-op WebGL calls. It measures the pose on each side of the controller switch. A fresh browser run is still needed to assess visible motion. C2 compares the original ray hit with the selected destination before launch.

## Terrain baseline

The [terrain probe](test-method.md#terrain-and-picking-probe) compares the active ring geometry with the procedural surface at 22,701 locations per seed. The projected ridge measurements use 61 columns of a 1080p camera over a 1–12 km depth interval. They estimate geometry error independently of clouds, shading and camera motion.

| Seed | Height error p95 | Height error max | Ridge error p95 | Ridge error max |
|---|---:|---:|---:|---:|
| Aster | 85.34 m | 366.30 m | 35.89 px | 49.83 px |
| Voyager | 282.59 m | 646.98 m | 131.47 px | 160.97 px |
| Night | 91.10 m | 308.02 m | 41.41 px | 44.30 px |
| 123 | 169.75 m | 835.29 m | 41.47 px | 51.67 px |

Halving the profile sampling interval from 5 m to 2.5 m changed each p95 by less than 0.4 px.
