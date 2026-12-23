# Verification method

## V2 evaluation

Use this section with the [v2 specification](../benchmark.md) and [scorecard](../acceptance.md#v2-scorecard). It defines the new tests. The existing scripts cover parts of these tests. Keep raw captures and traces in the ignored `evidence/` directory or in temporary storage. Summarize the current results in the scorecard.

## Freeze inputs before comparing

1. Pin the starting and candidate revisions. Start each clean checkout with `npm start`, block all non-local requests, check console and shader errors, and run `npm test`. Capture the untouched startup screen before opening panels, selecting a destination or warming caches.
2. Use the exact seed strings `Aster`, `Voyager`, `Night` and `123`. For a blind comparison, have the evaluator draw two additional seed strings once after freezing the builds. Reuse them on every entry and publish them with the results. A missing destination is a recorded outcome. Do not silently replace the seed.
3. Save a manifest per run with build and generator versions, device/GPU, OS, browser and backend, power and refresh mode, CSS viewport, DPR, actual buffer sizes, quality, seed, route, world positions and basis, projection, simulation times, light, weather, inputs, capture method, sample counts, omissions and errors. Mark warm-up, diagnostic overrides and software rendering. Preserve failed runs.
4. Compare visuals at High, 1920 × 1080 actual pixels, DPR 1, identical settings and a fixed clock for matched stills. Use the same generation version for geometry comparisons. Treat an intentional generation change as a separate world comparison. Never substitute a new destination for a frozen coordinate in a renderer comparison.

## Topics

- [Browser setup and regression checks](browser.md)
- [Evidence storage and recovery](evidence.md)
- [C1 · Continuous control](continuity.md)
- [C2 · Destinations and landmarks](destinations.md)
- [W1 · Terrain, ridges and shorelines](terrain.md)
- [W2 · Geography and drainage](watersheds.md)
- [V1–V3 · Independent review](visual.md)
- [V3 · Landscape comparisons](landscape.md)
- [V1 and V2a · Lighting and clouds](lighting.md)
- [V2b and V2c · Water appearance and motion](water.md)
- [V3b and V3c · Surface detail and vegetation](surfaces.md)
- [E1 · Console and cinematic tour](tour.md)
- [P1 · Performance](performance.md)
- [P2 · Stability and recovery](stability.md)

## Routes and measurements

| Run | Procedure | Evaluate |
|---|---|---|
| Default round trip · C1 | Aster, Automatic, normal buttons, no reset. Fly Clear, then repeat separately in Storm. Walk at normal speed for 120 m, lift off, land and return. Repeat in the same tab. | Record both endpoints, all eight altitude bands in both directions, cloud entry and exit, terrain changes and the first manual input. Check actual eye clearance against drawn triangles. Inspect continuous playback at normal speed. |
| Explicit selection · C2 | Test the baseline ocean point, a temperate forest, a mountain ledge, a bank, a night-side land point and a miss outside the disc. Include off-center hits after zoom, rotation and resize. | Save the original ray, visible surface hit, offered alternatives, confirmed target and arrival. Measure reprojection in buffer pixels and ground error as `R × atan2(length(cross(a,b)), dot(a,b))` for unit directions. Repeat the visit after reseeding away and back. |
| Landmark journey · C1, C2, W1, W2 | On each reference seed, select the bank by its river mouth in low orbit. Descend through broken clouds, walk 1 km upstream, lift to 100 m clearance, fly 50 km and reverse to the start. Climb back to orbit. Repeat the pick and descent on the two blind seeds. | Keep one uninterrupted input-driven run per seed. Track a bend, a ridge and the river mouth whenever each resolves to at least 4 pixels and is visible. Compare against the same projected anchors with weather disabled in a separate replay. Check stream backlog, collision, wet/dry state, stable plant IDs and revisited coordinates. |
| Edge cases · C1, W1 | Cross ±180° longitude, both poles, all cube-face edge orientations and corners if used, and the local/global transition at 18–23 km or its successor. Reverse during pending terrain work. Test exact pole vectors separately. | Finite orthonormal basis, continuous heading, complete edges and no stalls at the site limit. Test pause/resume, boost, rapid descent, input blur and roll. Inspect fixed-pose pairs immediately before and after replacement. |
| Tour and UI · E1 | Run the entire tour in real time. In separate runs interrupt during cloud entry, low flight and both regional transfers, including immediately before and after each transfer. Try all shortcuts and adjust each setting independently. | Verify control on the next input, camera and environment continuity, shot coverage and duration. Check startup, selection and hidden HUD at desktop size and 320 × 400. Keep an uncut capture separate from timing. |
