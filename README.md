# Aster · Planetary Survey

A WebGL 2 demo for exploring a seeded planet from orbit to the surface. Run from a fresh checkout with Node.js and a desktop browser with WebGL 2 enabled:

```sh
npm start
```

Open http://127.0.0.1:4173/. There is no install or build step, and the app does not need an internet connection once you have the source.

**Try it in two minutes**

1. Drag to orbit or scroll to zoom. Click **Descend** for an automatic landing, or double-click the planet first to select a site. Use **Pause flight** or **Resume flight** while in flight.
2. At **2 m**, walk with **WASD** or the arrow keys, drag to look, or use **Space/Ctrl** to rise or lower. Press **Shift** to boost or **Q/E** to roll in flight. **Return to orbit** takes you back up.
3. Click **Cinematic tour** or press **C** for the 116-second route through orbital sunrise, mountains, forest and ocean. Press **Esc** to take over without resetting the camera.

**Environment** contains weather, time of day, graphics quality and destinations. Try **Mountain range** at **Sunset**, or switch to **Storm** before a descent. Press **H** to hide the HUD, **F** for fullscreen, and **R** to reset. The **Controls reference** lists the full keyboard controls. Change **Planet seed** and click **Regenerate** for a different world.

`npm test` runs the deterministic terrain, stitching, flight and other logic checks. See the [acceptance tracker](docs/acceptance.md) for verified behavior and remaining limits. The [cloud-verified demo candidate](docs/release-candidate.md) summarizes what passed and what is not signed off, including native 1080p/60.

## Implementation and current limits

The far pass shades an analytic sphere and atmosphere. Near the landing site, the renderer uses nested, fixed-origin curved terrain grids with 2:1 stitched edges. Both passes share seeded continental elevation and biome colors; the near shader adds local detail. The near mesh adds finer relief, clips geometry to sea level, and blends over the far pass during approach. The automated landing stops 2 m above the active surface mesh. The local rings are not a planet-wide adaptive quadtree.

The manual/automatic round trip and the separate scripted tour use the same WebGL renderer. Local terrain streams while walking or flying on the tested routes. Unlimited ground coverage is unverified, cloud lighting is approximate, and sustained displayed frame rate is unverified. [M5 checks](docs/m5-storm-benchmark.md) cover flight callback cadence and functional walking. Above 23 km you can fly around the globe; descend below 18 km to enter a new local area. Press **O** in global flight for orbital controls. The water has animated wave normals but no geometric waves. [Architecture](docs/architecture.md) · [Acceptance tracker](docs/acceptance.md).

**Flight console** collapses the controls to a single bar. **Controls reference** lists the keyboard controls. After clicking the scene, **Tab** switches camera mode; **Esc** returns focus to the console when not in a tour. **Environment** opens lighting, weather, graphics quality and frame diagnostics controls. **Terrain texture** adjusts land material detail without changing terrain geometry or collision. Presets affect framebuffer density and ray samples. The overlay shows intervals between render calls and separately labels GPU query timing when supported. Neither is browser-presented FPS.
 
Use **Environment → Destination** to select **Lake shore**, **River valley**, or **Mountain range** when the current seed supports them. The inland water is one seeded basin and tributary, not a drainage network.

## Browser verification

For optional QA, install `@sparticuz/chromium` and `playwright-core` in a temporary npm package on Linux. Copy `tooling/browser-smoke.mjs`, `tooling/flight-smoke.mjs`, and `tooling/tour-smoke.mjs` into that package. With the app running, execute the copied scripts with Node. The browser smoke rejects non-local requests. Set `PLANET_REAL_FLIGHT=1` to test the timed descent and return rather than only sampling screenshots. Set `PLANET_REAL_TOUR=1` to run the full real-time tour in addition to the fixed camera and interruption checks. Set `PLANET_EVIDENCE` to choose a screenshot directory. This harness uses software-rendered Chromium and is not a hardware performance test.
