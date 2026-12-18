# Aster architecture

Aster runs in a desktop browser with WebGL 2. Node serves static files on loopback. All scene generation, simulation and rendering happen in the browser. The [specification](benchmark.md) describes the target and the [scorecard](acceptance.md) records current limitations.

## World and terrain

[World generation](../src/world.js) hashes a seed and samples 3D noise on a sphere of radius 6,371 km. Sampling directions avoids a longitude seam. CPU and shader code share the continental elevation model. The [local relief function](../src/landing.js) adds ridges, valleys and finer displacement. Temperature, moisture and elevation determine biome and planting decisions.

The [orbital shader](../src/orbit.glsl) intersects camera rays with the mean-radius sphere and a procedural moon. The [ground renderer](../src/ground.js) builds 21 nested curved grids around a landing site. Adjacent levels have a 2:1 spacing ratio. Reused samples and remapped edge indices prevent T-junctions. A conservative horizon test culls distant rings. Double-precision CPU origins, camera-relative GPU coordinates and logarithmic depth preserve local precision.

The mesh fades in from 16 km to 4.2 km. A depth prepass during the blend restricts color to the nearest triangles. The analytic and displaced silhouettes can still disagree. Low uses 16 cells per ring axis. Medium through Ultra keep the first 32 m and [subdivide the outer rings](../src/refinement.js). Each cell compares its center height to both diagonal interpolants. The High tolerance starts at 1.3 m per kilometre of horizontal range, with extra subdivision near shorelines. This estimates projected error at a nominal focal length and viewing distance. It does not account for the actual viewing angle. Fixed dyadic partitions across ring borders and triangle fans around hanging vertices maintain connectivity. Frustum tests reject groups of leaves. Collision and root placement query the same index buffer through a flat quadtree. Changing quality takes effect on the next terrain build.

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

1. **Camera and selection.** The [approach pose](../src/flight.js) now matches local manual control and the site elevation fades on return. Explicit picks bypass the scenic search. Check velocity and full input continuity along long routes.
2. **Terrain.** Measure mesh motion and upload latency along identical routes. Include camera-dependent refinement and morphing of collision and roots where replacement causes visible motion.
3. **Geography.** Resolve watershed outlets and flow accumulation before carving local channels. Share levels, flow and channel IDs across tile edges. Use drainage and exposure to drive moisture, sediment and vegetation.
4. **Lighting and motion.** Test linear HDR composition with one display transform and a lower-precision fallback. Add terrain and cloud shadows, reflected sky light and depth-aware cloud filtering. Reject stale history on disocclusion, resize or reseed. Anchor foam and plant motion to planet coordinates.
