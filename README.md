# Aster · Planetary Survey

A WebGL 2 demo for exploring a seeded planet from orbit to the surface. Run from a fresh checkout with Node.js and a desktop browser with WebGL 2 enabled:

```sh
npm start
```

Open http://127.0.0.1:4173/. There is no install or build step, and the app does not need an internet connection once you have the source.

**Try it in two minutes**

1. Drag to orbit or scroll to zoom. Click **Descend** for an automatic landing, or double-click the globe to mark a specific target. Water targets end in a 2 m hover. Use **Pause flight** or **Resume flight** while in flight.
2. At **2 m**, walk with **WASD** or the arrow keys, drag to look, or use **Space/Ctrl** to rise or lower. Press **Shift** to boost or **Q/E** to roll in flight. Press **P** to pause movement, weather and the solar clock. Press **P** again to resume. **Return to orbit** takes you back up.
3. Click **Cinematic tour** or press **C** for the 116-second route through orbital sunrise, mountains, forest and ocean. Press **Esc** to take over without resetting the camera.

Back in orbit, **Descend to selected site** revisits your confirmed destination. Choose **Automatic** under **Environment** to clear it. To revisit after a reset, save the seed and coordinates, then use **Set target** with the same seed.

On small screens, **Flight console** starts collapsed so you can select a point on the globe. Choose **Expand** for the seed, telemetry and settings. The flight and tour buttons stay available with the console collapsed.

**Environment** contains weather, time of day, graphics quality and destinations. Try **Mountain range** at **Sunset**, or switch to **Storm** before a descent. Press **H** to hide the HUD, **F** for fullscreen, and **R** to reset. The **Controls reference** lists the full keyboard controls. Change **Planet seed** and click **Regenerate** for a different world.

To explore a watershed, choose **Reed river mouth** or **Vale river mouth** under **Destination**. The pilot lands on a bank about 6.5 km upstream of the outlet. **River valley** and **Lake shore** visit Reed’s headwaters. The `aster-3.2` generator fits river mouths to the coastline. Earlier bank coordinates can now be offshore. Save the generator version with the seed and coordinates when comparing visits.

The current generator, `aster-3.13`, fits spillway levels and tributary routes to the valley sides. With seed **Night**, enter `-15.234555, 24.469333` to hover over Reed’s tributary. A saved site near a fork may now be dry. Lake levels and nearby plantings can change between versions.

Generator `aster-3.12` added wind-shaped trees on cool, exposed slopes. Try **Voyager** at `44.195906, 48.222013` and look south across the slope. The tree forms and heights can differ from earlier visits.

Version `aster-3.11` smooths changes in river slope. Water and bank heights between the lake and sea can differ from earlier versions. Version `aster-3.10` added rocks and wakes in shallow rivers. Try **Aster** at `7.395628, 108.10345` to explore a rocky stretch of the Reed. The dry canyons and dunes arrived in `aster-3.9`. Try `-3.5, 104.5` for the sand basin or `-3.51358, 104.5` for the rockfall. Heights and object placement in dry uplands can differ from earlier versions.

Version `aster-3.8` narrows feeder streams and extends meltwater to the ice margin. Saved sites near the river sources may change elevation or switch between land and water. Glaciers arrived in `aster-3.7`. Try **Voyager** and coordinates `44.213, 48.138`, or **123** and `61.239, 34.627`, to visit the ice. The ridges arrived in `aster-3.6`. Terrain heights there and behind river sources can differ from earlier versions. Since `aster-3.5`, riverbanks stay below lake surfaces. Saved coordinates near a lake inlet or spillway may now lead to a water hover. Tree species and close detail changed in `aster-3.3`. Smaller trees, shrubs, reeds, flowers and fallen wood arrived in `aster-3.4`. Use the same version for vegetation comparisons.

**Auto exposure** adapts to light and weather. Leave it off for manual exposure. **Adaptive resolution** adjusts the drawing buffer when rendering slows down. **Frame diagnostics** reports the active scale and terrain array size. All three options start off.

**Material detail** changes fine surface shading. **Plant & rock density** changes how many trees, small plants and stones appear. **Show plants & rocks** hides or restores them without changing that slider. **Graphics quality** also controls terrain refinement and cloud sampling.

Above 23 km of clearance, global flight holds altitude relative to the planet’s mean radius as you cross mountains. Press **O** for orbital controls. Descending within 18 km of the local surface switches the readout back to height above that surface. After clicking the scene, **Tab** switches from walking to free flight or starts a gradual landing below 200 m. Press it again to cancel the landing. Enable **Auto-level roll** to level the horizon after a turn.

After clicking the scene, **Tab** also works with the HUD hidden. Outside the tour, **Esc** reveals the console and returns focus to it. Moving focus to a console control or leaving the window releases held movement keys and ends any drag. Press a movement key again to resume steering.

## Benchmark

The [v2 specification](docs/benchmark.md) asks whether you can pick a landmark from orbit, reach it, explore on foot and recognize it on the way back. The scorecard separates tested controller behavior from live visual and performance checks.

- [Acceptance scorecard](docs/acceptance.md) tracks results and open work.
- [Priority queue](docs/roadmap.md) lists next checks and the evidence each needs.
- [Architecture](docs/architecture/index.md) explains the renderer, terrain and controls.
- [Test method](docs/testing/index.md) covers reproducible measurements, browser checks and native performance. Run `npm test` for the dependency-free logic tests.
- [Tool catalog](tooling/README.md) groups verification scripts by topic. Search with `npm run tools -- water`. See [contributor instructions](AGENTS.md) for recording results.
- [Evidence storage](docs/testing/evidence.md) covers the 15 GiB budget, lossless cleanup and archival. Check usage with `npm run evidence:stats`.
