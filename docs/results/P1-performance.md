# P1 · Responsiveness and performance

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#p1--responsiveness-and-performance) · [Method](../testing/performance.md) · [Architecture](../architecture/index.md)

## Findings and next checks

The [follow-up](../approach-timing.md) covers 60 of 96 planned forest and surf passes. High Storm and Ultra remain open. See also the [original approaches](#forest-and-surf) and [warmed flights](#warmed-flights). [First use](#first-use), [instance culling](#visible-instances), [foliage overdraw](#foliage-overdraw) and [background depth testing](#background-depth-testing) have controls. [Upload costs](#upload-costs) and [forest flights](V3-landscape.md#long-forest-approaches) cover buffer calls and terrain swap time. Low, Medium, High and Ultra all lack distinct presented-frame measurements.

## Forest and surf

The [screening draws](../../tooling/landscape-cadence.mjs) on `469b336` used High, 1920 × 1080 at DPR 1 and maximum waves. Night's tropical canopy submitted 1,941 instances and 4,900 shadow casters compared with 930 and 4,272 at the Voyager forest. Voyager's breakers were the most expensive of four coast views, at 16.2 ms in Clear and 20.8 ms in Storm for draw plus readback. The other three ranged from 7.6 to 13.1 ms. All six sites used the mean terrain mesh for any visible water, with no additional deep-water swell triangles.

The following [native trials](../testing/performance.md#performance-and-endurance) used visible Chrome 159.0.8154.113 on Apple M5 via ANGLE Metal. The two builds alternated order on Low fixed at 1920 × 1080, DPR 1. Each pass held W for 112 m at 100 m clearance after 100 warm callbacks. The initial cameras, settings and environment matched exactly before warm-up. All 10,643 motion samples in 24 passes were in focus. No capture, timer queries, readback or allocation tracking ran during movement. Power mode and physical refresh were unrecorded.

| Build | Site | Weather | Callback p50 / p95 / p99 / max (ms) | Max feedback gap (ms) | Dropped / partial reports |
|---|---|---|---|---:|---:|
| `e379be2` | Night canopy | Clear | 8.3 / 9.6 / 10.3 / 33.3 | 41.67 | 13 / 1,015 |
| `469b336` | Night canopy | Clear | 8.3 / 9.9 / 10.4 / 10.4 | 16.67 | 0 / 0 |
| `e379be2` | Night canopy | Storm | 8.3 / 10.1 / 10.3 / 33.2 | 16.67 | 10 / 1,017 |
| `469b336` | Night canopy | Storm | 8.3 / 16.0 / 17.1 / 17.8 | 16.67 | 87 / 1,240 |
| `e379be2` | Voyager breakers | Clear | 8.3 / 10.1 / 10.4 / 10.4 | 25.00 | 3 / 1,028 |
| `469b336` | Voyager breakers | Clear | 10.0 / 17.6 / 18.2 / 18.6 | 19.55 | 465 / 946 |
| `e379be2` | Voyager breakers | Storm | 8.3 / 9.8 / 10.3 / 10.4 | 25.00 | 3 / 1,023 |
| `469b336` | Voyager breakers | Storm | 16.3 / 17.9 / 18.3 / 24.7 | 16.85 | 552 / 832 |

Intervals show the worst value across three trials per row. No callback interval exceeded 33.3 ms. Feedback gaps are between distinct compositor timestamps. Dropped and partial pipeline reports are totals across each set of three. One sequence can have several reports. The higher callback p95 at the river mouth in both weathers motivated a separate test of the [inlet projection](W1-terrain.md#tidal-inlet). Displayed FPS remains unverified.

## Upload costs

The [separate moving diagnostic](../../tooling/landscape-cadence.mjs) used High headless Chrome 159 on Apple M5 with the [bed optimization](W1-terrain.md#bed-evaluation), 1920 × 1080 and DPR 1. Each 112 m pass remained inside one terrain window. No terrain worker or replacement was pending during any sample. Placement queued at most one idle callback against the four-band limit. The longest slices exceeded the 5 ms target by up to 0.4 ms. They include the work to finish a group of cells or upload a batch.

| Approach | Weather | Peak submitted instances | Peak instance stream (bytes) | Buffer calls | Total CPU time in buffer calls (ms) | Idle slices | Longest slice (ms) |
|---|---|---:|---:|---:|---:|---:|---:|
| Night canopy | Clear | 1,975 | 55,468 | 260 | 1.3 | 19 | 5.4 |
| Night canopy | Storm | 1,974 | 55,440 | 247 | 2.8 | 22 | 5.4 |
| Voyager breakers | Clear | 1 | 28 | 243 | 1.0 | 13 | 5.0 |
| Voyager breakers | Storm | 1 | 28 | 213 | 0.4 | 13 | 5.1 |

These are main-thread calls to `bufferData` during motion. Individual calls took at most 0.1 ms at the available clock precision. The measurements exclude site setup and asynchronous GPU work. Other tests shared the device.

## Warmed flights

The [native flight](../../tooling/continuous-flight.mjs) used Chrome 159 on Apple M5 via ANGLE Metal. Two frozen builds alternated order on the Aster automatic route, three warmed runs each in Clear and Storm. All twelve ran in visible windows with Low at fixed 1920 × 1080, DPR 1. Every motion sample was in the foreground. Adaptive scaling, recording, pixel readback, GL allocation tracking and timer queries were off. Power mode and physical panel refresh were unrecorded.

Each cell below gives the worst measurement across three runs. Launch is click to first moving submission. The callback columns show p50 / p95 / p99 / maximum in milliseconds. Motion excludes the idle pause between descent and ascent. No moving callback interval exceeded 33.3, 50 or 100 ms.

| Revision | Weather | Launch (ms) | Descent | Ascent | Motion |
|---|---|---:|---|---|---|
| `36154c2` | Clear | 6.7 | 8.3 / 10.3 / 10.4 / 24.9 | 8.3 / 10.2 / 10.4 / 16.9 | 8.3 / 10.3 / 10.4 / 24.9 |
| `61c2998` | Clear | 6.5 | 8.3 / 10.3 / 10.4 / 24.9 | 8.3 / 10.3 / 10.4 / 17.2 | 8.3 / 10.3 / 10.4 / 24.9 |
| `36154c2` | Storm | 6.7 | 8.3 / 10.3 / 16.7 / 25.0 | 8.3 / 15.0 / 16.7 / 18.8 | 8.3 / 10.4 / 16.7 / 25.0 |
| `61c2998` | Storm | 7.7 | 8.3 / 10.3 / 16.7 / 25.0 | 8.3 / 10.4 / 16.7 / 18.8 | 8.3 / 10.3 / 16.7 / 25.0 |

The [trace analysis](../../tooling/presentation-feedback.mjs) separates renderer feedback and pipeline reports. Feedback counts and state totals below cover three descents and three ascents per row. Gaps are the largest intervals between distinct feedback timestamps within a phase.

| Revision | Weather | Feedback events | Distinct times | Largest gap (ms) | Partial reports | Dropped reports |
|---|---|---:|---:|---:|---:|---:|
| `36154c2` | Clear | 17,980 | 16,449 | 17.718 | 6,040 | 21 |
| `61c2998` | Clear | 17,963 | 16,707 | 25.000 | 7,647 | 37 |
| `36154c2` | Storm | 17,395 | 16,935 | 16.667 | 14,898 | 603 |
| `61c2998` | Storm | 17,433 | 16,927 | 16.667 | 14,975 | 569 |

All feedback events had valid begin-frame IDs and matching pipeline reports. No repeated sequence IDs were found within a phase. Multiple sequences can share a timestamp and partial reports can accompany full ones. The trace cannot establish whether a complete, distinct canvas image reached the display for each update. **Displayed FPS remains unverified.**

The [walking check](../../tooling/ground-stream-soak.mjs) on `61c2998` made three moving terrain replacements in each weather at 4.7 m/s. All 3,377 measured render entries had 2 m clearance. The largest eye correction was under 0.001 mm. The Clear and Storm callback p50 / p95 / p99 intervals both measured 8.3 / 10.2 / 10.4 ms. Their maxima were 24.9 and 25.2 ms. No callback interval exceeded 33.3 ms. The longest swap through draw submission took 7.3 ms in Clear and 7.1 ms in Storm. Both walks stayed in focus. These single walks are separate from the twelve flights.

## First use

In visible Chrome 159 on Apple M5, Low 1920 × 1080 Clear, the first descent on `36154c2` had a 116.7 ms callback interval near 12.8 km and a 49.9 ms interval near 690 m. The revised first flight peaked at 18.1 ms. The next original run peaked at 16.8 ms. All three used fresh browser profiles without a warm-up and recorded zero background motion samples. These runs cannot separate driver caching from the change. The first run's 3,222 descent feedback sequences shared 3,048 distinct timestamps. A separate warmed run also included partial pipeline reports. Distinct displayed canvas frames remain unverified.

The [first-use diagnostic](../../tooling/first-use.mjs) used fresh shader variants in four alternating pairs on the same M5, in headless Chrome 159 at Low 1080p. It compared each first draw plus one-pixel readback with four repeats. Startup includes navigation, GPU preparation and first readback.

| Measurement in ms | `36154c2` | Prepared at startup |
|---|---:|---:|
| Startup median | 354.2 | 468.5 |
| First reflection at 12,999 m | 97.3–106.0 | 11.4–11.6 |
| First forest at 600 m | 37.2–37.5 | 6.5–7.3 |

With the normal shaders, all 14 fixed [comparison views](../../tooling/prop-batch-views.mjs) reproduced the original RGBA buffers exactly. One 57.42 s stability cycle restored the same settled resource counts and byte totals as the sixth extended run. All 11 framebuffer checks passed. Worker comparisons, terrain recovery, deliberate context loss, cloud shadows and delayed placement reversals passed separately.

## Background depth testing

Against `d2fe560` in headless Chrome 159 on Apple M5, [27 fixed 1080p comparisons](../../tooling/prop-batch-views.mjs) matched every RGBA byte. The 96 [ridge flight](../../tooling/ridge-motion.mjs) PNGs also matched exactly. The masks showed no through-holes. The table gives median milliseconds over twelve draws, each followed by a one-pixel readback after three warmups. The stability run shared the machine.

| Scene | Background first | Depth tested when opaque |
|---|---:|---:|
| High tropical forest, Clear | 15.65 | 12.05 |
| High tropical forest, Storm | 22.90 | 17.95 |
| Low tropical forest, Storm | 11.55 | 9.15 |
| High coast, Clear | 24.00 | 15.30 |
| High coast, Storm | 33.90 | 30.80 |
| High swell, Storm | 18.45 | 14.10 |
| High mountain, 4,200 m | 31.85 | 25.15 |
| High mountain, 4,201 m | 31.85 | 34.30 |
| High sky | 13.80 | 14.05 |

The blended view at 4,201 m still draws the complete background first. Sky-facing and orbital views have little or no covered area to reject. The Storm coast and mountain approach remain expensive. These timings do not establish presentation rate.

## Foliage overdraw

The [layer count](../../tooling/prop-overdraw-smoke.mjs) compares `e584b85` with `6bcf6f4` on Aster, Chrome 159, Apple M5, 1920 × 1080 at DPR 1 in Clear. Before depth testing, the table gives mean prop fragments per screen pixel at rasterization and after the shader discards holes and faded geometry. It includes bare pixels. The p95 and maximum columns use all incoming prop fragments on the newer build.

| View | Incoming before → after | Kept before → after | p95 | Maximum |
|---|---:|---:|---:|---:|
| High mixed stand | 5.23 → 5.62 | 4.46 → 3.82 | 19 | 98 |
| High forest edge | 4.56 → 4.92 | 3.86 → 3.32 | 18 | 55 |
| High tropical | 8.50 → 9.07 | 7.23 → 6.47 | 28 | 93 |
| High canopy at 100 m | 0.62 → 0.63 | 0.52 → 0.52 | 4 | 24 |
| Low mixed stand | 3.35 → 3.64 | 2.71 → 2.17 | 12 | 41 |

Anchoring the sprays increased triangle coverage. In the tropical view the tree foliage alone covered 7.25 layers on average, of which 4.79 survived the cutouts and fade. The mixed stand repeated exactly after Low on both builds. A trial moving the discards before lighting changed 22 channel values by one level across 13 full frames. In six alternating rounds of nine timed draws after two warmups, the largest median reduction was 0.4 ms in the mixed stand and the largest increase was 0.3 ms at the night forest edge. These include one-pixel readback. The trial was dropped.

## Visible instances

Against `7a84eb5`, Chrome 159 on Apple M5 returned identical RGBA bytes at all [13 fixed poses](../../tooling/prop-batch-views.mjs) and identical PNGs through the [96-frame forest walk](../../tooling/forest-smoke.mjs). Both runs used fixed 1920 × 1080. All four presets were sampled. Color submissions exclude the shadow passes.

| High view | Prop draws before → after | Triangles before → after | Upload bytes | Draw and readback ms before → after |
|---|---:|---:|---:|---:|
| Mixed forest | 349 → 14 | 1,626,979 → 502,428 | 66,052 | 17.0 → 16.1 |
| Tropical forest | 237 → 10 | 1,933,910 → 650,756 | 78,820 | 17.6 → 16.4 |
| Coast | 144 → 8 | 451,230 → 142,324 | 30,744 | 25.9 → 25.4 |
| Canopy | 282 → 9 | 1,223,885 → 224,641 | 26,012 | 15.8 → 14.4 |

These are upper medians of twelve headless redraws with a one-pixel readback. Timing varied under concurrent test load. The Low ridge and orbital controls each increased by 0.1 ms. The coastal view remained expensive after culling. Display performance needs a separate foreground run.
