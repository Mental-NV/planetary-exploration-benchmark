# Near-water ripples across terrain-frame changes

The local water shader used the active terrain frame's east/north metres
as wave coordinates. Rebuilding that frame changed the phase and direction
of the normal ripples even at the same world camera and time. The local
shader now evaluates waves in planet-fixed Cartesian metres. It combines
camera-relative coordinates in the shader with a double-precision,
modulo-reduced camera phase from the CPU. The mesh, water height, orbital
water model and shoreline geometry are unchanged.

With the local server running and browser-test dependencies installed, run
`node tooling/water-rebase.mjs`. It freezes the Aster view at 7 m, fixes time
and lighting, and changes the terrain anchor without moving the world camera.
It compares the per-pixel **difference between wave intensity 3 and 0**
across the two frames. The test uses the lower center of the canvas; it does
not score the whole scene, foam boundaries or shoreline placement.

| Light | Terrain anchor delta (east, north) | Fixed-view wave difference, old (RMS) | Fixed-view wave difference, new (RMS) |
|---|---:|---:|---:|
| Noon | 120 m, 180 m | 41.08 | 0.39 |
| Noon | 3,100 m, −900 m | 43.27 | 0.45 |
| Morning | 120 m, 180 m | 28.37 | 0.30 |
| Morning | 3,100 m, −900 m | 29.77 | 0.42 |

At 307 × 192 WebGL pixels in Chromium/SwiftShader, the old mismatch was
124–160% of its own wave signal and the new mismatch was 3.2–4.9% of its
own. The new wave signal was visible in all sea views, but weaker in these
fixed tests, so the raw RMS decrease is not by itself a fair comparison.
The dry-land screenshot was byte-identical between builds. The same test
on unmodified M49 can be recorded with `PLANET_ALLOW_UNSTABLE_WAVES=1`
after copying only the fixture.

This is a controlled phase-continuity check, not native performance,
general shoreline continuity, or live ocean realism. Fine ripples are
still shading rather than geometric displacement. Shore foam noise still
uses the local grid.
