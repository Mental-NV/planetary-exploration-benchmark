# Walking terrain streaming

When walking reaches a new terrain region, a Web Worker builds the deterministic ring geometry and transfers its buffers. The main thread keeps the current collision mesh, uploads the new rings in idle slices, and switches only when the new floor is safe at the current eye pose. If the worker is unavailable, fails, or times out, the same generator runs in the original idle slices. Airborne streaming is unchanged.

In four software Chromium trials at the same mountain route (six swaps per trial, Low/Clear, 420 × 270 CSS viewport), the median sum of main-thread staging time per swap fell from 234–248 ms to 1.5–2.4 ms. Median elapsed time from request to staging ready fell from 1.33 s to 1.11–1.19 s. The main-thread measure covers ring generation and buffer submission, not the worker CPU time, first draw, or GPU completion. The largest render-callback gaps still varied across runs; this comparison does not establish smoothness or native FPS.

Separate tests compared all 288,072 bytes of vertices and indices for each of two seeds, crossed 12 boundaries on both mountain and ordinary routes, and verified reset during pending work, exact 2 m clearance, resource counts, and the fallback.
