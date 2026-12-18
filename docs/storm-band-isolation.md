# Storm cloud banding: matched-pose isolation

The [clocked handoff review](test-method.md#offline-terrain-transition-sequence) showed repeated horizontal layering near the Storm cloud deck. This check separates sampling along each ray from the reduced resolution of the cloud buffer without changing the shipped renderer.

At the [fixed-step revision `e242bcb`](https://github.com/Mental-NV/planetary-exploration-benchmark/tree/e242bcb791b8974d2a701bc122953f463469469a), run `node tooling/storm-band-isolation.mjs` with the app running locally and the browser-test dependencies installed. The fixture sets High/Storm, wind to zero, and captures five identical cameras for each configuration at 440 × 280 output pixels in Chromium/SwiftShader. It changes only the High cloud march step count (12, 16 or 20) or cloud-buffer scale (0.66 or 1.0) through browser-local QA overrides. The harness asserts identical camera/mesh metadata and no WebGL or browser errors.

The [comparison](preview-storm-band-isolation.jpg) shows that 20 steps soften several broad bands compared with 12; 16 gives mixed results. Raising only buffer scale leaves the main bands visible. Some fine layering remains at 20 steps. This implicates the distance between ray samples as a contributor on these views, not the cloud buffer alone. Results are fixed snapshots from one seed and route, not a motion review or a hardware timing measurement. No runtime setting changed in that isolation run.

## Adaptive sampling

At High, heavy weather starts with 12 samples and increases toward 20 as the occupied ray length grows from approximately 19 to 89 km. The last bin is clipped to the interval; the transparent shell gap still does not contribute to extinction. The cloud buffer and other presets are unchanged. This raises work on some Storm rays compared with the old High preset; avoiding extra samples on short rays is not a measured frame-rate gain.

The [matched comparison](preview-storm-adaptive.jpg) covers two descent poses and one ascent pose. The adaptive version softens several bands without the screen-space grain seen in the fixed-phase trial. Some bands remain. A pinned Clear control produced byte-identical PNG files with 12 fixed, adaptive and 20 fixed cloud samples. The two 12-step front-loaded trials did not consistently improve the same poses and were not adopted.

The clocked High/Storm flight captured 37 distinct descent and 34 distinct ascent frames at 320 × 210, landed at 2 m, and returned to 50,000 km. Adjacent samples around 7 km and around the largest in-band image residuals showed no obvious discontinuity in the inspected triplets. The 80 ms spacing is simulated; this does not establish normal playback smoothness.

A separate real-time High/Storm run (350 × 230 actual, SwiftShader) reached both endpoints, checked 25 pixels per waypoint, and had no browser errors. With 233 ms and 167 ms largest blend callback gaps, respectively, it is a functional check, not smoothness evidence. All 61 Node tests passed. The [pinned M5 High/Storm comparison](m5-storm-benchmark.md) separately verifies 1080p callback cadence and endpoints. On current main, an override reporting 12 does not disable adaptive sampling; do not label a rerun of the historical fixture on that revision as fixed 12.
