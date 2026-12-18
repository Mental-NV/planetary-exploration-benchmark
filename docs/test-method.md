# Verification method

## V2 evaluation

Use this section with the [v2 specification](benchmark.md) and [scorecard](acceptance.md#v2-scorecard). It defines the new tests. The existing scripts cover parts of these tests. Keep raw captures and traces in the ignored `evidence/` directory or in temporary storage. Summarize the current results in the scorecard.

### Freeze inputs before comparing

1. Pin the starting and candidate revisions. Start each clean checkout with `npm start`, block all non-local requests, check console and shader errors, and run `npm test`. Capture the untouched startup screen before opening panels, selecting a destination or warming caches.
2. Use the exact seed strings `Aster`, `Voyager`, `Night` and `123`. For a blind comparison, have the evaluator draw two additional seed strings once after freezing the builds. Reuse them on every entry and publish them with the results. A missing destination is a recorded outcome. Do not silently replace the seed.
3. Save a manifest per run with build and generator versions, device/GPU, OS, browser and backend, power and refresh mode, CSS viewport, DPR, actual buffer sizes, quality, seed, route, world positions and basis, projection, simulation times, light, weather, inputs, capture method, sample counts, omissions and errors. Mark warm-up, diagnostic overrides and software rendering. Preserve failed runs.
4. Compare visuals at High, 1920 × 1080 actual pixels, DPR 1, identical settings and a fixed clock for matched stills. Use the same generation version for geometry comparisons. Treat an intentional generation change as a separate world comparison. Never substitute a new destination for a frozen coordinate in a renderer comparison.

### Routes and measurements

| Run | Procedure | Evaluate |
|---|---|---|
| Default round trip · C1 | Aster, Automatic, normal buttons, no reset. Fly Clear, then repeat separately in Storm. Walk at normal speed for 120 m, lift off, land and return. Repeat in the same tab. | Record both endpoints, all eight altitude bands in both directions, cloud entry and exit, terrain changes and the first manual input. Check actual eye clearance against drawn triangles. Inspect continuous playback at normal speed. |
| Explicit selection · C2 | Test the baseline ocean point, a temperate forest, a mountain ledge, a bank, a night-side land point and a miss outside the disc. Include off-center hits after zoom, rotation and resize. | Save the original ray, visible surface hit, offered alternatives, confirmed target and arrival. Measure reprojection in buffer pixels and ground error as `R × atan2(length(cross(a,b)), dot(a,b))` for unit directions. Repeat the visit after reseeding away and back. |
| Landmark journey · C1, C2, W1, W2 | On each reference seed, select the bank by its river mouth in low orbit. Descend through broken clouds, walk 1 km upstream, lift to 100 m clearance, fly 50 km and reverse to the start. Climb back to orbit. Repeat the pick and descent on the two blind seeds. | Keep one uninterrupted input-driven run per seed. Track a bend, a ridge and the river mouth whenever each resolves to at least 4 pixels and is visible. Compare against the same projected anchors with weather disabled in a separate replay. Check stream backlog, collision, wet/dry state, stable plant IDs and revisited coordinates. |
| Edge cases · C1, W1 | Cross ±180° longitude, both poles, all cube-face edge orientations and corners if used, and the local/global transition at 18–23 km or its successor. Reverse during pending terrain work. Test exact pole vectors separately. | Finite orthonormal basis, continuous heading, complete edges and no stalls at the site limit. Test pause/resume, boost, rapid descent, input blur and roll. Inspect fixed-pose pairs immediately before and after replacement. |
| Tour and UI · E1 | Run the entire tour in real time. In separate runs interrupt during cloud entry, low flight and both regional transfers, including immediately before and after each transfer. Try all shortcuts and adjust each setting independently. | Verify control on the next input, camera and environment continuity, shot coverage and duration. Check startup, selection and hidden HUD at desktop size and 320 × 400. Keep an uncut capture separate from timing. |

**C1.** Compare poses on each side of a controller change at the same simulation timestamp. Use Euclidean eye distance in metres, and for each normalized axis use `acos(clamp(dot(before,after),−1,1))` in degrees. The vertical FOV in the current renderer is `2 × atan(lens/2)`. Inspect adjacent displayed frames as well. Ordinary flight displacement between timestamps is a different quantity.

**W1.** Reuse the four site directions from the [baseline calculation](#terrain-and-picking-probe). At each site, aim the camera horizontally at 240 m clearance and measure the active triangles against the dense procedural reference. Use the specified 1–12 km depth interval, 61 columns, 5 m spacing and nearest-rank p95 separately per seed. Repeat at 2.5 m to check convergence near the limit. Keep the reference generator fixed and report maxima. For a new renderer, replace the mesh query with the candidate's visible triangles including morphs. Never query the reference on both sides. For shoreline and ridge motion, freeze the eye, projection, time and wind, render both representations and compare corresponding edge masks in both directions by nearest edge distance. Exclude foam and plants from masks. Inspect the normal composite separately.

**W2.** Trace each selected channel downstream to an outlet or closed basin. Check connectivity, monotone water levels, confluence IDs, lake level and spill elevation. Generate neighboring tiles in opposite orders and after eviction. Compare shared samples, then measure cross-sections at the mouth, junction, lake and tile edges with the camera on both sides.

### Visual comparison

Repeat the [14 named views](../tooling/scenic-gallery.mjs) with the HUD hidden. Capture the actual startup view separately with the HUD on. Include motion through a ridge, a forest edge, a shoreline and a cloud bank. For each pair, hide the build labels, randomize left/right placement and keep framing and exposure settings identical. Review at playback speed first, then inspect individual frames. Record the reviewer and distinguish self-review from independent review.

| Criterion | Required evidence |
|---|---|
| V1 | Deep space, orbit, atmosphere, sunrise, sunset and night. Identify the terminator, shadow direction, retained highlights and a navigable dark foreground. Check for a brightness jump as cloud coverage crosses zero and as the sun drops below the horizon. |
| V2 | Above, inside and below a cloud, coastline and ocean surface. Compare frozen shadow and reflection controls with moving wind, fast rotation and a terrain swap. Check that sampling bands, trailing clouds, sliding foam and repeating wave stripes are absent. |
| V3 | Mountain, forest, desert, ground level and the other land biomes. Hide the labels and record the recognizable characteristics of each. Check silhouettes, self-shadowing, contact, surface roughness and continuity during a walk. |

For every scene record **better**, **unchanged**, **worse** or **inconclusive**, with a frame or time range and the visible reason. A relative win alone does not satisfy a requirement. Mark a visual ID as passed only after its required cues and motion checks are present. Disclose regressions and unresolved reviewer disagreements.

### Performance and endurance

**P1.** Follow the [native procedure](#native-performance). For each available device and preset, separate the first launch without explicit warm-up, warmed flight, walking and low flight. Run three warmed trials each for Clear and Storm, alternating build order. Use the same route. Keep recording, pixel readback, allocation tracking and GPU queries out of the primary pacing run. Compare fixed 1080p and automatic scaling separately.

Report click-to-first-moving-submission time, p50/p95/p99 and maximum frame interval, plus gaps over 33.3, 50 and 100 ms per phase and over the whole route. Count only distinct, completely presented canvas frames attributable to the moving scene. Report partial, repeated, dropped and unattributable events separately. If the trace cannot distinguish them, mark displayed FPS **Unverified**. Keep rAF cadence, GPU durations and compositor feedback in their own columns.

For the 60 FPS target, use a display capable of at least 60 Hz. Require at least 59.4 distinct frames/s over each moving phase, p95 interval ≤18 ms and no gap over 50 ms in each trial. The 1% rate allowance accommodates fractional refresh. Publish the worst trial. Report missed refreshes even when the sustained rate meets the target.

**P2.** Run a separate 30-minute same-tab soak with at least ten descent, walk, ascent and reseed cycles, alternating presets, weather and resize. Declare the cache and queue limits before running. After warm-up, sample identical settled orbital states after each cycle. Report peak and settled bytes, handles, worker jobs, queue depth, available heap data and measurement scope. Require no growth beyond declared bounds, no accumulating live jobs or allocations, and no unexpected errors. Reproduce worker delay, cancellation, fallback and deliberate context loss separately. The expected safety hold or reload belongs only to the injected fault case.

### Camera handoff probe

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

### Terrain and picking probe

<details>
<summary>Reproduce the pick distance and terrain measurements with Node</summary>

Run from the repository root on the baseline. The ridge camera is level, 240 m above the site, looking opposite the local north axis with no roll. The vertical lens span is 1.17 at unit depth. The reference solves for procedural height at fixed tangent coordinates, accounting for planet curvature. Positive horizontal image offsets point opposite the local east axis. The output includes each site's direction so a candidate can reuse the exact locations.

```sh
node --input-type=module <<'JS'
import {RADIUS as R,fromGeo,seedFromText,unit,cross,dot} from './src/world.js';
import {landingPoint,landingFrame,makeRingSource,relief} from './src/landing.js';
import {meshHeight} from './src/ground.js';
import {relativeToWorld} from './src/navigation.js';
import {findMountainVista} from './src/destinations.js';
import {sunAtHour} from './src/tour.js';

const start=fromGeo(.31,.53), selected=landingPoint(start,seedFromText('Aster'));
console.log('Center pick displacement (m)',R*Math.atan2(Math.hypot(...cross(start,selected)),dot(start,selected)));
const p95=a=>a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1];
const focal=1080/1.17;
for(const name of ['Aster','Voyager','Night','123']){
  const seed=seedFromText(name),site=findMountainVista(start,sunAtHour(12),seed);
  const frame=landingFrame(site.direction),build=makeRingSource(frame,seed);
  const rings=Array.from({length:21},(_,l)=>build(l));
  const errors=[],sky=[];
  for(let x=-4000;x<=4000;x+=50) for(let y=-8000;y<=-1000;y+=50){
    const p=relativeToWorld(frame,site.h,x,y,meshHeight(rings,x,y));
    errors.push(Math.abs(Math.hypot(...p)-R-relief(unit(p),seed)));
  }
  for(let column=-900;column<=900;column+=30){
    let mesh=-Infinity, dense=-Infinity;
    for(let r=1000;r<=12000;r+=5){
      const x=-column*r/focal, y=-r;
      const z=meshHeight(rings,x,y);
      let ref=0;
      for(let i=0;i<3;i++){
        const d=unit(relativeToWorld(frame,site.h,x,y,ref));
        ref=Math.sqrt((R+relief(d,seed))**2-x*x-y*y)-R-site.h;
      }
      mesh=Math.max(mesh,focal*(z-240)/r);
      dense=Math.max(dense,focal*(ref-240)/r);
    }
    if(Math.max(Math.abs(mesh),Math.abs(dense))>=540) throw Error('outside view');
    sky.push(Math.abs(mesh-dense));
  }
  console.log(name,site.direction,p95(errors),Math.max(...errors),p95(sky),Math.max(...sky));
}
JS
```

</details>

## Browser checks

Run `npm test` for logic tests. For browser QA, start the app with `npm start` and run the following from the same checkout in another terminal. The optional packages are used by the test scripts only.

```sh
npm install --no-save --package-lock=false @sparticuz/chromium playwright-core
```

The following scripts use bundled software Chromium on Linux. The gallery uses a 960 × 600 viewport and provides reference poses. Capture the scored views separately at 1920 × 1080.

```sh
node tooling/browser-smoke.mjs
PLANET_REAL_FLIGHT=1 node tooling/flight-smoke.mjs
PLANET_REAL_TOUR=1 node tooling/tour-smoke.mjs
node tooling/scenic-gallery.mjs
```

Use [continuous flight](../tooling/continuous-flight.mjs) with `PLANET_FLIGHT_WALK=1 PLANET_VERIFY_REENTRY=1` for two trips in one tab. Keep tracing and warm-up off for this check. Use [stability soak](../tooling/stability-soak.mjs) and [context loss](../tooling/context-loss-smoke.mjs) separately for resource checks and recovery.

## Native performance

Use a visible, hardware-accelerated Chrome window. Keep it in the foreground. This example uses the macOS Chrome path and a fresh output directory. Set the path to the installed executable on other platforms.

```sh
export PLANET_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export PLANET_REVISION="$(git rev-parse HEAD)"
export PLANET_VIEWPORT_WIDTH=1920 PLANET_VIEWPORT_HEIGHT=1080 PLANET_DPR=1
export PLANET_QUALITY=low PLANET_WEATHER=0 PLANET_FIXED_1080=1
unset PLANET_HEADLESS
run="$(mktemp -d)"
PLANET_TRACE=1 PLANET_WARMUP=1 PLANET_EVIDENCE="$run/flight" node tooling/continuous-flight.mjs
PLANET_TRACE=1 PLANET_WALK_PACE=normal PLANET_WALK_SWAPS=3 \
  PLANET_EVIDENCE="$run/walk" node tooling/ground-stream-soak.mjs
node tooling/presentation-feedback-cli.mjs "$run/flight/chrome-flight-trace.json"
```

Repeat flight with `PLANET_WEATHER=1` for Storm, `PLANET_FIXED_1080=0` for preset scaling or `PLANET_WARMUP=0` for first-flight latency. Use a new output path per run. The walking script forces Clear. Test Storm walking separately. Inspect the actual drawing buffer and the flight and walk traces in DevTools. The CLI summarizes compositor feedback around terrain transitions. It cannot establish distinct displayed canvas frames.
