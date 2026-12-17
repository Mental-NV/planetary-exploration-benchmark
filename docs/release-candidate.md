# Aster cloud-verified demo candidate

The demo is a local WebGL 2 application. Clone this repository, run `npm start`, and open <http://127.0.0.1:4173/>. No application dependencies, build, account, or internet connection are required after checkout. Start with **Clear** and **Low** if your browser uses software rendering.

## Quick review

1. Click **Descend** from the default Aster orbit. At 2 m, hold **W** to walk and drag to look. **Space** lifts off, **Ctrl** lowers, and **Return to orbit** takes you back to 50,000 km.
2. In orbit, select **Mountain range**, **River valley**, or **Lake shore** under **Environment → Destination** to try another route on the same planet.
3. Choose **Cinematic tour** for an approximately 116-second flythrough. Press **Esc** to take over without resetting the camera. The [viewpoint gallery](viewpoint-review.md) is a still-image preview, not a recording of this route.

## Fresh cloud checks

The [pinned source](https://github.com/Mental-NV/planetary-exploration-benchmark/tree/15546cb69a3dc1690e47263f2a3fbc9e7dab5a6a) was extracted to a clean directory and started with no application install. Linux Chromium used ANGLE/SwiftShader; the two documents in this candidate commit do not change app code.

| Check | Result |
|---|---|
| Logic and shader boot | All 61 Node tests passed; the Mesa GLES smoke compiled, linked and drew the orbit shader. |
| Offline startup and controls | A fresh browser blocked all non-local requests. Regenerate, zoom, drag, reset, and double-click landing selection worked, with zero non-local, failed, or HTTP-error requests. |
| Two landings and returns, no reset | Clear/Low, 268 × 172 actual buffer. Normal controls landed at 2 m, walked across three terrain boundaries at a sampled median 4.7 m/s, and returned to 50,000 km. A second landing and return passed in the same tab. Maximum eye adjustment across a swap was 4.48 cm. Both settled orbital states matched the initial tracked WebGL allocations; no browser errors. |
| Cinematic and interruption | A real-time tour returned to 50,000 km with no browser errors. All twelve fixed compositions rendered and nine sampled Esc interruptions preserved the camera. |

## What this candidate does not certify

- A flight reaching its endpoints is not proof of smooth presentation. Software Chromium still showed long callback gaps in the 4.2–16 km blend, including at a true 1920 × 1080 drawing buffer. A separate [MacBook Pro M5 run](m5-flight-benchmark.md) completed the same flight at a true 1920 × 1080 in Low/Clear. Its callback and compositor feedback measurements do not establish locked 60 displayed frames per second.
- Terrain forms are stitched and stream across tested local routes. The renderer does not implement a global adaptive quadtree, and unlimited surface coverage and moving seam quality are not signed off.
- Water, atmosphere, clouds, and shadowing are approximations; one seeded lake and tributary do not constitute a drainage network. The six-cycle stability run measured tracked WebGL allocations, not browser/driver memory or an extended soak.

See [the acceptance tracker](acceptance.md) for all limitations and [release verification](release-verification.md) for the earlier renderer and diagnostic evidence.
