# C2 · Destination fidelity

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#c2--destination-fidelity) · [Method](../testing/destinations.md) · [Architecture](../architecture/navigation.md)

## Findings and next checks

Chrome confirmed [raised banks](#raised-banks), five [destination replays](#destination-replay), [landmark journeys](#landmark-journeys) and [two post-freeze picks](#survey-flights). [Landmark projections](#landmark-projections) agree through swaps. [Paired visibility](#landmark-visibility) covers all six seeds. A [two-sided flight](#dry-ridge) confirmed a dry Night crest. Visual recognition remains open.

## Survey flights

The [landmark journey](../../tooling/landmark-journey.mjs) ran on both [survey seeds](W2-geography.md#six-seed-survey) in Chrome 159 on Apple M5, High 1920 × 1080 with Partly cloudy. A 400 km pick produced temperate forest at 55.242115° N, 10.002037° E on the first seed and grassland at 34.963120° N, 37.979052° E on the second. All four arrivals were within 1 cm of their selected point at 2 m clearance. Each run walked upstream, flew out and back at about 100 m clearance and returned to 50,000 km with the selection intact.

| Build and seed suffix | Walk (m) | Out / back (m) | Distance from liftoff after flight (m) | Mesh changes | Max eye correction (mm) | Matched objects |
|---|---:|---:|---:|---:|---:|---:|
| `76c7500` · f82229cb90 | 1,012 | 50,041 / 50,066 | 25.02 | 66 | 0.122 | 1,114 |
| `45373f8` · f82229cb90 | 1,010 | 50,052 / 50,067 | 15.56 | 83 | 0.233 | 1,114 |
| `76c7500` · c56a77f85c | 1,010 | 50,055 / 50,063 | 7.13 | 64 | 0.600 | 902 |
| `45373f8` · c56a77f85c | 1,010 | 50,067 / 50,068 | 0.99 | 78 | 0.221 | 903 |

Object comparisons used the same 60 m plot centred at each run's liftoff. Real-time key release changed the plot centre slightly between runs. Every sampled ID, kind, size and variation matched on return within its run. The same ground point stayed dry with at most 0.82 mm difference in height. No sampled ground penetration or loss of contact occurred. Maximum callback gaps were 290–429 ms with other jobs running. Continuous image tracking and independent review remain open.

## Landmark visibility

On `34bc614`, six High 1920 × 1080 flights repeated the bank selection, 1 km walk, 50 km flight each way and ascent in Chrome 159 on Apple M5. At 6,393 sampled poses, the [visibility probe](../../tooling/landmark-visibility.mjs) compared the Clear and Partly cloudy centre pixels of 12,272 projected landmarks. The first surface depth agreed across weather for every pair. All 2,492 direct canvas spot checks matched the diagnostic RGB bytes exactly. The reported counts below require surface depth within tolerance **and** cloud opacity at most 25/255.

| Seed | Projected samples | Open mouth | Open bend | Open ridge | Canvas checks |
|---|---:|---:|---:|---:|---:|
| Aster | 1,867 | 91 | 15 | 34 | 378 |
| Voyager | 2,168 | 45 | 40 | 10 | 436 |
| Night | 1,550 | 20 | 8 | 0 | 314 |
| 123 | 2,414 | 25 | 33 | 12 | 496 |
| Survey-f82229cb90 | 2,142 | 24 | 29 | 15 | 436 |
| Survey-c56a77f85c | 2,131 | 39 | 21 | 77 | 432 |

Depth agreed with the anchor for 552 samples, including 538 with open sky along the ray. Another 8,874 first hits were nearer, 2,011 farther and 835 had no local depth. Night's ridge had 153 nearer hits and 37 without local depth. A slope at a grazing angle can shift the sampled hit. These are measurements of individual rays. They cannot establish recognition of a whole landmark or continuous visibility between samples.

Across 519 replacements, 657 paired projections shifted by less than 0.000065 px. Peak same-time eye correction was under 0.265 mm. All 5,533 sampled object identities matched on return. A shorter Aster repeat with the subsequent foreground clipping change matched all 142 direct RGB checks. These instrumented flights include extra renders and readback.

## Dry ridge

The earlier selector measured a drop to the bed under a tributary on Night. A separate 2.5 km diagnostic on `82e9a99` showed that the apparent crest was a riverbank. The [selector](../../tooling/landmark-projection.mjs) now requires dry terrain at the centre and 1 km to either side. The other five seeds retained their anchors on that build. Old logs still use their original selection rule. An attempt to approach the new Night crest with 1,050 m clearance found no open, depth-aligned centre on the near side in 31 samples.

On `aster-3.13` the dry crest was 1,493 m above sea level with at least 45 m of drop on both flanks. The [extended Night flight](../../tooling/landmark-journey.mjs) used High 1920 × 1080 in Chrome 159 on Apple M5. It walked 1,007 m, flew 50 km out and back at about 100 m clearance and returned within 18.89 m with 1,027 of 1,027 root identities matching. An additional crossing at 221 m clearance confirmed the crest from both sides. Five of 42 near-side and 12 of 41 far-side samples met the original cloud and depth limits.

The trip continued to orbit with the original bank selected. In total 33 ridge, 28 mouth and 19 bend observations met both limits. All 456 direct RGB checks agreed. Across 90 terrain swaps, 102 paired projections moved less than 0.0005 px and the largest same-time eye correction was 1.64 mm, rounded up. This supplements the valley route with a dedicated crossing. It does not show uninterrupted ridge visibility from the river.

### Current baseline repeat

On 30 December, the complete extended Night journey and projection checker passed on `9b75fea` in headless Chrome 159 on Apple M5, High 1920 × 1080, Partly cloudy. The walk covered 1,007.32 m at 2 m clearance, and the 50,044.37 m outbound and 50,044.76 m inbound flights returned within 0.64 m of liftoff. All 1,026 sampled roots matched; the original pin remained selected at 50,000 km. At approximately 220 m clearance, 14 of 41 near-side and 9 of 40 far-side observations were open and depth-aligned. The entire journey had 40 such ridge observations, 49 mouth and 15 bend; all 442 direct RGB comparisons agreed. Across 104 terrain swaps, 118 paired projections shifted by less than 0.000093 px and maximum same-time eye correction was 0.343 mm (rounded up). No browser error, loss of contact or terrain refusal was reported.

These are instrumented native-machine checks, not displayed-frame timing or independent visual recognition. The maximum measured callback gap was 256.3 ms during this extra-readback test.

## Landmark projections

The [projection check](../../tooling/landmark-projection.mjs) used the original logged camera axes and generator for each High 1080p journey. For each seed it tracked the centre of the outlet, the strongest turn in the next 8 km upstream of the selected bank, and a nearby crest with ground falling away on both flanks. The width test uses the channel width or the 2 km crest section and assumes a face-on view.

| Build | Seed | Samples | Replacements | Pairs in view | Maximum shift (px, rounded up) |
|---|---|---:|---:|---:|---:|
| `b25faa8` | Aster | 1,562 | 86 | 96 | 0.000011 |
| `b25faa8` | Voyager | 1,574 | 83 | 118 | 0.000006 |
| `b25faa8` | Night | 1,559 | 82 | 80 | 0.000514 |
| `b25faa8` | 123 | 1,574 | 82 | 100 | 0.000024 |
| `45373f8` | Survey-f82229cb90 | 1,653 | 83 | 109 | 0.000042 |
| `45373f8` | Survey-c56a77f85c | 1,816 | 78 | 106 | 0.000043 |

Across 494 terrain replacements, all 609 projected points with a centre in frame and a nominal width of at least four pixels met those conditions on both sides. The check includes potentially hidden landmarks. It measures the shift caused by the camera handoff only. Terrain occlusion, cloud cover and the actual rendered contours need separate comparisons.

## Landmark journeys

The [input-driven run](../../tooling/landmark-journey.mjs) used `b25faa8`, Chrome 159 on Apple M5, High 1920 × 1080, Partly cloudy. Each journey selected the Reed bank at 400 km, descended, walked upstream, lifted to 99.75–101.60 m, flew out and back, and climbed to 50,000 km with its original selection. Return errors below measure distance to the low-flight start after braking. All landings were within 1 cm of their selected point.

| Seed | Walk (m) | Out (m) | Back (m) | Return error (m) | Matched instances | Swaps |
|---|---:|---:|---:|---:|---:|---:|
| Aster | 1,008.38 | 50,054.27 | 50,055.25 | 0.99 | 1,134 | 86 |
| Voyager | 1,010.26 | 50,052.65 | 50,056.21 | 3.56 | 1,126 | 83 |
| Night | 1,008.01 | 50,058.56 | 50,058.78 | 0.24 | 1,022 | 82 |
| `123` | 1,008.79 | 50,058.59 | 50,053.22 | 5.37 | 230 | 82 |

Across 333 replacements the largest same-time eye correction was 1.83 mm. No sampled walking eye left the 2 m ±1 cm range. No refusal, collision, wet/dry change at the revisit, missing root, pending terrain on return or browser error was recorded. All 3,512 roots checked within 60 m matched in cell, kind, size and variation with less than 5 cm position error. The first two runs printed the revisit summary only to the console. Subsequent runs also retain it in the JSON file.

These headless sessions ran in pairs alongside other diagnostics. The longest observed callback interval was 286.7 ms. The run logged controller state and screenshots at stops. It leaves continuous visual tracking of the bend, ridge and outlet, the clear-weather comparison and independent playback review open.

## Raised banks

The old picker could move a ray from the channel onto a dry bank, then revert to the sphere while leaving the marker at water height. On Aster Reed this displaced the pin by up to 1.73 px at 400 km and 31.21 px at a diagnostic 23 km. With a continuous projection, all 15,392 [test rays](../../test/navigation.test.js) across both rivers, four seeds, two altitudes and two lens settings reprojected within 0.1 px.

Chrome 159 at High 1920 × 1080 placed all 56 [bank pins](../../tooling/bank-pick-smoke.mjs) at the clicked pixel after dragging and zooming to 400 km. All 19 inland-water and 37 dry selections agreed with the adjacent surface mask. In the Reed transition check, the maximum shoreline displacement was 2 px on descent, 1 px on ascent and 1 px in the overhead survey. The sea horizon stayed within 1 px.

## Destination replay

The [five-site check](../../tooling/destination-replay-smoke.mjs) used Aster, High 1920 × 1080, Clear, Chrome 159 on Apple M5. It used a virtual clock for the flights and waited for terrain preparation. The initial ocean click and four off-center clicks after rotating, zooming and resizing all placed the marker at the requested pixel. A sky miss cleared the target. Each return preserved the coordinates. Regenerating Night and then Aster cleared the target before each coordinate replay from high orbit. The night-side grassland stayed in darkness. The ocean hover and all grounded visits kept 2 m clearance within 1 mm.

| Site | Replay distance from click | Matching objects within 100 m | Largest profile change |
|---|---:|---:|---:|
| Ocean | 4.18 cm | 0 | 0.10 mm |
| Temperate forest | 4.22 cm | 2,898 | 1.45 mm |
| Alpine ledge | 3.51 cm | 2,633 | 1.19 mm |
| Reed bank | 2.83 cm | 2,565 | 0.17 mm |
| Night grassland | 0.75 cm | 2,667 | 0.32 mm |

All 10,763 object cells in the GPU buffers retained kind, size, variation and orientation within the test tolerance. Horizontal root positions shifted by less than 0.01 mm. These counts include instances outside the field of view. Bisection found the same Reed shoreline within 0.2 mm. These are endpoint comparisons. They do not measure display cadence or establish continuity along a walking route.

On 23 December 2026, the [real-time browser check](../../tooling/target-smoke.mjs) reproduced a lost destination confirmation after returning to orbit on `815497c`. The point remained selected, but the button read **Descend** and the site summary was blank. The revised controller restored **Descend to selected site**, the marker and the original bank summary.

Headless Chrome 159.0.8154.113 on Apple M5, High, Clear, 960 × 650, Aster. The first landing at the Reed river mouth bank was within 1 mm of the confirmed point. After regenerating Night and then Aster, replaying `7.642950, 108.116422` landed 6.2 mm from the original point. Eye clearance was 2.000 m on both visits.
