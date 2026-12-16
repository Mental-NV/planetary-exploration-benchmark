# Acceptance tracker (work in progress)

Implemented means the feature runs. It is not a visual or performance sign-off.

| Goal | Status | Evidence / open work |
|---|---|---|
| Offline local launch and static source | Verified | Node static server; no runtime npm packages or external requests. |
| Seed and regeneration | Verified | Node determinism checks and browser controls smoke. |
| Continuous 50,000 km → 2 m → 50,000 km | Functional, visual review open | [One no-reset run](unbroken-exploration.md) linked actual descent, three normal walking terrain swaps at 2 m, and the return to 50,000 km in one tab. Earlier runs captured seven waypoint images. A depth prepass removes the captured duplicate band at tested transition poses. The callback log measures coverage through the terrain blend, including gaps that cross its boundaries. An offline 71-frame sequence samples both directions, and matched pass isolation identifies the remaining pale arc at two Clear poses as a coastline. Live motion smoothness and other material transitions still need verification. |
| Terrain consistency, dynamic LOD, no cracks/jitter | Partial | Shared deterministic continental elevation, local stitched curved rings, tested edge and collision math. Low-flight terrain rebases asynchronously around the camera; three paused poses preserve world position and viewing orientation across a swap. A normal-input moving swap, 2 m landing and lift-off pass against the rendered mesh. No full adaptive quadtree or visual sign-off for moving transitions. |
| Convincing outer space | Partial | Starfield, galactic haze, lit planet and analytic moon; daylight fades decorative stars at low altitude while night and deep-space controls remain unchanged. See the [paired sky views](preview-daylight-stars.jpg). Composition and glare still need refinement. |
| Physical atmosphere, dynamic sun and time | Partial | Both passes integrate fitted Rayleigh and forward aerosol scattering and extinction. No ozone, refraction or multiple scattering; no complete visual sign-off. |
| Weather and volumetric clouds | Partial | A 3D cloud shell is ray-marched with wind and approximate self-shadowing. Clear/storm differences verified at four altitudes. The cloud pass samples scene depth at a reduced resolution, clips against terrain, and skips the clear interior without dropping the far cloud segment. A measured inner-tangent discontinuity was corrected. The [cloud bank comparison](preview-cloud-banks.jpg) shows a seeded cloud base with more visible variation at two fixed ocean poses. High/Ultra add wind-advected lighting variation in the near storm interior without changing opacity. The [paired Storm views](preview-storm-light.jpg) were captured at three inside-bank positions and three outside/edge checks. This is incremental visual polish, not sign-off on motion or cloud realism. |
| Animated oceans and shorelines | Partial | Fixed-pose sea frame differences verified, depth color, specular/Fresnel and approximate foam. Need coast capture, cloud reflection and cross-scale verification. |
| Geographic coherence, distinct biomes and surface detail | Partial | Eight candidate land biomes and seeded instanced trees, grass and rocks. Forest, desert and coast are browser-verified, and planet-fixed prop cells retain their seeds across terrain patches and are drawn on the first frame after a moving swap. Root placement follows the new mesh; no visual continuity sign-off yet. One seeded lake and tributary are supported. Land shading adds globe-fixed texture layers across terrain frames. Drainage networks, live texture continuity and full local terrain variety remain open. |
| Mountain range, sunrise and sunset | Functional, visual review open | A selectable mountain viewpoint uses generated ridges; Sunrise, Solar noon and Sunset use the current location. Chromium captures the same geometry in all three light conditions. Steeper faces use slope-weighted exposed bedrock with fractured layers that fade by pixel footprint and altitude. [Matched comparisons](preview-mountain-bedrock.jpg) cover 2 m, 80 m, and 6.7 km; tested lowland, ocean, and above-blend controls are unchanged. The normal Mountain range descent still reached 2 m. Visual continuity and frame cost are not signed off. |
| Inland water | Partial | Select Lake shore in the destination menu. A seeded elevated basin is visible at 26 km and near its shore; a moving terrain swap preserves a tested water level to within 5 cm. The tested east-shore transect moved about 22 m across the swap; untested shorelines and coarse sampling still need work. River valley adds a shaped channel connecting upstream terrain to the lake; headless Chromium checks dry banks and the same wet center point across a terrain swap. |
| Orbital, free flight and ground navigation | Partial | Orbit interaction, automated landing, actual browser walking/lift/lower. Orbit landing site selection and manual great-circle flight above 23 km work. Local patches are rebuilt on reentry below 18 km. Low flight streams at a shorter radius near the terrain. Normal-key tests crossed fresh terrain boundaries at 8, 12 and 22 m, preserved the world eye on the swap, then landed at 2 m. [Grounded walking](walking-streaming.md) builds the next terrain rings off the main thread and streams through successive terrain frames on tested routes. The camera remains 2 m above the active mesh; swaps with more than 12 cm of floor disagreement are deferred. Unlimited ground range and visible continuity are unverified. |
| Cinematic 90–120 s with interruption | Functional, visual review open | The 116-second route includes 12 compositions on Aster, shown in the [cinematic contact sheet](preview-cinematic-tour.jpg). Region swaps occur above the mesh blend. Fixed-time Esc checks preserve pose across orbital, near-surface and regional transfer phases. Cloud detail and live visual smoothness still need work. |
| Collapsible controls and rendering settings | Partial | Seed, flight, solar control, fullscreen and HUD hiding. Weather/quality, cloud density, wind, waves, FOV, exposure, vegetation density and local solar/air-density/velocity telemetry are available. The flight console collapses, scrolls within short viewports and has an in-app keyboard reference. Tested at desktop and three smaller viewport sizes; actual mobile hardware remains untested. Terrain texture strength is user-adjustable; procedural layers fade based on projected pixel size. This does not adapt mesh geometry. |
| Extended stability | Partial, short soak passed | [Six same-tab cycles on M29](stability-check.md) (391.34 s) with real flights, moving rebases, resizing, weather/preset changes and reseeds. Settled app-issued buffer and texture bytes and handle counts matched after each cycle; driver and browser memory are unmeasured. [Automated ascent releases local resources](unbroken-exploration.md), returning to the initial tracked allocation counts on the no-reset route. An intentionally lost context freezes the camera and reload restores a rendered orbit. |
| Hardware and preset performance | Unverified | Headless Chromium ANGLE/SwiftShader verifies behavior, not hardware. A cloud Node benchmark verifies that per-site terrain sample reuse reduces CPU mesh construction time without changing produced buffers. The [native QA procedure](native-performance.md) now isolates flight and moving ground swaps at both preset scaling and a fixed 1920 × 1080 buffer. The flight trace separates Descend click-to-first-motion draw submission from moving flight cadence. Hardware presentation measurements remain open. |
| Near-surface lighting and shadows | Partial | Trees and rocks cast local shadows onto terrain. Paired Chromium captures verify the shadow contribution independently of prop visibility. Terrain self-shadowing and long-distance shadows remain open. |

## Viewpoint evidence coverage

The [14-view gallery and review](viewpoint-review.md) records all requested viewpoints on one seed and build, including separate deep-space and orbital compositions. These are fixed browser poses, not frames from a continuous flight. All rendered and were visually reviewed; clouds, terrain detail and lighting still have visible quality gaps.

The [early orbit](preview-orbit.jpg) and [surface](preview-surface.jpg) shots are historical diagnostics.

[Surface and tour preview](preview-biomes-tour.jpg): diagnostic browser captures of three selectable biomes and the offshore cinematic phase.

[Streaming and biome captures](preview-streaming.jpg): procedural props follow the camera within the current terrain frame.

[Near-ground shadows, off and on](preview-ground-shadows.jpg): same camera, geometry and sun angle; only the shadow pass changes.

[Inland lake preview](preview-inland-water.jpg): lake at regional altitude, close to the shore and after rebasing, with a dry control.

[Mountain range at sunrise, noon and sunset](preview-mountain-light.jpg): the same fixed camera in Chromium.

[River valley preview](preview-river.jpg): seeded lake and tributary from the regional pass and the near-ground mesh.

[Atmosphere before/after](preview-atmosphere.jpg) and [diagnostic uncut-flight frames](preview-atmosphere-flight.jpg): the current Clear flight returned to orbit, but the sparse software recording prevents visual sign-off; that historical clip also revealed a doubled horizon, since fixed at the tested poses.

[Terrain handoff before and after](preview-handoff.jpg): the same descent cameras at 13, 10 and 8 km.

[Responsive flight console](preview-flight-console.jpg): normal application controls in four Chromium viewport sizes.

[Terrain texture comparison](preview-terrain-texture.jpg): same forest, desert and highland-slope cameras, previous build, full texture, and texture off.

[Native-resolution QA procedure](native-performance.md): an opt-in test fixes the actual WebGL drawing buffer at 1920×1080 without changing its quality preset. Software Chromium completed the 2 m landing and return at that buffer size. It does not establish smoothness or native hardware FPS.
