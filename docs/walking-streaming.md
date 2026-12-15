# Walking terrain streaming

When walking reaches a new terrain region, a Web Worker builds the deterministic ring geometry and transfers its buffers. The main thread keeps the current collision mesh, uploads the new rings in idle slices, and switches only when the new floor is safe at the current eye pose. If the worker is unavailable, fails, or times out, the same generator runs in the original idle slices. Airborne streaming is unchanged.

In four software Chromium trials at the same mountain route (six swaps per trial, Low/Clear, 420 × 270 CSS viewport), the median sum of main-thread staging time per swap fell from 234–248 ms to 1.5–2.4 ms. Median elapsed time from request to staging ready fell from 1.33 s to 1.11–1.19 s. The main-thread measure covers ring generation and buffer submission, not the worker CPU time, first draw, or GPU completion. The largest render-callback gaps still varied across runs; this comparison does not establish smoothness or native FPS.

Separate tests compared all 288,072 bytes of vertices and indices for each of two seeds, crossed 12 boundaries on both mountain and ordinary routes, and verified reset during pending work, exact 2 m clearance, resource counts, and the fallback.

## Flora during walking handoffs

The worker sends the ground mesh immediately and prepares flora independently. At the handoff, the renderer uses the prebuilt instance buffers if they arrived and the camera is still within 28 m of the prepared origin. Otherwise it places flora synchronously at the current camera position. It never waits for flora before a safe mesh commit. Visuals and retirement of old buffers stay atomic.

In one eight-swap matched pair per route (software Chromium, Low/Clear, 520 × 340 CSS), the median time to commit the new mesh and install props fell from 119 to 4.8 ms on the ordinary route and 135 to 4.4 ms on the mountain route. The early buffers were usable in 6/8 and 7/8 candidate swaps, respectively; other swaps used the original synchronous path. The longest swap-overlapping render callback gap grew from 204 to 270 ms on the ordinary route and fell from 771 to 425 ms in the mountains. The sample is too small and the renderer too different from native hardware to call this a frame pacing improvement.

Six paused, paired Chromium frame readbacks (ordinary and mountain terrain, different camera offsets and sun positions) were pixel-identical with and without the prebuilt buffers. The geometry test compares visible and shadow-casting instance transforms out to the conservative clipping margins at four seeded sites, including a site near the antimeridian.
