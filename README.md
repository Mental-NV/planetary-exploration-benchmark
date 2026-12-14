# Aster · Planetary Survey

An in-progress WebGL 2 procedural exploration demo. Launch locally with Node.js:

```sh
npm start
```

Open http://127.0.0.1:4173/. No package install is required. The server serves static files only; the app makes no third-party requests.

- Drag to orbit and scroll to zoom. Type a new seed and click **Regenerate**.
- Double-click the planet to select a nearby viable landing site, then click **Descend**. Without selection the site is seeded and chosen automatically. **Pause flight** freezes the view; **Resume flight** continues. At the bottom, **Return to orbit** takes you back out. Press **R** to reset.
- Run `npm test` for deterministic terrain, shared-edge stitching, and flight interpolation checks.

- After landing, use **WASD** or the arrow keys to walk, drag to look, and **Space/Ctrl** to rise and lower. **Shift** boosts speed; **Q/E** rolls in flight. **H** hides the HUD and **F** toggles fullscreen. Nearby terrain streams as you walk or fly. Walking keeps the eye 2 m above the drawn surface and defers swaps where the old and new surfaces disagree. In free flight, climb if a new mesh would intersect the camera. Above 23 km you can fly around the globe; descend below 18 km to return to a new local area. Press **O** in global flight to switch to orbital controls.

- The **Cinematic tour** button (or **C**) starts a 116-second real-time tour through orbital sunrise, mountains, forest and ocean. Press **Esc** to resume manual control, or **H** for an unobstructed view.

## Implementation and current limits

The far pass shades an analytic sphere and atmosphere. Near the landing site, the renderer uses nested, fixed-origin curved terrain grids with 2:1 stitched edges. Both passes share seeded continental elevation and biome colors; the near shader adds local detail. the near mesh adds finer relief, clips geometry to sea level, and blends over the far pass during approach. The landing camera stops 2 m above the exact center surface vertex. The local rings are not a planet-wide adaptive quadtree.

The manual/automatic round trip and the separate scripted tour use the same WebGL renderer. Global at-ground terrain streaming, advanced cloud lighting, denser/global vegetation, and hardware performance verification remain open. The water has animated wave normals but no geometric waves. [Architecture](docs/architecture.md) · [Acceptance tracker](docs/acceptance.md).

**Flight console** collapses the controls to a single bar. **Controls reference** lists the keyboard controls. After clicking the scene, **Tab** switches camera mode; **Esc** returns focus to the console when not in a tour. **Environment** opens lighting, weather, graphics quality and frame diagnostics controls. **Terrain texture** adjusts land material detail without changing terrain geometry or collision. Presets affect framebuffer density and ray samples. The overlay shows intervals between render calls and separately labels GPU query timing when supported. Neither is browser-presented FPS.
 
Use **Environment → Destination** to select **Lake shore**, **River valley**, or **Mountain range** when the current seed supports them. The inland water is one seeded basin and tributary, not a drainage network.

## Browser verification

In a temporary npm package, install `@sparticuz/chromium` and `playwright-core`. Copy `tooling/flight-smoke.mjs` into that package, run the app with `npm start`, then execute the copied script with Node. Set `PLANET_REAL_FLIGHT=1` to test the timed descent and return rather than only sampling screenshots. Set `PLANET_EVIDENCE` to choose a screenshot directory. This harness uses software-rendered Chromium and is not a hardware performance test.
