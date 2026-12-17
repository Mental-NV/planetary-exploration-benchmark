# First MacBook Pro M5 run

December 17, 2026. Apple M5, macOS 27.0.1, Chrome 159.0.8154.60, AC power, Low Power Mode off. Foreground isolated Chrome reported the Apple M5 ANGLE Metal renderer. The parent revision is `2897352fee83725dda1fd3a2dcf0b8de073bbc9b`; the passing trial differs only by [M43's inline favicon](https://github.com/Mental-NV/planetary-exploration-benchmark/commit/71ea75e187c4085ce4e96ea3b8c9624fe95eb77c). It does not change the renderer. The original run reached both endpoints but failed the browser-error gate: a separate request check identified the missing `/favicon.ico`. The inline icon removes that request without a remote dependency.

| Check | Result |
|---|---|
| Normal Low/Clear flight with tracing | Actual 1920 × 1080 drawing buffer at 1280 × 720 CSS and DPR 1. Landed at 2 m and returned to 50,000 km with no errors and no terrain preparation hold. |
| 4.2–16 km terrain blend | 145 descent and 124 ascent animation callbacks. Median interval 10 ms both ways; largest overlapping callback gap 11 ms both ways. |
| Separate flight without tracing | Same endpoints and buffer with no errors and 25 sample pixels per key pose. The largest overlapping callback gap was again 11 ms in each direction. |
| Launch response proxy | 21.5 ms from Descend click to first moving draw submission; terrain ready 348.4 ms after click, 12.88 s before entering the blend. Not input-to-photon latency. |
| Automated logic tests | 61 passed. |

The Metal path handled the tested Low/Clear flight much better than software Chromium did. Callback cadence is not presentation FPS. In the traced descent blend, both full and partial Chrome compositor records occur for the same sequences, so they cannot be counted as distinct canvas frames. This does not certify locked 60 presented FPS, visual seam continuity, Storm, higher presets, or near-ground walking on the M5. See [the native procedure](native-performance.md) to reproduce the test.

## Follow-up: saved trace, no additional Mac run

Chrome's [`AnimationFrame::Presentation` event](https://chromium.googlesource.com/chromium/src/third_party/+/refs/heads/main/blink/renderer/core/frame/animation_frame_timing_monitor.cc) uses the compositor's presentation feedback timestamp. Within each existing blend mark pair, the foreground renderer emitted 145 descent and 124 ascent events, unique by begin-frame source and sequence. Each sequence matched a preceding begin-frame receipt in the same renderer. In the same windows it submitted 145 and 124 compositor frames; the corresponding counts of compositor receipts came from one frame sink. These counts are a cross-check, not a one-to-one canvas attribution.

Feedback intervals had a 10 ms median in each direction. Descent had a shared feedback timestamp and a largest gap of 20 ms; ascent's largest was about 10 ms. Separate begin-frame IDs can share a feedback timestamp, and the renderer can update the page without proving that a distinct canvas image appeared on the screen. These are browser feedback intervals, not a measured display refresh mode, canvas FPS, or a visual seam check.
