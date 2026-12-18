# Aster architecture

Aster runs in a desktop browser with WebGL 2. Node serves static files on loopback. All scene generation, simulation and rendering happen in the browser. The [specification](benchmark.md) describes the target and the [scorecard](acceptance.md) records current limitations.

## World and terrain

[World generation](../src/world.js) hashes a seed and samples 3D noise on a sphere of radius 6,371 km. Sampling directions avoids a longitude seam. CPU and shader code share the continental elevation model. The [local relief function](../src/landing.js) adds ridges, valleys and finer displacement. Temperature, moisture and elevation determine biome and planting decisions.

The [orbital shader](../src/orbit.glsl) intersects camera rays with the mean-radius sphere and a procedural moon. The [ground renderer](../src/ground.js) builds 21 nested curved grids around a landing site. Adjacent levels have a 2:1 spacing ratio. Reused samples and remapped edge indices prevent T-junctions. A conservative horizon test culls distant rings. Double-precision CPU origins, camera-relative GPU coordinates and logarithmic depth preserve local precision.

The mesh fades in from 16 km to 4.2 km. A depth prepass during the blend restricts color to the nearest triangles. The analytic and displaced silhouettes can still disagree. Each ring spans 16 cells, so at 8 km along a grid axis the spacing is about 1 km. Fine material shading cannot restore missing ridges.

[Inland water](../src/inland-water.js) defines one irregular elevated lake and a curved tributary in a planet-fixed frame. The mesh clips the bed to the water level and interpolates a signed shoreline. The regional shader refines intersections at the local water elevation. Ocean waves change normals. The CPU reduces wave phases around the eye to keep ripples fixed across terrain swaps.

## Flight and streaming

[Flight control](../src/main.js) interpolates log altitude for a 27-second descent and 23-second ascent. High-orbit launches defer terrain preparation until the first moving draw and wait at 18 km if it runs late. Automatic ascent releases local terrain and vegetation on return. Manual flight moves along great circles above 23 km and rebuilds a local frame below 18 km.

Walking requests a new terrain frame after 32 m of horizontal motion. A worker builds rings and vegetation, with idle-slice generation as fallback. The main thread stages uploads and tests clearance against the candidate triangles before committing. Walking keeps 2 m of clearance and rejects floor changes over 12 cm. Flight rejects a swap below the clearance floor and eases corrections at up to 2 m/s. Successful swaps re-express the previous viewing basis in the new frame.

The [cinematic director](../src/tour.js) interpolates global directions and local tracks over 116 seconds. Regional changes occur above the mesh blend. The tour animates sunlight and weather while using the same renderer as manual flight.

## Light and surface detail

- [Atmosphere](../src/atmosphere.glsl) integrates Rayleigh and aerosol scattering with scale heights of 8 km and 1.35 km. Solar attenuation uses a bounded air-mass approximation. The model omits ozone, refraction and multiple scattering. Local sunrise and sunset controls solve for a sun elevation near 2.6°.
- [Clouds](../src/cloud-volume.glsl) use a wind-driven density field and a reduced-resolution march clipped to scene depth. The [compositor](../src/cloud-compositor.js) estimates radiance from tone-mapped RGBA8 before combining cloud light and extinction.
- [Ground materials](../src/ground.glsl) use 512, 32, 4 and 0.25 m noise layers. Splitting the eye into 8,192 m blocks and small offsets stabilizes texture coordinates. Projected pixel size controls fading. The terrain texture slider leaves geometry and collision unchanged.
- [Vegetation and stones](../src/surface-props.js) use planet-fixed cells. Each terrain swap preserves cell identity and reprojects roots onto rendered triangles. The [instance renderer](../src/props-renderer.js) batches by location and density. Nearby trees and stones cast shadows through a 512 × 512 depth map.

## Diagnostics and recovery

Quality presets control buffer density and sampling. The overlay distinguishes render-call intervals from GPU timer queries. Display performance requires [separate measurements](test-method.md#native-performance). Context loss stops updates and offers a reload to recreate resources.

## Proposed changes

1. **Camera and selection.** Carry one world-space pose, velocity and clock through all controllers. The approach faces local north while manual yaw starts at π. Returning to orbit also discards the site elevation abruptly. Preserve the complete basis even at the poles. Reserve the 115 km search rings in `landingPoint` for Automatic. Keep explicit hits and resolve water height before approach.
2. **Terrain.** Compare selectively denser, world-aligned rings with a balanced cube-sphere quadtree using the [patch prototype](../src/patch.js). Compare ridge error, edge motion, peak bytes and upload latency on identical routes. For the quadtree trial, estimate pixel error as `focalLengthPixels × geometricErrorMetres / nearestPositiveDepthMetres`. Refine above 2 px and coarsen below 1 px. Keep parents until children and stitched edges are ready. Morph collision and root placement with the visible mesh.
3. **Geography.** Resolve watershed outlets and flow accumulation before carving local channels. Share levels, flow and channel IDs across tile edges. Use drainage and exposure to drive moisture, sediment and vegetation.
4. **Lighting and motion.** Test linear HDR composition with one display transform and a lower-precision fallback. Add terrain and cloud shadows, reflected sky light and depth-aware cloud filtering. Reject stale history on disocclusion, resize or reseed. Anchor foam and plant motion to planet coordinates.
