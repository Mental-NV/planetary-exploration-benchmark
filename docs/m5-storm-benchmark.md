# M5 verification: High/Storm before and after adaptive cloud sampling

On 2026-12-18, an Apple M5 running macOS 27.0.1 and Chrome 159.0.8154.108 (ANGLE Metal) ran the default Aster round trip in two clean, pinned checkouts:

- Fixed High cloud march, 12 samples: [e242bcb](https://github.com/Mental-NV/planetary-exploration-benchmark/commit/e242bcb791b8974d2a701bc122953f463469469a).
- Adaptive High cloud march, 12–20 samples on occupied rays: [d3ce2e2](https://github.com/Mental-NV/planetary-exploration-benchmark/commit/d3ce2e273506f6e06737cd4f5c3ff62b691d4b01).

The runs were sequential (fixed first), with identical warmed launch procedure, default seed, High preset, Storm (1), 1280 × 720 CSS viewport, DPR 1, and an actual 1920 × 1080 WebGL drawing buffer. The Mac reported AC power with Low Power Mode disabled. Each run used a disposable **headless** Chrome profile without tracing or video encoding. The served shader was byte-compared to its pinned checkout. Both runs landed with 2 m eye clearance, returned to 50,000 km, checked 25 nonblank pixels at each waypoint, and reported zero browser errors.

## Callback cadence

The terrain blend spans 4.2–16 km. This measures `requestAnimationFrame` gaps, not GPU render duration, compositor presentation, or displayed frames.

| Build | Direction | In-band callbacks | Median gap | 95th-percentile gap | Largest gap overlapping the blend |
|---|---|---:|---:|---:|---:|
| Fixed | Descent | 86 | 16.7 ms | 16.7 ms | 33.3 ms |
| Adaptive | Descent | 87 | 16.7 ms | 16.7 ms | 16.8 ms |
| Fixed | Ascent | 75 | 16.7 ms | 16.8 ms | 16.8 ms |
| Adaptive | Ascent | 74 | 16.7 ms | 16.8 ms | 16.8 ms |

This pair showed no callback cadence regression through the blend. The single longer fixed-build gap does not establish a speedup, and the typical interval can remain unchanged while GPU cost rises. Neither result establishes sustained displayed 60 FPS. Do not pool these headless samples with the earlier [foreground Low/Clear run](m5-flight-benchmark.md).

## Separate motion and ground checks

Separately recorded both Storm round trips in reverse order (adaptive first) with a VP8 canvas capture requested at 30 FPS. Both passed the same endpoint and pixel checks. Nine paired views were selected at approximate altitudes from the clips, not exact camera locks: in particular, the adaptive version reduced layering near 7 km on descent and 7.2 km on ascent, but some bands remain. Compression, timing, and wind in these clips limit the comparison. The recording is not part of the callback benchmark; the reviewed frames do not certify uninterrupted motion or display FPS.

In a separate Low/Clear functional run at the same hardware-backed 1080p resolution, the adaptive revision descended, crossed three terrain swaps at normal walking speed (4.70 m/s median), held 2 m eye clearance, and returned to 50,000 km in one tab. The largest eye-position adjustment at a swap was 2.70 cm. All three swaps staged vegetation before commit; across 1,242 walking samples there were no candidate refusals or dropped samples. App-tracked live buffer and texture totals returned to baseline. This is not walking performance or GPU memory profiling. All 61 Node tests passed on that revision.

## Reproduction

Follow the [native QA procedure](native-performance.md), using the pins above and `PLANET_HEADLESS=1 PLANET_TRACE=0 PLANET_WARMUP=1 PLANET_STATS_ONLY=1 PLANET_QUALITY=high PLANET_WEATHER=1 PLANET_FIXED_1080=1 PLANET_VIEWPORT_WIDTH=1280 PLANET_VIEWPORT_HEIGHT=720 PLANET_DPR=1`. Use a different evidence directory for each run. The historic isolation fixture must be run at the fixed revision: a High preset reporting 12 after the adaptive change can still take up to 20 samples on longer Storm rays.
