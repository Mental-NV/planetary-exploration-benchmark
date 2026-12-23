# C1 · Continuous control

[Test method](index.md) · [Scorecard](../acceptance.md)

For global navigation run `node tooling/great-circle-smoke.mjs` with the local demo and `PLANET_CHROMIUM` set. Cross 23 km upward and 18 km downward at each site. Subtract the commanded change in height before comparing eye positions across a tick. At 800 km hold W, D and Shift at speed scale 6 for 306 virtual ticks of 50 ms. Define the great-circle plane using the initial radial and the intended diagonal travel direction. Check signed progress, perpendicular distance scaled to the planet radius and the camera axes against rotation in the original plane.

Run `node tooling/reentry-smoke.mjs` for free flight into a different site. Use `PLANET_RECORD=1` for a baseline lacking preparation. Offset the camera 26 km east and 3.5 km south at 44 km, enter global flight and hold Ctrl to 15 km. Record every animation callback without pixel reads. Compare the longest interval from one sample before the first local pose through two samples after that pose. Check radial progress, lateral drift within 1 cm, active worker preparation, completed mesh and GL status. In a separate virtual clock run hold worker replies during steering, **O**, **R**, a preset change, a forced late crossing and a turn with Ctrl still held.

Repeat with `PLANET_GLIDE=1` for powered forward flight. Hold Arrow Up throughout descent. Require at least 15 km of travel by first local entry, monotonic radial descent up to that point and less than 1 cm deviation from the plane through the global starting eye, forward axis and planet centre. Record the horizontal offset from the prepared origin separately. After local entry the eye follows terrain and radial altitude can increase.

For a terminator crossing run `PLANET_CLIPS=1 node tooling/terminator-smoke.mjs` at 1920 × 1080 with `PLANET_CHROMIUM` set. Use `PLANET_RECORD=1` to log a build without the radial height fix. Align with the sun at 36 km, select automatic exposure, allow 4.8 s of adaptation and fly forward and back at maximum boosted speed, with 336 simulated ticks of 50 ms each way. Check both the subsolar angle relative to the local horizontal and the disc crossing the geometric limb. Record mean luma and pixels at or above 250 in the central 720 × 720, verify equal camera paths across weather and require radial drift within 1 cm. The regression limits are 0.005 exposure change and three average luma levels per tick. The optional PNG sequences sample every fourth tick.

For the default round trip use a running demo and set `PLANET_CHROMIUM` to an installed Chrome executable. Choose fresh output directories for each comparison.

```sh
export PLANET_HEADLESS=1 PLANET_FIXED_1080=1 PLANET_QUALITY=high
export PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080
export PLANET_FLIGHT_WALK=1 PLANET_VERIFY_REENTRY=1
PLANET_WEATHER=0 PLANET_EVIDENCE=evidence/default-clear node tooling/continuous-flight.mjs
PLANET_WEATHER=1 PLANET_EVIDENCE=evidence/default-storm node tooling/continuous-flight.mjs
```

Each run saves two canvas recordings and two controller logs. Check samples within 10% of each target altitude in both directions. Require at least 120 m travel at median 4.7 m/s, three walking swaps, a manual lift to 15 m, a Tab landing and recovery of the original tracked GL allocations after each return. The recordings include diagnostic readback and resource tracking. Use a separate run for native performance.

For the two draws in the endpoint callback run `node tooling/endpoint-smoke.mjs`. Set `PLANET_RECORD=1` for the earlier build. In separate High 1920 × 1080 flights use Automatic in Clear and the Aster ocean at 17.762°, 30.367° in Storm. Enable auto exposure and the 900× day cycle. An observer in the flight callback saves the view and environment immediately after the final programmed draw and again after the first manual draw. Check the eye within 1 cm, axes and vertical field of view within 0.05°, the same clock, light and exposure, the ground or hover state at 2 m and both returns to orbit. The observer reads no pixels between draws.

For a single night round trip per weather setting, use the same commands with `PLANET_VERIFY_REENTRY=0 PLANET_NIGHT=1`. Record the sun at every camera pose and verify the site stays on the night side. Check automatic gain against the ground and orbit targets and report its largest step. Separately run `node tooling/night-cloud-smoke.mjs` to hold exposure at one in a storm. Compare the central 128 × 128 pixels and centre opacity at midnight and noon. The nighttime green mean should remain above five levels and below one quarter of noon at these four sites. Require less than two levels between HDR and fallback nighttime channel means.

With FFmpeg installed, run `node tooling/playback-continuity.mjs recording.webm` with one or more uncut captures. Keep the time base and scale each decoded frame to 320 × 180 with area averaging. The script records presentation timestamps, range, mean luma and mean absolute change in luma from the preceding frame. Inspect the eight largest changes at least a second apart in the original footage. The statistics locate possible interruptions. A rapid flyby can also cause a large change.

For a real-time decoding check, run `node tooling/playback-realtime.mjs recording.webm` with the same files. In Chrome each local file plays once at normal speed. Compare wall time with the media duration and check for waits, stalls or seeks after playback starts. Save the playback frame counts and dropped frames separately from game diagnostics. Review the original images for visual continuity. Smooth decoding alone cannot establish that the camera stayed continuous.

**C1.** Compare poses on each side of a controller change at the same simulation timestamp. Use Euclidean eye distance in metres, and for each normalized axis use `acos(clamp(dot(before,after),−1,1))` in degrees. The vertical FOV in the current renderer is `2 × atan(lens/2)`. Inspect adjacent displayed frames as well. Ordinary flight displacement between timestamps is a different quantity.

Run `node tooling/collision-smoke.mjs` to reproduce a boosted near-ground crossing on seed `123`. The virtual clock advances 50 ms per tick. The pilot accelerates at speed scale 6 with Shift and D held. The probe then places the moving eye 2.415 m west of the crest and records the next three steps. Rebuild the same near rings and sample 1,001 points along each chord. Require forward progress over the crest and positive clearance throughout. The synthetic and reverse-path checks are in [terrain-sweep.test.js](../../test/terrain-sweep.test.js).

## Camera handoff probe

To inspect the two baseline controller transitions, open `http://127.0.0.1:4173/?qa` after starting the app, select Clear, then run the following in the browser console from the default Aster orbit. Leave the controls untouched until the return finishes. This diagnostic observes the last flight draw and the first idle draw, including same-callback draws on `6f2059a`. It does not measure displayed motion or performance. If future builds submit only one frame at the boundary, log the two controller poses directly instead.

<details>
<summary>Inspect both changes with the existing QA interface</summary>

```js
await (async () => {
  const probe = window.planetProbe, button = document.querySelector('#flight');
  const gl = document.querySelector('#sky').getContext('webgl2');
  const draw = gl.drawArrays, rows = [];
  const angle = (a, b) => 180 / Math.PI * Math.acos(Math.min(1, Math.max(-1,
    a.reduce((sum, n, i) => sum + n * b[i], 0))));
  let previous;
  gl.drawArrays = function (...args) {
    const phase = probe.nav().phase, view = probe.view();
    if (previous && previous.phase !== 'idle' && phase === 'idle') {
      const a = previous.view;
      rows.push({ from: previous.phase,
        metres: 6371000 * Math.hypot(...view.eye.map((n, i) => n - a.eye[i])),
        forward: angle(a.forward, view.forward), right: angle(a.right, view.right),
        up: angle(a.up, view.up), lensDelta: Math.abs(a.lens - view.lens) });
    }
    previous = { phase, view };
    return draw.apply(this, args);
  };
  try {
    for (const label of ['Descend', 'Return to orbit']) {
      if (button.textContent !== label) throw Error('Start at the default orbit');
      button.click();
      const deadline = performance.now() + 90000;
      do {
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (performance.now() > deadline) throw Error('Flight timed out');
      } while (probe.nav().phase !== 'idle');
    }
    if (rows.length !== 2) throw Error('Incomplete transition samples');
    console.table(rows);
  } finally {
    gl.drawArrays = draw;
  }
})();
```

</details>
