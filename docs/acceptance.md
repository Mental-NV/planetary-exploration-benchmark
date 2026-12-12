# Acceptance tracker (work in progress)

Implemented means the feature runs. It is not a visual or performance sign-off.

| Goal | Status | Evidence / open work |
|---|---|---|
| Offline local launch and static source | Verified | Node static server; no runtime npm packages or external requests. |
| Seed and regeneration | Verified | Node determinism checks and browser controls smoke. |
| Continuous 50,000 km → 2 m → 50,000 km | Functional, visual review open | Actual real-time browser controls passed; seven waypoint images per run. Visual material and atmosphere blend still obvious in some frames. |
| Terrain consistency, dynamic LOD, no cracks/jitter | Partial | Shared deterministic continental elevation, local stitched curved rings, tested edge and collision math. Low-flight terrain rebases asynchronously around the camera; a paused browser probe preserves position across one commit. No full adaptive quadtree or quantitative moving jitter/seam pass. |
| Convincing outer space | Partial | Starfield, galactic haze, lit planet and analytic moon; composition, exposure adaptation and glare need refinement. |
| Physical atmosphere, dynamic sun and time | Partial | Ray-sampled orbital haze, low-altitude gradient and sun angle changes across both passes; not a validated Rayleigh/Mie/absorption model. |
| Weather and volumetric clouds | Partial | A 3D cloud shell is ray-marched with wind and approximate self-shadowing. Clear/storm differences verified at four altitudes. The cloud pass samples scene depth at a reduced resolution and clips against near terrain; thick weather remains too uniform. |
| Animated oceans and shorelines | Partial | Fixed-pose sea frame differences verified, depth color, specular/Fresnel and approximate foam. Need coast capture, cloud reflection and cross-scale verification. |
| Geographic coherence, distinct biomes and surface detail | Partial | Eight candidate land biomes and seeded instanced trees, grass and rocks. Forest, desert and coast are browser-verified, and props follow the camera within each terrain site; instance placement changes when the terrain reference moves. Rivers/lakes and full local variety remain open. |
| Orbital, free flight and ground navigation | Partial | Orbit interaction, automated landing, actual browser walking/lift/lower; local bounds. Orbit landing site selection and manual great-circle flight above 23 km work. Local patches are rebuilt on reentry below 18 km. Low flight at 30 m and above can stream terrain past a landing area; walking and ultra-low flight remain bounded. |
| Cinematic 90–120 s with interruption | Functional, visual review open | A 104-second coastal track with fixed views and Esc interruption. The current route does not cover every requested composition. |
| Collapsible controls and rendering settings | Partial | Seed, flight, solar control, fullscreen and HUD hiding. Weather/quality, cloud density, wind, waves, FOV, exposure, vegetation density and local solar/air-density/velocity telemetry are available. The final overlay interaction and adaptive terrain detail controls still need review. |
| Hardware and preset performance, extended stability | Unverified | Headless Chromium ANGLE/SwiftShader verifies behavior, not hardware. Required 1920 × 1080 measurements remain. Live WebGL object counts stayed stable in a six-seed reconstruction smoke; this is not an extended run or process-memory proof. |

## Viewpoint evidence coverage

Early flight evidence is diagnostic, not final beauty shots. Deep space, orbit, atmospheric descent, regional, approach, ground and ocean are represented. Early clear/storm above/inside/below screenshots exist, but need visual refinement. Forest, desert and coastline have diagnostic views. Mountain range, sunrise, sunset and other scenes still need final visual acceptance. See the first [orbit](preview-orbit.jpg) and [surface](preview-surface.jpg) captures.

[Surface and tour preview](preview-biomes-tour.jpg): diagnostic browser captures of three selectable biomes and the offshore cinematic phase.

[Streaming and biome captures](preview-streaming.jpg): procedural props follow the camera within the current terrain frame.
