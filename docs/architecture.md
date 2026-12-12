# Aster architecture

Aster is a static WebGL 2 application. Its Node process serves files over loopback for local use; no game state is stored on the server and the browser has no third-party runtime dependency.

## Rendering

- **Space:** A single full-screen triangle generates camera rays. The analytic surface intersection provides continental color, ocean reflection and day/night lighting. A second analytic sphere provides the moon, with procedural crater color. Ray samples approximate altitude-dependent atmospheric scattering and a volumetric cloud shell. Named shader includes are expanded from local files before compilation.
- **Surface:** At the selected destination, 21 nested spherical grid rings add actual relief and sea-level geometry. Adjacent rings reuse the same even border positions and index only the endpoints of coarse edges to avoid T-junctions. Rings outside a conservative horizon are culled. At low-flight altitude the stack can be rebuilt in the background around a new reference and swapped with the old mesh while preserving world camera position. This is not yet a full spatially adaptive quadtree. Mesh positions are offset from a double-precision CPU reference point before upload; drawing uses tangent-frame camera coordinates and logarithmic depth.
- **Shared appearance:** Far and near shaders use the same seeded planet-scale biome palette and cloud-density function. The cloud pass ray-marches into a preset-scaled buffer, reading scene depth to limit integration in front of geometry. Cloud radiance and extinction are then composited with the full-sized scene. Local details are filtered by the projected pixel footprint. Shaded water uses animated normals rather than displaced waves. The far-to-near color blend is gradual; the hardware continuity target remains open.
- **Surface objects:** Seeded cells scatter conifers, broadleaf trees, grass tufts and stones according to climate, height and slope. Generation places each root using the rendered mesh triangle, not a different analytic height. A single procedural mesh per kind is drawn with instance transforms and wind bending; beyond the useful range the instance is clipped/faded. Instances stream around the viewpoint using stable seeded cell identities inside the current terrain frame. Placement is not yet anchored across terrain rebases.

## Camera and tour

Coordinate arithmetic uses meters on the CPU and normalized radius only in the orbital pass. The 50-second round trip uses an eased interpolation in log-altitude space. At the landing site, manual movement uses the same triangle interpolation for the eye's vertical clearance. Above 23 km, the manual camera advances on a sphere carrying its tangent heading, then rebuilds a local landing frame when returning below 18 km. The cinematic tour uses a separate 104-second deterministic keyframe track with a seeded nearby coastal transect. It interpolates altitude and look direction inside the same renderer; Esc returns control. Its own check exercises actual tour buttons and selected fixed-time views separately.

## Quality and instrumentation

The presets adjust framebuffer density with bounded dimensions and vary cloud/atmosphere sample counts. The overlay displays render-call cadence and draw submissions. It labels separately sampled GPU elapsed time if non-disjoint WebGL timer queries are supported. Neither represents browser-presented FPS. See [the verification method](test-method.md) and [acceptance tracker](acceptance.md) for what has actually been checked.
