# Six-cycle software stability check

Revision: [2a249017 (M29)](https://github.com/Mental-NV/planetary-exploration-benchmark/commit/2a2490176c5fc50b5526c379ea30a3a2e83cfe71). One tab in Chromium 158, ANGLE Vulkan SwiftShader on Linux. Six cycles completed in **391.34 seconds**, with zero reported browser errors or WebGL context losses.

Each cycle used the on-screen flight controls and validated 2 m touchdown, a moving low-flight terrain swap, resized High/Storm rendering, and return to 50,000 km. It then changed the seed and restored the same canonical Aster orbit. The first and all six settled snapshots matched: 50 buffers (556,776 bytes), 25 vertex arrays, four textures (1,607,344 bytes), three framebuffers, and six programs. Observed peak tracked buffer and texture allocations were 844,752 and 3,618,732 bytes respectively; the final check count was 37 with no incomplete framebuffer. This measures app-issued WebGL allocations over this bounded run. It does not measure total browser or GPU driver memory, hardware pace, or unlimited runtime.

With the server running at the pinned revision, reproduce using `PLANET_SOAK_CYCLES=6 node tooling/stability-soak.mjs`.
