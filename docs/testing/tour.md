# E1 · Console and cinematic tour

[Test method](index.md) · [Scorecard](../acceptance.md)

For small screens run `node tooling/compact-smoke.mjs` and `node tooling/console-smoke.mjs`. Compare the projected globe radius with the closest point on the console. Double-click the centre at startup, then check the marker, selection message, hidden HUD and focus restoration. Expand the console, resize with focus on the tour button, weather selector and seed field in turn, then Tab through the controls with Environment open. Each focused control must receive a hit at its centre. Collapse again and start a flight. Use `PLANET_BASELINE=1` on the first script to record startup overlap on an older build.

Run `node tooling/environment-smoke.mjs` for isolated changes to the environment controls. Hold the clock at 35 s and the drawing buffer at 1920 × 1080. Read RGB immediately after each control event. Require a difference of at least four levels in a channel on more than 100 pixels. Restore the setting, then require the original view, light and image exactly. Use orbit for graphics, weather, sun, exposure and field of view, the sea for waves, the forest for materials and objects, and both forest and the cloud layer for wind.

For the sea-to-sunset approach use `PLANET_BEACH=1 PLANET_QUALITY=high node tooling/tour-smoke.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. From 94 to 101 s sample the rendered camera and waterline at 24 Hz, including both endpoints. Check a single wet-to-dry transition and peak eye speed below 42 m/s for these seeds. Record the uncut Aster tour separately with `PLANET_CLIPS=1 PLANET_EXPECT_STAGED=1 node tooling/tour-stream.mjs`.

Run `node tooling/momentum-smoke.mjs` to interrupt the tour at 18 times. Estimate each world-space velocity from the preceding 1 ms. Compare with the first 16 ms of manual travel using a virtual clock. Multiply incoming velocity by `(1 − exp(−12 dt)) / (12 dt)` for the expected mean after intentional braking over `dt` seconds. The diagnostic flags a velocity error over 3% of incoming speed or an axis-rate error over 0.003 per second plus 3% of the incoming rate. These thresholds apply to this diagnostic. The same-time pose limits still apply independently.

For the [tour check](../../tooling/tour-smoke.mjs) use a new `PLANET_EVIDENCE` directory per run. Capture the six-seed shots separately from the real-time tour. With multiple seeds the interruption and optional live checks use the last one. Check the biome at 72 s, the sea at 94 s and the ground at 101 s. The 45 s eye should be within 2.5–5.3 km of mean radius. Inspect entry and exit separately. The live timeline records changes of the displayed shot title. The optional recording captures only the canvas.

```sh
PLANET_EVIDENCE=evidence/shots PLANET_QUALITY=high node tooling/tour-smoke.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c
PLANET_EVIDENCE=evidence/director PLANET_QUALITY=high PLANET_REAL_TOUR=1 PLANET_CLIPS=1 node tooling/tour-smoke.mjs
```

For the [live transfer check](../../tooling/tour-stream.mjs) run `PLANET_EXPECT_STAGED=1 PLANET_CLIPS=1 node tooling/tour-stream.mjs` with a fresh `PLANET_EVIDENCE` directory. To compare a synchronous build omit `PLANET_EXPECT_STAGED` and set `PLANET_PORT` to its server port. This starts the tour with **C** from a cold Aster tab, records callback intervals over 50 ms, counts completed site builds and checks for missing local terrain. Inspect the video timestamps separately. Run `node tooling/tour-cancel-smoke.mjs` to withhold worker responses, interrupt both transfers and reset during preparation. This fault check uses a virtual clock.

With `PLANET_IDLE=1`, time each idle callback and record which placement anchors it changed. Match work to gaps by comparing the start and duration of the callback with each interval ending at `ms`. Use a separate run without recording to limit encoder interference. While the surface is visible, estimate the horizontal draw radius for each band as `sqrt(range² − altitude²)` over flat ground. Subtract this and the horizontal camera offset from the placement radius. A negative margin indicates potential missing coverage. Add `PLANET_EXPECT_COVERAGE=1` to require zero negative margins in all four bands. Slopes, occlusion, tree height and distance fades still require visual inspection.
