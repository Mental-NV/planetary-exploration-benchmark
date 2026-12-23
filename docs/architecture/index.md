# Aster architecture

Aster runs in a desktop browser with WebGL 2. Node serves static files on loopback. All scene generation, simulation and rendering happen in the browser. The [specification](../benchmark.md) describes the target and the [scorecard](../acceptance.md) records current limitations.

## Topics

- [Terrain, streaming and ground materials](terrain.md)
- [Drainage, shores and waves](water.md)
- [Navigation and tour](navigation.md)
- [Sky, clouds and lighting](atmosphere.md)
- [Vegetation and object placement](vegetation.md)

## Where to start in the code

| Concern | Source | First check |
|---|---|---|
| Flight and targets | [Controller](../../src/main.js), [input](../../src/flight-controls.js), [navigation](../../src/navigation.js), [site selection](../../src/destinations.js) | [Flight integration](../../test/flight-controller.test.js) |
| Terrain | [Patches](../../src/patch.js), [replacement](../../src/terrain-transition.js), [streaming](../../src/ground.js) | [Patch geometry](../../test/patch.test.js) |
| Inland water | [Generator](../../src/inland-water.js), [drainage shader](../../src/drainage.glsl), [outlet](../../src/outlet.glsl) | [Catchments](../../test/inland-water.test.js) |
| Materials and sky | [Shader assembly](../../src/shaders.js), [orbital pass](../../src/orbit.glsl), [ground pass](../../src/ground.glsl), [cloud compositor](../../src/cloud-compositor.js) | [Shader includes](../../test/shaders.test.js) |
| Vegetation | [Placement](../../src/surface-props.js), [visibility](../../src/prop-visibility.js), [renderer](../../src/props-renderer.js) | [Placement tests](../../test/surface-props.test.js) |
| Quality and telemetry | [Scaling](../../src/quality.js), [GPU timing](../../src/gpu-timer.js), [telemetry](../../src/telemetry.js) | [Quality tests](../../test/quality.test.js) |

## Diagnostics and recovery

Quality presets control buffer density and sampling. Opt-in adaptive resolution changes the linear scale by ten percentage points between 60% and 100%. A counter drops the scale after 12 slow intervals above 23 ms and a separate counter raises it after 120 fast intervals below 18 ms. Fixed-buffer QA disables feedback. The overlay distinguishes render-call intervals from GPU timer queries. Display performance requires [separate measurements](../testing/performance.md#native-performance). Context loss stops updates and offers a reload to recreate resources.

## Proposed changes

The [priority queue](../roadmap.md) tracks the next checks. See the [scorecard](../acceptance.md) for the evidence behind each decision.
