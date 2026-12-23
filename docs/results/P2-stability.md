# P2 · Reliability and reproducibility

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#p2--reliability-and-reproducibility) · [Method](../testing/stability.md) · [Architecture](../architecture/index.md)

## Findings and next checks

Eleven [extended soaks](#extended-soak) completed. The latest run and separate [recovery checks](#recovery-checks) cover the updated ridges, placement scheduling and outlets. The [horizon](W1-terrain.md#open-ocean-horizon) and [endpoint timing](C1-control.md#endpoint-draws) changes came later.

## Verification runs

The 19 December development runs used an Apple M5 Mac on Darwin 27 arm64 with Node 26.14.0 and headless Chrome 159.0.8154.108 through ANGLE Metal. The final logic suite passed 85 tests. Implementation and verification took about 25 minutes of elapsed development time. Raw captures and logs stay in the ignored `evidence/` directory. The starting and latest views are in `baseline/` and `journey-final/` within that directory. This was a developer self-review. The runs used the four published seeds or Aster alone, without blind seeds or an independent reviewer.

- **Camera and picking.** The [journey smoke test](../../tooling/journey-smoke.mjs) checked Escape at 44, 61.99, 62.01, 72, 84.49, 84.51, 94 and 101 seconds. The largest same-event eye difference was below 0.00001 m and all three axis differences were below 0.00001°. Clock, light, weather and exposure matched. A preliminary probe sampled after Playwright returned from Escape. Coasting could already have advanced the next frame. The final probe observes the key event synchronously. It also checked the marker within one CSS pixel on a viewport of 853 × 491 pixels.
- **Streaming.** [High controller run](../../tooling/route-distance.mjs), Aster temperate forest, 50 ms steps, boosted motion and speed scale 6. A 1,001.30 m walk crossed 30 terrain replacements with a maximum eye correction below 0.000002 m. Two approximately 50 km flight legs crossed 11 replacements and returned within 4.36 m of the flight start. The fixture runs the actual terrain builder with no-op GL and synchronous idle work. In two Low Chrome walking samples the worker and staging took 367.5 and 382.3 ms to readiness, including 0.9 and 0.8 ms of main-thread upload work. Two samples cannot establish a latency distribution.
- **Water.** The [drainage tests](../../test/inland-water.test.js) check 100 m main-channel steps and 50 m tributary steps on Reed and Vale. High triangles built in reverse ring order reproduced Aster lake, junction, fork and lower channel heights to within 5 cm from two frames. The [ripple check](../../tooling/water-rebase.mjs) measured a maximum RMS difference below 3.6% of the wave signal on Low with two reframings per light and zero signal on dry land.
- **Visuals.** Matched High views at 1920 × 1080, DPR 1, include startup, ridge, forest, sea, cloud and terrain blend. The startup globe shows more distinct cloud masses after orbital filtering. Ocean reflections break up some straight bands. The ridge was hazy in both captures. A nearby trunk blocks the center of the forest view. Cloud and blend comparisons were inconclusive. The new Reed network, confluence and bank are separate world captures. An early candidate placed Reed in polar night on Aster, prompting a light term in outlet ranking. A forced 8-bit fallback also rendered a Low ocean view.
- **Tour and UI.** The [tour check](../../tooling/tour-smoke.mjs) sampled 12 shots and nine interruptions and ran the full 116-second tour on Low at 640 × 400 CSS pixels. The [console check](../../tooling/console-smoke.mjs) passed at 960 × 650, 375 × 667, 320 × 400 and 667 × 320.

## Extended soak

The eighth through eleventh runs each completed **32 cycles** in Chrome 159 on Apple M5 via ANGLE Metal. All used the same route. Other tests shared the device. Low gained finer distant terrain on the ninth run and more detailed inland terrain on the tenth. On the eleventh we set the minimum cycle count to three. The 30-minute minimum kept the run going past the ten cycles required by the [procedure](../testing/index.md#v2-evaluation).

| Revision | Elapsed (s) | Peak terrain (bytes) | Peak GL buffers (bytes) | Peak sampled JS heap (bytes) | Framebuffer checks |
|---|---:|---:|---:|---:|---:|
| `651d35a` | 1,836.43 | 288,072 | 1,698,676 | 40,335,136 | 137 |
| `82e9a99` | 1,837.60 | 1,200,952 | 3,426,644 | 45,177,128 | 135 |
| `08da061` | 1,837.78 | 2,016,672 | 4,911,624 | 45,245,317 | 145 |
| `c7ab5cc` | 1,838.37 | 2,016,608 | 4,911,532 | 42,169,478 | 137 |

All 128 settled orbits returned to 30 buffers, 14 vertex arrays, six textures, five framebuffers, seven programs and no other tracked handles. Buffer storage returned to 852,444 bytes and texture storage to 6,455,904 bytes from a peak of 9,820,792. At most one replacement was staged and one worker active. Both counts and terrain bytes returned to zero at orbit. All framebuffer checks succeeded with no unexpected errors. JS sampling excludes workers and the GL counts exclude driver storage.

On the tenth run every walk exceeded 33 m. Live counts peaked at 114 buffers and 56 vertex arrays. The final sampled JS heap was 18,261,018 bytes, below the largest settled sample of 27,057,900 bytes.

On the eleventh run walks ranged from 33.16 to 33.67 m. Live counts again peaked at 114 buffers and 56 vertex arrays. The final sampled JS heap was 21,860,882 bytes and the largest settled sample was 23,461,474 bytes.

The seventh run, on `34bc614`, covered the prewarmed pipelines and revised shadow maps in Chrome 159 on Apple M5 via ANGLE Metal. It completed **32 cycles in 1,836.42 seconds**. Each cycle restored 30 buffers, 14 vertex arrays, six textures, five framebuffers, seven programs and zero other tracked handles. Peak counts were 114 buffers and 56 vertex arrays. Tracked buffers returned from 1,698,676 to 852,444 bytes and textures from 9,820,792 to 6,455,904 bytes. All 135 framebuffer checks succeeded with no unexpected errors.

Terrain peaked at 288,072 bytes with one staged replacement and one active worker. All three returned to zero at each settled orbit. The sampled JS heap peaked at 42,611,075 bytes. Settled readings ranged from 4,938,802 to 27,357,905 bytes and ended at 16,300,089. The heap sample excludes workers. GL counts exclude driver storage.

The sixth run on `d2fe560` included the compact instance stream and wind-shaped conifers. Chrome 159 on Apple M5 via ANGLE Metal completed **32 cycles in 1,835.36 seconds**. Every settled orbit restored 30 buffers, 14 vertex arrays, six textures, five framebuffers, seven programs and no other tracked handles. Buffer storage returned from a peak of 1,698,676 to 852,444 bytes and textures from 9,820,792 to 6,455,904 bytes. Terrain peaked at 288,072 bytes with one staged job and one active worker. Sampled JS heap peaked at 42,293,703 bytes and settled between 8,835,324 and 26,447,125 bytes. All 137 framebuffer checks passed, with no unexpected errors. Other tests shared the device.

The fifth run on `7a84eb5` added the contact shadow atlas. Chrome 159 on Apple M5 via ANGLE Metal completed **32 cycles in 1,835.59 seconds**. Each settled orbit restored 27 buffers, 13 vertex arrays, six textures, five framebuffers and seven programs, with no other tracked objects. Buffer usage returned from 1,608,968 to 771,444 bytes and texture usage from 9,820,792 to 6,455,904 bytes. Terrain peaked at 288,072 bytes with one staged job and one active worker. Sampled JS heap peaked at 41,040,562 bytes and settled between 8,553,004 and 26,262,224 bytes. All 141 framebuffer checks passed, with no unexpected errors.

The fourth run, on `9fc4ae5` with `aster-3.10` and river rocks, completed **32 cycles in 1,835.84 seconds** in Chrome 159 on Apple M5 via ANGLE Metal. Every settled orbit restored 26 buffers, 13 vertex arrays, six textures, five framebuffers, seven programs and no other tracked objects. Buffer storage returned from a peak of 1,608,604 to 771,444 bytes and textures from 9,034,360 to 5,669,472 bytes. The terrain peak was 288,072 bytes, one staged job and one active worker. Sampled JS heap peaked at 40,213,157 bytes and ranged from 5,015,763 to 21,762,123 bytes at rest. No unexpected errors were logged.

The [same-tab test](../../tooling/stability-soak.mjs) on `76c7500` with `aster-3.9`, Chrome 159 and Apple M5 via ANGLE Metal ran **32 cycles in 1,847.01 seconds**. Each cycle used Low Clear at 640 × 400 for the descent and walk, changed to High Storm at 720 × 450, returned to Low for ascent and reseeded twice. The first moving swap occurred 32.79–33.79 m into the walk. All 32 landings measured 2 m within 1 mm. Every settled orbit restored the initial allocations. No unexpected errors were logged.

| Tracked allocation on `76c7500` | Peak | Each settled orbit |
|---|---:|---:|
| Buffer bytes | 1,600,828 | 763,668 |
| Texture bytes | 9,034,360 | 5,669,472 |
| Buffers / vertex arrays | 108 / 54 | 24 / 12 |
| Textures / framebuffers / programs | 6 / 5 / 7 | 6 / 5 / 7 |
| Shaders / queries / renderbuffers | 2 / 0 / 0 | 0 / 0 / 0 |
| Terrain bytes / staged jobs / busy workers | 288,072 / 1 / 1 | 0 / 0 / 0 |

The sky reflection target accounts for the 409,600 additional texture bytes. The sampled JS heap peaked at 43,084,939 bytes. Settled readings ranged from 5,206,417 to 26,353,261 bytes. The GL counters cover app allocations and exclude browser and driver overhead.

The repeat on pinned `6ed1869` included the swell grid, detailed trees and understory. Chrome 159 on Apple M5, ANGLE Metal, finished 32 cycles in 1,834.61 s. Each cycle walked 32.73–32.94 m. The Low drawing buffer measured 409 × 256 in a 640 × 400 viewport. High Storm measured 720 × 450. All 156 framebuffer checks succeeded. All settled states matched the initial allocations. The sampled JS heap peaked at 24,060,866 bytes, varied from 7,640,868 to 20,563,431 bytes at rest and ended at 14,276,047 bytes. No unexpected errors or context losses were recorded. Other browser sessions shared the device.

| Tracked allocation on `6ed1869` | Peak | Each settled orbit |
|---|---:|---:|
| Buffer bytes | 1,600,828 | 763,668 |
| Texture bytes | 8,624,760 | 5,259,872 |
| Buffers / vertex arrays | 108 / 54 | 24 / 12 |
| Textures / framebuffers / programs | 5 / 4 / 7 | 5 / 4 / 7 |
| Shaders / queries / renderbuffers | 2 / 0 / 0 | 0 / 0 / 0 |
| Terrain bytes / staged jobs / busy workers | 288,072 / 1 / 1 | 0 / 0 / 0 |

On 23 December 2026 the [stability harness](../../tooling/stability-soak.mjs) from `d694104` drove a pinned copy of `2ea1f68` for 1,833.42 s in one headless Chrome 159 tab on Apple M5, ANGLE Metal. All 32 cycles landed at 2 m, walked 32.72–32.94 m through a terrain swap, switched from Low Clear 640 × 400 to High Storm 720 × 450 and back, returned to orbit, reseeded with Atlas or Terra and restored Aster. Other browser sessions shared the device.

| Tracked allocation | Peak | Each settled orbit |
|---|---:|---:|
| Buffer bytes | 882,060 | 47,952 |
| Texture bytes | 8,624,760 | 5,259,872 |
| Buffers / vertex arrays | 92 / 46 | 8 / 4 |
| Textures / framebuffers / programs | 5 / 4 / 7 | 5 / 4 / 7 |
| Shaders / queries / renderbuffers | 2 / 0 / 0 | 0 / 0 / 0 |
| Terrain bytes / staged jobs / busy workers | 288,072 / 1 / 1 | 0 / 0 / 0 |

All settled GL totals matched the initial orbit and stayed within the [declared limits](../testing/performance.md#performance-and-endurance). The sampled JS heap peaked at 25,521,490 bytes. Settled readings varied from 7,302,653 to 19,316,852 bytes and ended at 11,810,432. These approximate readings exclude worker heaps. Tracked GL storage excludes driver allocations. All 140 framebuffer checks succeeded with no unexpected errors or context losses.

## Recovery checks

On the same `c7ab5cc` server as the eleventh soak, a 16 s preparation delay engaged the 18 km guard. The site was ready after 16,600.2 ms, 162.6 ms before blending. Without a worker preparation took 538 ms, 12,692.1 ms before blending, with no hold. Both traced 800 × 500 Low Clear flights returned to orbit. Separate checks passed for cancellation, reseeding during launch, recovery from an unsafe replacement and WebGL loss with reload. All seven worker fixtures matched synchronous geometry and object placement exactly.

On `08da061` a 16 s delay engaged the 18 km guard, with preparation finishing 161.7 ms before blending. Fallback without a worker took 530.9 ms with no hold. Cancellation, synchronous comparison, reseed during launch, unsafe replacement recovery and context loss with reload also passed separately on this build.

On `651d35a` and `82e9a99`, a 16 s preparation delay engaged the 18 km guard. The sites were ready 161.3 and 162.5 ms before blending. Without a worker preparation took 475.3 and 529.1 ms respectively, with no hold. Both builds passed cancellation, synchronous comparison, reseed during launch, unsafe replacement recovery and context loss with reload.

The fault tests repeated separately on the same `34bc614` server as the seventh soak. A 16 s preparation delay triggered the 18 km guard. The site became ready 162.4 ms before blending. With the worker unavailable, the main thread prepared the site in 573 ms with no hold. Both Low Clear flights returned to orbit. Cancelling a stalled worker terminated it after one post with zero replies or swaps. A subsequent walk restored 2 m clearance. The seven worker fixtures matched synchronous terrain and object placements exactly.

Reseeding during a delayed launch left zero stale completions. A rejected unsafe terrain replacement recovered on climb and the pilot landed at 2 m. Deliberate context loss stopped navigation and the reload action restored a nonblank 50,000 km orbit with GL error zero.

On `45373f8` the same M5 and Chrome repeated the fault checks. A stalled worker received one post and one termination with no stale response. The next walk restored 2 m clearance. Changing seed during a delayed launch left zero stale completions and the new site had 288,072 terrain bytes. The [unsafe replacement test](../../tooling/terrain-recovery-smoke.mjs) preserved the eye within 1 nm on recovery, eased 4.408 m over 2.204 seconds and landed at 2 m. WebGL context loss stopped descent. Reload produced a nonblank 50,000 km view with GL error 0.

Two Low Clear cold-launch traces used an 800 × 500 viewport. Without a worker the site was ready 601.3 ms after the click, 12,643.8 ms before the blend, with no safety hold. Injecting a 16-second delay triggered the hold. The site became ready at 17,052.1 ms, 159.4 ms before blending. These timings include concurrent tests.

On 23 December 2026 headless Chrome 159 ran the following cases against `2ea1f68` on Apple M5. These are functional checks. Other browser sessions shared the machine.

- [Cancellation](../../tooling/ground-worker-cancel.mjs) terminated the stalled worker on reseed without a stale response or terrain swap. The next walking swap finished at 2 m clearance. [Worker output](../../tooling/ground-worker-smoke.mjs) matched the main thread for all 288,072 terrain bytes and all placement arrays on Aster and Voyager.
- [Launch controls](../../tooling/launch-controls-smoke.mjs) cancelled a delayed build while changing seed. The test originally assumed the wheel could zoom below the 155 km threshold. Its 400 km limit still requires deferred preparation. The revised check verified that path after zooming, then used **O** from global flight to exercise immediate preparation below the threshold.
- With the worker constructor disabled, a [Low round trip](../../tooling/continuous-flight.mjs) prepared the site on the main thread in 399.3 ms from click without a hold. [Terrain recovery](../../tooling/terrain-recovery-smoke.mjs) rejected a replacement with unsafe clearance, retried on climb, preserved the eye and landed with 2 m clearance.
- A separate Low round trip with a 16-second build delay held at 18 km, then reached the mesh blend 164 ms after the site became ready.
- [Context loss](../../tooling/context-loss-smoke.mjs) during descent stopped navigation, disabled flight and exposed the reload action. Reload restored a nonblank 50,000 km orbit with no GL error.
