# Unbroken orbit-to-ground exploration check

This route enters through the normal Descend button, lands at 2 m, holds the default strafe key across three accepted terrain boundaries, and returns to 50,000 km through the normal Return to orbit button. There is no preset pose, freeze, reset, seed change, speed boost, or reload. QA observes position, drawing buffer pixels and tracked WebGL allocations without steering the camera.

With the test browser dependencies installed (see [test method](test-method.md)), start the application with `npm start`, then run:

```sh
PLANET_FLIGHT_WALK=1 PLANET_WEATHER=0 PLANET_VIEWPORT_WIDTH=420 \
  PLANET_VIEWPORT_HEIGHT=270 PLANET_EVIDENCE=/tmp/aster-unbroken \
  PLANET_REVISION=$(git rev-parse HEAD) node tooling/continuous-flight.mjs
```

Add `PLANET_VERIFY_REENTRY=1` to repeat the descent and return on the same page after recording. The point is to check that the released terrain can be rebuilt and that resource counts settle again. Keep this test separate from native performance traces: readbacks, recording and WebGL allocation tracking can affect pacing.

## Verified route

- Seed Aster, Clear/Low, Chromium with SwiftShader, 420 × 270 CSS / 268 × 172 drawing buffer. Actual landing clearance was 2 m and return altitude 50,000 km. Twenty-five sampled pixels verified rendered output at each endpoint; zero browser or context errors.
- Three walking transitions at normal 4.70 m/s median; eye offsets at the swaps were 5.52 cm, 3.81 cm and less than 0.01 cm. Orientation stayed constant at each swap and eye clearance stayed at 2 m. Foliage was staged for two of three swaps; no dropped walking samples or rejected transitions on this route.
- Both directions sampled the daylight and terrain transition bands. The longest callback gap across the terrain blend was 333 ms down and 67 ms up. This does not establish smooth visual motion, a hardware frame rate, or the absence of a scene cut between sampled frames.

A separate repeat added a second complete descent and return in the same tab, with the same allocation baseline after both ascents.

## Orbit resource cleanup

The parent build retained one local set after returning to orbit: 50 live buffers and 25 VAOs versus 8 and 4 at initial orbit on this route. This is retained geometry, not evidence of an accumulating leak. Completed automated ascent now discards the local terrain rings and their CPU-side data, and clears site-specific foliage instance storage while keeping reusable render objects. The same route settled back to **8 buffers, 4 VAOs, 47,952 buffer bytes and 1,147,972 texture bytes**, identical to initial orbit. This is instrumentation of allocations issued through WebGL calls, not the browser process or driver memory.
