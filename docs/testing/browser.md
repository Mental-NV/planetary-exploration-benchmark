# Browser setup and regression checks

[Test method](index.md) · [Scorecard](../acceptance.md)

## Browser checks

Run `npm test` for logic tests. For browser QA, start the app with `npm start` and run the following from the same checkout in another terminal. The optional packages are used by the test scripts only.

```sh
npm install --no-save --package-lock=false @sparticuz/chromium playwright-core
```

The following scripts use bundled software Chromium on Linux. The gallery uses a 960 × 600 viewport and provides reference poses. Capture the scored views separately at 1920 × 1080.

```sh
node tooling/browser-smoke.mjs
PLANET_REAL_FLIGHT=1 node tooling/flight-smoke.mjs
PLANET_REAL_TOUR=1 node tooling/tour-smoke.mjs
node tooling/scenic-gallery.mjs
```

Use [continuous flight](../../tooling/continuous-flight.mjs) with `PLANET_FLIGHT_WALK=1 PLANET_VERIFY_REENTRY=1` for two trips in one tab. Keep tracing and warm-up off for this check. Use [stability soak](../../tooling/stability-soak.mjs) and [context loss](../../tooling/context-loss-smoke.mjs) separately for resource checks and recovery.

## Desktop regression checks for aster-3

With `npm start` running, these scripts can use an installed Chrome and just the optional `playwright-core` dependency. Use a fresh evidence folder for each run. The example uses macOS.

```sh
npm install --no-save --package-lock=false playwright-core
export PLANET_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export PLANET_REVISION="$(git rev-parse HEAD)" PLANET_HEADLESS=1
run="$(mktemp -d)"
PLANET_EVIDENCE="$run/journey" node tooling/journey-smoke.mjs
PLANET_EVIDENCE="$run/target" node tooling/target-smoke.mjs
PLANET_EVIDENCE="$run/controls" node tooling/environment-smoke.mjs
PLANET_EVIDENCE="$run/compact" node tooling/compact-smoke.mjs
node tooling/global-flight-smoke.mjs
node tooling/flight-input-smoke.mjs
PLANET_EVIDENCE="$run/console" node tooling/console-smoke.mjs
PLANET_EVIDENCE="$run/tour" PLANET_REAL_TOUR=1 node tooling/tour-smoke.mjs
PLANET_EVIDENCE="$run/ripples" node tooling/water-rebase.mjs
export PLANET_QUALITY=high PLANET_FIXED_1080=1
PLANET_EVIDENCE="$run/clear" PLANET_WEATHER=0 PLANET_FLIGHT_WALK=1 node tooling/continuous-flight.mjs
PLANET_EVIDENCE="$run/storm" PLANET_WEATHER=1 node tooling/continuous-flight.mjs
```

The [target check](../../tooling/target-smoke.mjs) flies to the Reed river mouth bank in real time, returns to orbit and verifies the marker, coordinates, confirmation and flight button. It regenerates Night and then Aster, submits the saved coordinates and measures both arrivals against the original target.

The [manual flight check](../../tooling/global-flight-smoke.mjs) presses **Esc** during a climb and drag, then repeats **Space** while the console has focus. Altitude and heading must stay fixed as the clock advances. It starts another climb and checks that **Tab** into the seed field ends it.

The same check holds **W**, pauses with **P** and drags the view while walking, flying locally and flying globally. It compares the camera, navigation state and environment across the pause, then checks that motion and the accelerated clock resume.

After reentering local flight, the check climbs back into global flight, switches to orbit with **O** and selects the Reed river mouth. It compares the eye, basis and lens immediately before and after starting descent in the same browser callback. On the first sample below 16 km it measures the distance between the direction under the eye and the selected point.

The [local flight check](../../tooling/flight-input-smoke.mjs) enters and leaves fullscreen with **F**. At 100 m over the sea it applies a wheel input, then advances the browser clock in fixed steps. Compare **WASD** and the corresponding arrow keys over 320 ms from rest, then compare forward travel with the wheel setting and with **Shift**. Measure **Q** and **E** roll from the drawn camera basis and check that auto-level restores the horizon.

The journey script saves the actual startup view and fixed-clock samples, verifies the first manual pose and environment in the Escape handler, checks a resized pick and records a Low worker swap. It then reloads with `?qa&ldr` to exercise 8-bit composition. The continuous runs record the canvas. Use the separate native protocol for timing.

For a deterministic long route without Chrome, run `PLANET_QUALITY=high node tooling/route-distance.mjs`. The default seed is Aster and the destination is Temperate forest. Override with `PLANET_SEED` and `PLANET_SITE`. The controller fixture advances in 50 ms steps and drains idle work between steps. It asserts walking and airborne clearance, position continuity and progress through terrain replacements. It cannot measure visible motion or worker backlog.
