# Aster · Planetary exploration benchmark v2

**Target specification · updated 20 December 2026.** See the [scorecard](acceptance.md) for current results and [architecture](architecture/index.md) for the existing renderer.

## The experience to build

From low orbit, pick a river mouth beside a mountain range. Watch the valley open beneath the clouds. Fly along the water, land on the bank, walk upstream, then climb back through the cloud deck. Find the same bend from the air. At no point should the viewer have to wonder whether the scene changed to a different place.

That journey is the central test. The free camera, automatic flight and cinematic director must all let the viewer explore the same world. Aim for natural colors, physically plausible light and a convincing sense of scale, from an Earth-sized globe to individual plants. A beautiful shot counts only if the viewer can take control and keep exploring it.

Use a **cold coastal watershed** to test the systems together. Trace one river from a snowy ridge through an alpine lake and a forested valley to wet pebble banks and breaking surf. On the return flight, recognize the lake outlet, forest edge and last bend. The [four landscape routes](testing/landscape.md#landscape-routes) cover the full range of environments across seeds. Each individual site should reflect its own climate.

## Constraints and priorities

- Keep the local, single-command desktop launch with `npm start`. Serve static HTML, CSS, JavaScript and shaders. Generate all visual assets programmatically. Exclude external models, downloaded textures or environment maps, AI-generated images or video, and prerecorded scenery. Require no account, backend simulation or network access beyond loopback after checkout.
- Use WebGL 2 or WebGPU. Keep a runnable desktop path including Apple Silicon throughout development. Bundle any necessary libraries locally and document their licenses. Keep test-only dependencies separate.
- Preserve deterministic seeded generation, regeneration, the three control modes, adjustable environment, hideable UI, real-time tour and diagnostics. Benchmark normal user controls and rendering. Test hooks may observe or reproduce conditions. They must never substitute scenery, hide a transition or lower quality for a scored run.
- Prioritize continuous exploration, visual quality and stable interaction, in that order. Preserve camera continuity throughout. Defer rain, lightning and underwater travel until the main journey works.

### Landscape milestones

1. **Geography and continuity.** Fit the valley, channel and outlet to the coast. Verify cross-sections, picks and the same shoreline through descent and return.
2. **Materials and lighting.** Make a rocky bank convincing at eye level in sun and shade. Show where wet stone gives way to dry gravel, soil and grass.
3. **Water motion.** Follow the current through a bend and into the estuary. Compare it with sheltered lake water and ocean swell.
4. **Vegetation.** Follow a mixed stand from canopy to individual branches and ground cover. Replay the entire cold watershed in both directions.
5. **Landscape diversity.** Apply the same systems to the tropical coast, glacial basin and dry canyon. Repeat the blind-seed checks.

Inspect motion and profile each milestone before expanding scope. Fluid simulation, dynamic erosion, full-scene reflections and dense high-poly forests are optional. Judge the visible results and their cost.

## Acceptance criteria

The IDs below also identify the [test procedures](testing/index.md#v2-evaluation) and [status rows](acceptance.md#v2-scorecard). Numerical tolerances are new engineering targets. A successful comparison needs the same resolution, view, settings and sampling method on both builds.

### C1 · Continuous control

- Start with the whole globe at 50,000 km. Descend and return without a reset, cut, loading screen, uncommanded stop or pose change at a mode boundary. Observe the continental, orbital, upper atmosphere, cloud, regional, landscape and ground scales at approximately 10,000 km, 400 km, 50 km, 10 km, 1 km, 100 m and 2 m.
- Hand off **one world-space pose** including eye, forward, right, up and field of view. At the same simulation time, switching controllers may move the eye by at most 1 cm. Limit the angular change in each basis axis and vertical field of view to 0.05°. Preserve velocity through takeover, with intentional braking or leveling eased over time. Test touchdown and orbital return even when two draws occur in one callback.
- Walk and run with radial gravity and terrain contact. Keep the resting eye 2.000 m above the actual visible support surface within 1 cm. Prevent penetration between samples at boosted speeds. Ground mesh replacements may correct the eye by at most 12 cm with no visible step. A controller handoff still has the stricter limit above.
- Provide orbit inspection and zoom, smooth six-degree-of-freedom flight, adjustable altitude-dependent speed, roll and optional horizon alignment. Cross the date line, poles and local/global flight boundary in both directions. Pausing freezes the flight path, weather and solar clock. Resuming continues from that state. Focus loss clears held inputs.

### C2 · Destination fidelity

- Separate **Automatic** scenic search from explicit picks. Show a planet-fixed marker, coordinates and surface type before launch. The confirmed surface point and its marker must reproject within one drawing-buffer pixel of the original click in the picking view. A sky click creates no destination. An unavailable selection must not silently launch toward a stale site.
- On traversable ground, land within 5 m along the planet of the confirmed target. Over open water, offer a low pass or hover at 2 m above the water. If proposing another site for safety, show both locations, distance and reason, and let the pilot choose. Never silently move a pick onto sunlit land.
- Retain the selection during the trip. Allow a return visit by seed and coordinates. On replay, reproduce the shoreline, landform, biome and persistent object identities independently of approach direction or cache history.

### W1 · Terrain from orbit to foot level

- Use one versioned definition of terrain, mean water levels and material inputs across globe rendering, local geometry, picking, vegetation and collision. Preserve crests, channels, coastlines and forest boundaries across quality presets. Lower presets may simplify surfaces and draw fewer objects. Animated waves and foam must leave the underlying shoreline, picks, hover height and wet/dry classification stable.
- Refine visible terrain according to projected geometric error, camera angle and relief. Cull outside the frustum and beyond the horizon. Keep a complete lower-detail surface until replacements are ready. Coordinate changes must preserve precision and edge connectivity, including mixed detail levels at face corners.
- On High at 1920 × 1080, target a 95th-percentile ridge silhouette error of at most **2 pixels** against the dense reference. At a fixed pose, a representation change may shift a resolved static shoreline or ridge by at most 2 pixels. Zero through-cracks, duplicate horizons, disappearing land or sustained shimmer during motion. Measure both paths through the current 16–4.2 km blend or any replacement transitions.
- Cross at least 1 km on foot and 100 km in low flight without reaching a local coordinate limit, losing collision or waiting for a new scene. Cover steep ground, sudden reversals and a return through previously evicted terrain. A finite route establishes coverage of that route only.

### W2 · Geography that explains the landscape

- **W2a · Drainage.** For each reference seed, demonstrate two independent catchments, at least one confluence, an elevated lake, a spillway or closed basin, and a river mouth at the ocean. River levels must be non-increasing downstream within 5 cm numerical tolerance. No cycles, dry breaks at tile edges or water climbing over an uncut ridge.
- **W2b · Geographic plausibility.** Generate recognizable continents, island chains, polar ice, mountain belts, valleys, plateaus, canyons, cliffs, beaches and lowlands. Fit channels to valleys and vary width and gradient with drainage and terrain. A lake must occupy a bowl with a consistent rim and spill elevation or a closed basin. The river must meet the receiving sea at its level. Reject artificial offshore banks and raised stretches carrying a river across open sea on a strip of fill. Inspect [both sides of the channel](testing/watersheds.md#watershed-cross-sections) independently of the downstream test.
- **W2c · Water continuity.** For a named catchment, trace the same channel from regional view to the bank. At rest, water levels at fixed probes must agree within 5 cm across a terrain replacement. The visible shore and wet/dry classification must agree outside the antialiased edge. A flooded lake reports water in telemetry and excludes land plants.

Climate follows latitude, height and moisture. On opposite sides of a ridge, let drainage, slope and exposure influence soil, rock, snow and plant cover. Check these relationships in W2b and their visible expression in V3.

### V1 · The first frame, sky and light

**V1a · Sky and exposure**

- Compose the actual startup view with the HUD visible. Separate the lit limb, terminator, cloud masses, readable continents and ocean glint. Leave the focal region clear of controls. Include a cratered moon, varied stars and a faint galactic band whenever exposure and framing permit.
- Use a common sun and exposure response across surfaces, sky, clouds and vegetation. Retain highlight detail through composition, then apply a single display transform. Provide bounded exposure adaptation, manual exposure lock and restrained bloom. Avoid clipped cloud banks, gray blacks, color jumps and daylight stars through the atmosphere.
- Model altitude-dependent molecular and aerosol scattering, absorption, aerial perspective and planetary shadow. Show a continuous black-to-blue sky, warm grazing light, long terrain shadows, blue twilight and a navigable night. Support local dawn, noon and dusk, manual time, pause and accelerated rotation relative to the sun. Handle polar day and night explicitly.

**V1b · Landscape lighting.** Keep near ridges distinct from distant haze in clear air. In shade, indirect light should reveal bark, soil and rock relief. Backlit leaves should transmit light while trunks remain opaque. Contact shadows should anchor roots, pebbles and grass without detached edges, dark halos or flicker as the camera moves.

### V2 · Clouds and water

**V2a · Clouds and shadows**

- Use Clear as a cloud-free control. In Partly cloudy, Overcast and Storm, fly above, into, below and back through the same weather field. Distinguish cloud towers, wisps, gaps, sunlit edges and shaded interiors. Dense whiteout is valid inside an opaque core. Use sunward self-shadowing to reveal cloud shape. The approach and exit must reveal changing depth and parallax without horizontal sampling bands, halos on peaks or trails after a turn.
- Project wind-driven cloud shadows onto both land and water. With the clock frozen, rotating the camera must leave the shadow attached to its receiver. Advancing time must move the cloud, its shadow and its reflection coherently.

**V2b · Water appearance.** Show distant glint, sky and cloud reflections, Fresnel response and depth-dependent color. Reflections should strengthen at grazing angles. Reveal shallow riverbeds, gravel bars and ocean shoals. Sediment and bank wear should follow the channel. Inspect the transition from river to sea and the waterline against wet ground.

**V2c · Water motion.** A viewer should recognize all three water types in motion with labels hidden.

- **Ocean.** Directional swell changes the near silhouette. Local whitecaps form on crests and breakers leave foam along the shoals and beach.
- **River.** Carry foam downstream around bends and past rocks. Vary speed between pools and rapids. Let the current meet incoming surf at the mouth.
- **Lake.** Contrast sheltered ripples with wind-exposed stretches. Where the lake drains, show flow into the outlet.

Anchor wave phase and foam sources to the world while allowing crests and foam to travel. Reject synchronized stripes, tiled foam and phase resets at terrain boundaries. Retain the existing ripple continuity check.

### V3 · Landforms and foreground

Distinguish temperate forest, tropical forest, grassland, desert, alpine, tundra, snow and ice, and coast without labels. At 2 m, 100 m and 1 km, move past a forest edge, a sunlit ridge and a desert basin. Color alone is insufficient.

- **V3a · Landforms.** Show rolling hills, forested ridges, alpine meadows, snowy peaks, glacial cirques and U-shaped valleys, cliffs with rockfall below, coastal headlands, canyons and dunes. The shapes should read in silhouette and under changing light. Exposed strata, scree and snow deposition should follow the relief.
- **V3b · Surfaces.** Combine color, roughness and fine relief in physically based materials. Under the same light, wet pebbles should reflect differently from dry ones. Distinguish gravel, mud, sand, moss, leaf litter, layered bedrock, patchy and packed snow, and exposed ice where each occurs. Reject visible texture grids, sliding detail and persistent shimmer.
- **V3c · Vegetation.** Show pine and spruce on cool slopes, mixed broadleaf and conifer stands in temperate valleys, and palms and dense broadleaf canopy on warm coasts. Vary age, height, crown, trunk, branching, gaps and deadfall within a stand. Place reeds at wet margins, short and tall grasses, shrubs and alpine flowers in suitable clearings, wind-shaped trees on exposed slopes and sparse cover on tundra.

At orbital scale preserve canopy coverage and clearings. As trees resolve, retain their seeded positions, heights and crown shapes through changes in detail. At 2 m show roots in contact with the slope, species-specific branches and understory responding to light and wind. Reject floating or submerged roots, repeated cone silhouettes, a moving forest edge or entire bands of objects appearing together.

### E1 · Direction and usability

- Keep the flight view dominant. Expose primary actions directly and secondary controls in a collapsible panel. Show mode, seed, altitude with datum, velocity, coordinates, local solar time, biome and air density. Hide all noncritical overlays including selection text with **H**. Preserve keyboard focus and access to controls on a 320 × 400 viewport.
- Retain drag, wheel, WASD/arrows, Space/Ctrl, Shift, Q/E, Tab, O, H, F, P, R, C and Esc with an accurate in-app reference. Make weather, cloud amount, wind, waves, terrain detail, vegetation, quality, FOV, exposure and time controls visibly effective. Label material detail separately from geometric detail.
- Direct a 90–120 second live tour. Reveal the planet, skim the limb at sunrise, approach a continent, enter atmosphere and clouds, cross a ridge and forested valley, skim the sea, watch sunset from the ground and pull back to planet and moon. Let movement carry through intermediate camera knots. Avoid stopping at every keyframe.
- Allow immediate takeover anywhere, including regional transfers. Preserve the camera, light and weather on the first manual frame. Ease back to user settings or offer explicit restoration. Do not silently replace missing shots with a duplicate scene on a new seed.

### P1 · Responsiveness and performance

At a fixed **1920 × 1080 drawing buffer**, retain the following engineering targets. Evaluate Apple Silicon explicitly. Results belong to a device, browser, preset and route.

| Preset | Target hardware | Goal |
|---|---|---|
| Low | Integrated graphics | 60 displayed FPS |
| Medium | Modern mid-range GPU | 60 displayed FPS |
| High | Modern dedicated GPU | 60 displayed FPS |
| Ultra | Report the device | Maximum fidelity, report measured cost |

Measure launch latency, full-route pacing and worst transition gaps independently. Offer adaptive resolution in normal play. Use different thresholds for increasing and decreasing resolution to avoid oscillation. Report actual resolution and quality changes. Disable automatic scaling for fixed-buffer comparisons. Diagnostics should separate render cadence, GPU time when available, draw calls, triangles, live terrain, instances and measured memory. [Native procedure](testing/performance.md#native-performance).

Spend detail according to projected size. Prioritize ridges, cliffs and shorelines, stagger vegetation transitions and bound near-wave geometry, foliage, shadow casters and streaming work per frame. Profile dense stands and breaking surf separately. If using clustered sprites, measure overdraw. Generate shared textures, detail normals and any sprites procedurally.

### P2 · Reliability and reproducibility

- Keep bounded working sets, cancellable generation and explicit resource ownership. No stale terrain or objects after reseed, reset or worker failure. No recurring browser, shader or graphics errors. Recover visibly from context loss. A clearly offered reload is acceptable.
- Keep generation, simulation, camera, streaming, rendering, UI and measurements independently testable. Centralize shared units and constants. Test coordinate transforms, sampling, edge topology, water, collision, camera continuity and resource lifetimes. A new algorithm must run in the real renderer before it earns credit.
- Keep the demo runnable after each milestone. Launch, inspect the relevant scenes and motion, profile, correct defects and repeat before expanding scope. Deliver source, launch instructions, architecture and mathematical notes, measurements with environment, matched images and motion evidence, completion matrix and known limitations. Record significant approximations and failed checks.

## How to judge a build

Use the [evaluation protocol](testing/index.md#v2-evaluation). Report a result per ID, including each lettered check. Mark **Pass** only when every applicable check has supporting evidence, **Fail** for a reproduced violation, **Partial** for demonstrated subsets with missing work and **Unverified** for missing evidence. A failed check fails its parent. A parent passes only when all applicable checks pass. State missing features explicitly. Report P1 separately per hardware tier. Never convert unavailable hardware into a measured failure or a pass.

A build with a broken round trip, a camera cut, a displaced destination, a visible terrain seam or runaway resource growth cannot pass the exploration benchmark. Visual comparisons and performance results remain useful independently. Do not average away a failed requirement. When comparing agents, use the same starting commit, tools, time budget, evaluation machine and test routes. Report elapsed work time, changed behavior, regressions and remaining gaps. Commit counts and evidence volume earn no credit.
