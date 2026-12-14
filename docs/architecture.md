# Aster architecture

Aster is a static WebGL 2 application. Its Node process serves files over loopback for local use; no game state is stored on the server and the browser has no third-party runtime dependency.

## Rendering

- **Space:** A single full-screen triangle generates camera rays. The analytic surface intersection provides continental color, ocean reflection and day/night lighting. A second analytic sphere provides the moon, with procedural crater color. Ray samples approximate atmospheric scattering and a separate pass draws a volumetric cloud shell. Named shader includes are expanded from local files before compilation.
- **Surface:** At the selected destination, 21 nested spherical grid rings add actual relief and sea-level geometry. Adjacent rings reuse the same even border positions and index only the endpoints of coarse edges to avoid T-junctions. Rings outside a conservative horizon are culled. At low-flight altitude the stack can be rebuilt in the background around a new reference and swapped with the old mesh while preserving world camera position. This is not yet a full spatially adaptive quadtree. Mesh positions are offset from a double-precision CPU reference point before upload; drawing uses tangent-frame camera coordinates and logarithmic depth.
- **Shared appearance:** Far and near shaders use the same seeded planet-scale biome palette and cloud-density function. The cloud pass ray-marches into a preset-scaled buffer, reading scene depth to limit integration in front of geometry. Cloud radiance and extinction are then composited with the full-sized scene. Local details are filtered by the projected pixel footprint. Shaded water uses animated normals rather than displaced waves. The far-to-near color blend is gradual; the hardware continuity target remains open.
- **Surface objects:** Seeded cells scatter conifers, broadleaf trees, grass tufts and stones according to climate, height and slope. Generation places each root using the rendered mesh triangle, not a different analytic height. A single procedural mesh per kind is drawn with instance transforms and wind bending; beyond the useful range the instance is clipped/faded. Instances stream around the viewpoint using planet-fixed latitude rows and cyclic longitude cells. A terrain rebase retains cell identity, reprojects roots onto the new mesh and installs those instances before the first draw. Fine-scale differences in mesh height and generation latency can still affect the transition.
- **Near-surface shadows:** Trees and stones render into a local 512 × 512 orthographic depth map aligned to the sun. Land shading samples four neighboring depths; the effect fades at the map boundary, at very low sun elevations and above 123 m. The map is reused until its snapped origin, quantized sun direction, density, preset or instance data changes. It does not simulate terrain self-shadowing, grass shadows or canopy motion in the shadow pass.

## Ground texture

The terrain color shader samples seeded 3D land texture at 512, 32, 4 and 0.25 m cell sizes. The CPU splits the world-space eye into integer 8192 m blocks and a small offset. GLSL adds the block only to each layer's integer lattice index; fractional interpolation uses the offset plus fragment position relative to the eye. This avoids applying fine detail to single-precision coordinates on the scale of the planet and avoids tying the texture to a landing frame. Each band fades as a screen pixel spans more of its cell and is skipped when fully out of range. The Terrain texture slider changes material strength only. It does not change vertex displacement, collision, shoreline or water waves. Mesh transitions can still reveal changes in geometry or lighting.

## Atmospheric light

Orbit and terrain share one analytic air column. Cells along each view ray accumulate molecular (8 km scale height) and aerosol (1.35 km) optical depth; the GLSL shader applies view-path extinction and adds light weighted by the Rayleigh and forward-biased aerosol phase functions. Solar attenuation uses a bounded air-mass approximation rather than a second full march. Rays in the terrain pass stop at the drawn fragment. The orbital pass stops at the reference sphere, or continues through the full shell for unobstructed sky. Sample positions favor the low end of steep rays. Both passes tone-map after applying the air column, and the sky no longer fades according to terrain LOD. The small night-side fill, ambient sky, clouds and solar disk are artistic approximations. The model omits ozone absorption, accurate solar refraction and multiple scattering; see [Bruneton and Neyret's full model](https://diglib.eg.org/items/0af15b7c-795a-4cca-97d3-4cc9b99126e4) for a more complete treatment.

## Inland water

A seed selects one elevated inland site and defines a fixed tangent basis and an irregular basin. The mesh models a sloping basin bed but clips its visible/collision surface to the lake level inside the flooded region, as it does for the sea at zero elevation. A signed shoreline attribute interpolates between land and water with the mesh. The distant analytic shader uses the same basin footprint and an elevated sphere intersection. Vegetation does not spawn inside the flooded area. A seeded tributary uses the same fixed coordinates. Its width varies along a curved centerline, the water level rises upstream, and the bed merges into the lake basin. The regional shader refines the projected surface at the local channel height. Coarse triangles can underresolve banks. This is a deliberately bounded scenic catchment, not a drainage simulation, swimming or a river network.

## Mountain terrain and solar controls

Continental height gates a seeded highland relief band. Anisotropic noise and finer gullies sharpen ridges without affecting the low-elevation coastline; central differences at fixed world-space offsets approximate smooth normals for mountain lighting. The destination picker scores several southward samples around inland ledges for views with rising terrain and tests the immediate landing slope. Local Light solves the sun-elevation equation in the current day model for sunrise and sunset, using about 2.6° elevation, and handles locations without that crossing. Solar noon uses the same fixed solar declination.

## Camera and tour

Coordinate arithmetic uses meters on the CPU and normalized radius only in the orbital pass. The 50-second round trip uses an eased interpolation in log-altitude space. Local movement uses the rendered mesh triangle for eye clearance. At a terrain swap, the old world eye position determines a temporary height correction; it eases out during approach, cannot put the eye below its 2 m floor, and clears on touchdown. The swap also decomposes the old world view into yaw, pitch and roll in the replacement tangent frame. The first draw keeps the view basis instead of inheriting a different radial up; this does not remove all mesh or lighting changes. Above 23 km, the manual camera advances on a sphere carrying its tangent heading, then rebuilds a local landing frame when returning below 18 km.

## Quality and instrumentation

The presets adjust framebuffer density with bounded dimensions and vary cloud/atmosphere sample counts. The overlay displays render-call cadence and draw submissions. It labels separately sampled GPU elapsed time if non-disjoint WebGL timer queries are supported. Neither represents browser-presented FPS. See [the verification method](test-method.md) and [acceptance tracker](acceptance.md) for what has actually been checked.

The cinematic controller uses a separate 116-second timeline over the same renderer. It interpolates globe directions, altitude in log space, local metre-scale tracks and short-path headings. The mountain, forest and coastal reference frames change only during high-altitude transfers where the analytic planet is the only terrain pass. The route animates solar time and cloud cover without changing the user settings. On interruption it keeps the world-space camera pose and releases to local or orbital control; lighting/weather resume the user controls. The original single-coast trajectory remains a reference fixture.

## Terrain handoff

The local mesh fades in from 16 km to 4.2 km. During this blend only, a depth-only draw resolves its nearest surface first. The color draw uses equality against that depth and does not change it. This keeps the local terrain as one layer when it blends over the orbital pass; rear triangles no longer add their own color to the same pixel. The opaque ground route still draws once. Cloud clipping and prop testing keep the resolved mesh depth. The mean-radius analytic globe and relief mesh still have different geometry, so there is no general claim of congruent silhouettes. The debug overlay distinguishes submitted draw calls and triangles (including prepass work) from unique terrain rings.

## Graphics-context lifecycle

A WebGL context-loss event cancels flight, cinematic, navigation and idle updates and blocks further drawing. The interface preserves the last simulated position, marks the frame as lost, and offers a reload to allocate a fresh context. The app does not attempt to reuse invalidated GPU resources or resume the interrupted flight automatically.


### Cloud bank structure

The cloud layer computes horizontal cells in planet-fixed coordinates and derives a base and top height from each cell. A second, finer field shapes its edge. Rays originating in the layer spend more of the existing sample budget close to the camera. The shell still bounds the volume; surface clipping and the transparent inner gap are unchanged. This is a fixed-budget single-scattering approximation, not a meteorological simulation or a claim that deep overcast has visible structure.
