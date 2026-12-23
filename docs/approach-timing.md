# Forest and surf timing

The [native flight check](testing/performance.md#performance-and-endurance) compares `6444cc2` and `eda1f94` before and after the [coastal bed calculation](results/W1-terrain.md#bed-evaluation). [Return to the scorecard](acceptance.md#v2-scorecard).

## Checkpoint · 23 December 2026

Completed 60 of 96 planned passes. Low and Medium include both weather settings. High includes Clear only. The comparison server was stopped at this checkpoint, so the first High Storm navigation was refused before any measurement. High Storm and both Ultra series remain open. The [checkpoint procedure](testing/performance.md#resuming-forest-and-surf-trials) reproduces the tables and lists missing trials.

The largest change in surf callback p95 was on Medium in Storm, from 24.7 to 17.4 ms. Dropped pipeline reports in that series rose from 557 to 601. The two signals measure different parts of the rendering pipeline.

## Test conditions

- Chrome 159.0.8154.113 with ANGLE Metal on Apple M5, macOS 27.0.1 arm64, Low Power Mode off. Physical refresh was unavailable. All measured presets used a fixed 1920 × 1080 drawing buffer at DPR 1 in a visible window. The M5 measurements cover this device only.
- Each [run](../tooling/landscape-cadence.mjs) started with the same `aster-3.13` pose and environment as its paired run. The two sites were the Night canopy and the Voyager river mouth on the [tropical and cold routes](testing/landscape.md#landscape-routes). Both used local noon, exposure 1, maximum waves and a running simulation starting at 35 s. The first 100 stationary callbacks warmed the scene. The clock kept advancing, so wind and waves could have slightly different phases at the first movement.
- Hold W at 100 m clearance until the first sample at least 112 m from the start. Across 60 completed passes the endpoints were 112.00–112.57 m. Each pair ran three times per weather and preset, with the baseline first, then second, then first. All 22,550 motion samples had focus. No capture, readback, GL allocation tracking, adaptive resolution or GPU timer queries ran during movement.
- These short approaches stay inside the terrain window. See the [longer crossings](results/V3-landscape.md#long-forest-approaches) for terrain replacements and the [separate instrumented replays](results/P1-performance.md#upload-costs) for CPU upload costs.

## Animation callbacks

Each cell gives the worst p50 / p95 / p99 / maximum interval in milliseconds across the three trials on that build. The worst values can come from different trials. No callback interval exceeded 33.3, 50 or 100 ms.

| Preset | Site | Weather | Before (ms) | After (ms) |
|---|---|---|---|---|
| Low | Forest | Clear | 8.3 / 9.3 / 9.4 / 9.4 | 8.3 / 9.0 / 9.3 / 9.4 |
| Low | Forest | Storm | 8.3 / 16.6 / 16.8 / 17.4 | 8.3 / 16.5 / 16.8 / 17.6 |
| Low | Surf | Clear | 9.1 / 17.3 / 17.5 / 17.6 | 8.4 / 16.8 / 17.3 / 17.7 |
| Low | Surf | Storm | 16.6 / 17.3 / 17.5 / 17.6 | 8.4 / 17.2 / 17.5 / 17.7 |
| Medium | Forest | Clear | 8.3 / 16.7 / 17.2 / 17.6 | 8.3 / 16.7 / 17.4 / 17.9 |
| Medium | Forest | Storm | 8.4 / 16.8 / 17.5 / 17.6 | 8.4 / 16.9 / 17.9 / 18.5 |
| Medium | Surf | Clear | 16.6 / 20.7 / 25.0 / 25.3 | 9.2 / 17.2 / 17.5 / 17.6 |
| Medium | Surf | Storm | 16.7 / 24.7 / 25.4 / 25.7 | 16.6 / 17.4 / 18.1 / 25.5 |
| High | Forest | Clear | 8.4 / 17.1 / 17.4 / 17.6 | 8.4 / 16.8 / 17.4 / 17.5 |
| High | Surf | Clear | 16.6 / 24.3 / 25.7 / 26.0 | 15.9 / 17.4 / 17.6 / 17.6 |

## Compositor feedback

Gaps show the worst interval between distinct feedback timestamps in a single pass, in milliseconds. Each count pair totals dropped / partial pipeline reports over the three passes per build, grouped by the report start time. A report can lack feedback and one sequence can have several reports. All passes returned feedback. No feedback identifiers were invalid or duplicated within a pass.

| Preset | Site | Weather | Gap before | Gap after | Reports before | Reports after |
|---|---|---|---:|---:|---:|---:|
| Low | Forest | Clear | 16.67 | 16.67 | 0 / 0 | 0 / 0 |
| Low | Forest | Storm | 16.67 | 16.67 | 79 / 1209 | 86 / 1237 |
| Low | Surf | Clear | 17.46 | 16.67 | 436 / 896 | 267 / 1133 |
| Low | Surf | Storm | 17.18 | 16.67 | 541 / 822 | 386 / 959 |
| Medium | Forest | Clear | 16.67 | 16.68 | 161 / 1226 | 166 / 1218 |
| Medium | Forest | Storm | 16.67 | 16.67 | 288 / 1120 | 292 / 1125 |
| Medium | Surf | Clear | 23.28 | 17.27 | 569 / 769 | 427 / 870 |
| Medium | Surf | Storm | 25.58 | 24.99 | 557 / 644 | 601 / 813 |
| High | Forest | Clear | 16.67 | 16.67 | 302 / 1101 | 270 / 1132 |
| High | Surf | Clear | 23.49 | 17.06 | 533 / 731 | 434 / 817 |

**Displayed FPS remains unverified on every preset.** These traces do not uniquely identify which complete canvas image reached the display for each update. The Medium and High runs do not cover the separate target GPUs.

## Checkpoint verification

At `7d489a9`, the [runner](../tooling/landscape-cadence.mjs) revalidated all 60 trial records against their compressed traces and reproduced both tables. On a separate copy of the Low series, it rebuilt a 20-entry index from all 24 completed trials without launching Chrome.

At `3821978`, headless Chrome 159 on the M5 matched the `27eb2be` control at all 12 landscape pose and weather combinations. The [inlet check](../tooling/inlet-smoke.mjs) also matched 11 color buffers and 11 wet/dry masks. These were fixed 1920 × 1080 rendering checks. The foreground trial count stayed at 60.
