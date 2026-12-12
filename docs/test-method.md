# Verification method

Keep three gates independent:

1. **Functional:** The real orbit-to-surface-to-orbit buttons reach their endpoints and the ground controls respond. The numbered stills are separately sampled multiscale diagnostics, not frames taken from that flight.
2. **Continuous visual evidence:** Record an uncut fixed-seed round trip. Inspect it at ordinary speed and review the 16 km to 4.2 km terrain blend, in both directions. Check for horizon jumps, color shifts, cloud or terrain occlusion errors, cracks, and motion stutter. A low-resolution acceptance aid is not a polished video or a performance result.
3. **Performance:** Run separately with recording disabled. Document commit, seed, weather, renderer, browser, preset, viewport, DPR, actual WebGL buffer, and sample duration. Measure frame presentation and dropped frames in a foreground browser trace; report p50, p95 and tail counts. The optional rAF cadence sampler is a development check, not presented FPS or GPU time. A GPU timer query, when available, should be reported separately. Apple Silicon remains unverified until there is a measured on-device run.

`tooling/continuous-flight.mjs` uses headless Chromium and the real flight buttons. It saves the canvas recording via MediaRecorder and a phase/altitude-tagged callback log. Set `PLANET_STATS_ONLY=1` to skip recording and collect callback cadence only. The sample defaults to an 800 × 500 CSS viewport and Low; `PLANET_VIEWPORT_WIDTH`, `PLANET_VIEWPORT_HEIGHT`, and `PLANET_QUALITY` let you select other configurations. Neither mode certifies hardware performance unless independently validated on the target hardware.

## Atmosphere revision check

One full descent and ascent was recorded in Linux headless Chromium using ANGLE SwiftShader, the Aster seed, partly cloudy weather, Low, DPR 1 and an 800 × 500 CSS viewport (512 × 320 WebGL buffer). The full software run completed without browser errors. In the [review contact sheet](preview-flight-review.jpg), the blue sky fades in and out across the approach instead of switching with the local terrain. The cloud/terrain layering regressions pass at four altitudes. The cloud texture still shows ray-step artifacts, and the software recording sampled only five descent and three ascent callbacks through the terrain blend. This is not a smoothness sign-off or a hardware performance result.

## Regeneration resource regression

The WebGL test harness counts live objects by wrapping resource creation and deletion. Across six regenerations plus a ground render each, the settled counts were 50 buffers, 25 vertex arrays, and 3 programs, with no pending shader objects or WebGL exceptions. Total created buffers exceeded the live count because old terrain rings were deleted on regeneration. This check covers API object lifetime, not driver memory, garbage collection, or long-run GPU resource behavior.
