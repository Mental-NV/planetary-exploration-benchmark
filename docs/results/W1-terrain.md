# W1 · Terrain from orbit to foot level

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#w1--terrain-from-orbit-to-foot-level) · [Method](../testing/terrain.md) · [Architecture](../architecture/terrain.md)

## Findings and next checks

The [open ocean](#open-ocean-horizon) has one horizon at 15 heights on each preset. All [High profiles](#current-ridge-measurements) meet 2 px at p95. [Local outlet swaps](#tidal-inlet), [outlet approaches](#eight-outlets) and [inland shorelines](#survey-and-inland-shores) meet the 2 px transition limit. [Ridge transitions](#ridge-transitions) differ by at most 1 px in 54 views per preset. [Preset comparisons](#ridge-presets) agree through the moving handoff. [Local ridge changes](#local-ridge-changes) include fixed-pose and lateral flight checks. [Reversals](#turning-across-a-ridge) now include a 180° change of heading.

## Tidal inlet

On `bebd1c0` eight of 48 [bank replacements](../../tooling/bank-swap-smoke.mjs) exceeded the 2 px shoreline limit. The largest Low displacement was 6.71 px and High reached 6 px. The eight were all at 1 km over the two survey estuaries. Subdividing the bed to 2 m near the waterline cleared this first set, but the wider Low survey still found three shifts above 2 px. Even finer triangles added work and missed a narrow bar on Aster by 5 px.

On seed `123` a second strip of water comes into view just beside the Reed outlet. The old mesh alone moved that edge 133 px at 50 m. Using the orbital ray at close range held the edge steady but broke it into fragments. At 24 m the two boundaries together produced over 18,000 wet-side edge pixels. Resolving the nearby noise in metres brought this down to 2,254 on the approach from the west. A later attempt to narrow the calculation to within 40 cm of zero signed waterline moved the inlet by up to 29.41 px in the 150–250 m tests.

In Chrome 159 on Apple M5, Clear at 1920 × 1080, the revised 1 km survey covered both banks and both directions across six seeds on Low and High. All 357,148 directed edge comparisons in 96 frame pairs had zero displacement. At the Reed inlet, the additional 108 pairs at 27 heights from 8 to 1,800 m shifted by at most 1 px across 535,764 comparisons. Changing waves from zero to maximum never moved an edge. The first draw after each swap included the old-height correction. These comparisons do not follow the entire blend.

At eleven High poses the [inlet check](../../tooling/inlet-smoke.mjs) matched all 54,328 wet and 19,478 dry CPU samples on the earlier and revised builds. It excluded 14,634 samples at the margins. The 96-frame sequence ascends from 8 to 158 m and reverses the camera and wave clock. All 48 return images repeated exactly. In self-review I could distinguish the bar between the bright inlet and the darker river. The view looks directly down. Oblique views and other shore geometries can give different results.

The original four reaches also passed all 48 pairs, with a maximum shift of 1 px in 142,196 directed comparisons. The additional projection costs time. In isolated High runs against `d768410`, the median of nine draws with a one-pixel readback changed from 9.5 to 9.4 ms at 8 m, 10.3 to 15.6 ms at 50 m, 9.6 to 22.6 ms at 200 m, 10.1 to 25.9 ms at 700 m and 11.3 to 21.1 ms at 1 km. The oblique and distant pixels in the overlap can evaluate both projections. These timings include synchronization and do not measure displayed frames.

A second attempt to restrict local projection to a 2 m band missed seven Low replacements, including a separate shoreline 572 px away. I kept the original width. Instead, both projections now skip eleven noise samples when the hill weight is zero. Against `e6b36d6`, all eleven full color buffers and all eleven masks repeated byte for byte. Isolated High medians fell from 21.6 to 19.4 ms at 200 m, 22.6 to 20.1 ms at 400 m, 25.1 to 22.1 ms at 700 m and 21.0 to 19.5 ms at 1 km. The earlier 700 m pair went from 25.3 to 22.4 ms. These draws still cost more than the original mesh lookup. All fourteen [background views](P1-performance.md#background-depth-testing) also repeated exactly. Their upper medians varied by −3.1 to +2.3 ms, including 22.7 to 25.0 ms on the storm coast.

## Bed evaluation

On the [Voyager surf approach](P1-performance.md#forest-and-surf) the camera looks down a wide estuary. Most rays near the eye intersect a channel deeper than the surrounding bed. Both projections now use a [lower bound](../architecture/water.md#watersheds) to skip hill and fine grain samples wherever those terms cannot affect the depth.

At High fixed 1920 × 1080 on Chrome 159 and Apple M5, all twelve [screening images](../../tooling/landscape-cadence.mjs) matched `6444cc2` in every channel. With three warm draws and twelve timed draws per view, the upper median draw plus synchronized readback at Voyager breakers fell from 16.4 to 13.3 ms in Clear and from 20.6 to 17.4 ms in Storm. Changes at the other ten views ranged from −0.3 to +0.5 ms. The measurements ran sequentially on the two local servers.

All eleven [inlet masks](../../tooling/inlet-smoke.mjs) matched the original at 8–1,000 m, with 54,328 wet and 19,478 dry probes agreeing with the CPU after 14,634 margin exclusions. The exact color check failed at 50 m. A raw RGBA comparison isolated one red channel at column 671, row 645 from the bottom. Its value changed from 100 to 99. The remaining ten poses were identical. The inlet redraw median at 700 m fell from 22.7 to 20.3 ms. This still costs more than the earlier mesh approximation. The repeated candidate run matched all eleven masks and color buffers of the first optimized run. Its 96-frame camera and wave reversal matched all 48 original frames on return.

All 216 High regional comparisons across mouths, sources, junctions, lake margins and forks had zero displacement in 1,356,394 directed shoreline checks. The 96 Low and High local 1 km replacements again showed no displacement across 357,148 checks. The 108 inlet pairs over 27 heights from 8 to 1,800 m shifted by at most 1 px across 535,764 comparisons. On the four original reaches all 48 pairs stayed within 1 px across 142,196 checks. The waves-off and maximum-wave contours agreed exactly.

## Open ocean horizon

The 7 m High gallery image on `c7ab5cc` had a dark line on each side of the horizon at row 418. Each line spanned 46 pixels. The [ocean check](../../tooling/sea-limb-smoke.mjs) traced them to the background sphere filling pixels above the opaque water mesh. Across four presets at 1920 × 1080 in Clear, 41 of 60 views had differences from the local silhouette, totalling 5,438 pixels with up to 110 levels of channel error. During the 7 m High tilt and turn, 54 of 96 frames showed the issue, totalling 6,003 pixels.

With the mesh alone defining the opaque surface, every static mask and color buffer matched the local pass exactly. No column had a sky gap, and the maximum tangent residual in 115,200 columns was 0.89 px. All 96 moving images matched their respective local passes. The swell continued moving. The first video export read the canvas after Chrome cleared it, so we recaptured inside the rendering callback and checked all frame hashes for uniqueness. In a separate High comparison the median of nine redraws with a one-pixel readback changed from 5.5 to 5.6 ms. Headless Chrome 159 on Apple M5 shared the device with other checks.

## Survey and inland shores

On `9fc4ae5`, Chrome 159 on Apple M5, High 1920 × 1080, the [shoreline check](../../tooling/shoreline-smoke.mjs) compared mean water with both passes at 4.5, 10 and 15.5 km. The two survey seeds added 36 views with 32,382 overhead shore pixels, 79,404 facing the mouths and 16,977 at the headwaters. All six seeds also contributed 72 views with 96,578 shore pixels around lake outlets and 102,456 at confluences. The maximum difference in both directions was **0 px** across all 108 pairs. This measures agreement at fixed poses. Errors shared by both projections remain possible.

## Low preset inlet correction

The [stepped mouth sweep](../testing/terrain.md) on Apple M5, headless Chrome 159, Clear 1920 × 1080, found eight Low failures on seed 123 Reed at 4–5.75 km on `a7c1fe2`. Inside the 4.2–16 km blend, the largest orbital-to-local mismatch reached 21.02 px at 5.75 km. The 4 km control below the blend reached 25.08 px. The shoreline p95 at 5.75 km was zero despite the missing edge.

On `59b8ae5`, Low widened the regional analytic waterline band from 12–30 m to 32–48 m, leaving the contact range unchanged. The Low baseline and candidate had identical recorded poses and environments. Across Reed and Voyager Vale, all 98 paired heights per preset matched exactly in both directions (590,464 shore pixels per direction per preset). The standard Low and High Aster checks also rendered the normal composite and measured zero resolved shore shift and at most 1 px horizon shift. These masks compare layers at the same camera pose, not animated wave continuity or absolute bank accuracy. The follow-up below measures the extra work separately.

### Low regional shader cost

Keeping full correction through 32 m but ending the fade at 36 m instead of 48 m reduces the number of fragments that resample the waterline. An earlier 28–32 m trial passed the two-mouth sweep but missed Night Reed at 15.5 km by 2.83 px. Keep the [all and survey groups](../testing/terrain.md) in the regression check.

The 32–36 m version matched shore pixels exactly in both directions in 303 Low comparisons: 48 reference and 36 survey poses, 89 heights each on seed 123 Reed and Voyager Vale (4–6.2 km every 25 m), and 41 on Night Reed (14–16 km every 50 m). A separate 193-frame normal-color pass with waves at 3 descended from 6.2 to 3.8 km and returned over seed 123 Reed. The camera and environment matched the previous build. The sampled frames around 4.2 and 5.75 km showed no obvious cut. This does not establish wave phase at ground level.

Headless Chrome 159 on Apple M5, ANGLE Metal, Clear 1920 × 1080: separate build timings varied even on the unchanged High control. To isolate the band width, a diagnostic shader switched only the outer threshold between consecutive renders of the same view. After 12 warm draws, 64 pairs per pose alternated order, using valid WebGL GPU timer queries without readback. At 4, 5.75 and 10 km the median paired GPU savings were 0.31, 0.28 and 0.28 ms on seed 123 Reed and 0.67, 0.66 and 0.49 ms on Voyager Vale. High control differences were below 0.07 ms. These are draw timings, not displayed frame rates.

## Eight outlets

The [shoreline comparison](../../tooling/shoreline-smoke.mjs) covered both rivers on all four reference seeds, straight down and toward the sea at 4.5, 10 and 15.5 km. On `a98e4b8`, 3 of 24 overhead pairs and 19 of 24 oblique pairs exceeded 2 px. The maximum orbital-to-local distance was 26.42 px on Night Vale. Local-to-orbital reached 52.09 px on Voyager Vale.

With the same ray and water-level projection in both passes, the 67,813 overhead and 138,873 oblique shoreline pixels matched exactly in both directions. The original Aster descent and ascent check had zero shift at resolved shores and at most 1 px on the sea horizon. All 56 bank picks still reprojected exactly. The runs used Chrome 159 on Apple M5, High, Clear, 1920 × 1080 with waves off. The subsequent [estuary comparison](W2-geography.md#estuary-banks) checks for shore errors shared by both passes.

## Shoreline alignment

On 23 December 2026 the [fixed-pose check](../../tooling/shoreline-smoke.mjs) compared the orbital and local waterline on Aster Reed with headless Chrome 159 on Apple M5, High, Clear, 1920 × 1080 and DPR 1. The baseline used `d694104` with the mask instrumentation added. The revised globe includes the coastal relief bands and the local pass resolves fine shoreline features between distant vertices.

Maximum nearest-edge distances in drawing-buffer pixels are listed in both directions. A missing feature can give a large distance to the next visible edge.

| View | Height (km) | Globe to mesh before | Mesh to globe before | Globe to mesh after | Mesh to globe after |
|---|---:|---:|---:|---:|---:|
| Descent | 4.5 | 69.12 | 1,100.62 | 2 | 1 |
| Ascent | 4.5 | 70.09 | 1,336.01 | 1 | 1 |
| Overhead | 15.5 | 94.54 | 102.83 | 1 | 1 |
| Overhead | 10 | 1 | 1 | 1 | 1 |
| Overhead | 4.5 | 1 | 1 | 1 | 1 |

The 10 and 15.5 km approach and return views face open sea without a measurable shore. The sea horizon differed by at most 1 px in either direction at all six oblique poses. The overhead views include both banks. These are frozen samples, with waves and plants disabled. They do not measure motion between poses or the silhouette of a mountain.

## Coastline checks

On 23 December 2026 the [profile scan](../../tooling/watershed-profile.mjs) compared `99bf402` with `aster-3.2` at 321 stations on each of eight rivers. Each section includes 361 samples at 25 m spacing and both exact bank edges, for 932,184 samples per build. The number of stations with a raised bed over submerged terrain and sea on both flanks fell from 606 to zero. Neither build raised seabed into dry land seaward of its outlet. All eight revised landing sections had land at both endpoints.

The mouth column gives distance down the basin axis from the lake center. The other columns give elevations above sea level at channel center 6.5 km upstream of the revised mouth.

| Seed | River | Mouth (km) | Original ground (m) | Shaped bed (m) | Water (m) |
|---|---|---:|---:|---:|---:|
| Aster | Reed | 56.7 | 195.8 | 164.2 | 188.2 |
| Aster | Vale | 65.3 | 176.6 | 38.8 | 62.8 |
| Voyager | Reed | 61.6 | 135.3 | 91.5 | 115.5 |
| Voyager | Vale | 65.5 | 97.4 | 57.5 | 81.5 |
| Night | Reed | 53.3 | 337.6 | 221.5 | 245.5 |
| Night | Vale | 57.8 | 102.0 | 53.3 | 77.3 |
| 123 | Reed | 59.4 | 102.3 | 47.7 | 71.7 |
| 123 | Vale | 59.5 | 229.9 | 42.5 | 66.5 |

The [oblique views](../../tooling/watershed-smoke.mjs) used headless Chrome 159, High, Clear and 1920 × 1080 on Aster. The old Reed bank station now shows open sea. A sharp color boundary across each outlet disappeared after blending the freshwater contribution along the channel. The [real-time visit](../../tooling/target-smoke.mjs) landed on the revised Reed bank and returned within 5.43 cm after coordinate replay. Repeated wave fronts remain visible. These checks do not establish the 2 px shoreline tolerance or coverage on blind seeds.

## Tropical bay

The Night Low flight on `76c7500` crossed the same bay twice. From the cape, the mesh classified the checkpoint as wet but put it **1.860 m above sea level**. On the way back the level was −0.00052 m. The [regression test](../../test/inland-water.test.js) recreates the two landing frames. Low now refines the shore in sites where the continental elevation is within 250 m of sea level. The repeated flight reduced the outbound versus return difference to 0.93 mm. The largest High versus Low difference was 1.13 mm.

The [worker check](../../tooling/ground-worker-smoke.mjs) compared five pairs of Low builds in Chrome. Vertex arrays, indices, spatial trees, batch bounds and object placements matched the main thread. The two regular sites each had 288,072 bytes of vertex and index arrays. Including the spatial trees, the cape used 1,220,208 bytes, the Aster dune field 2,701,936 bytes and the Voyager spillway 1,351,856 bytes.

## Ridge presets

On `651d35a` each quality preset passed the 2 px orbital-to-local test alone, yet changing presets moved crests. Compared with High, Low differed by over 2 px in 20,266 of 103,680 near-pass columns, with p95 of 6 px and maximum of 35 px. Medium and Ultra reached 22 and 15 px respectively. On the Survey-f82229cb90 descent and return, Low reached 38 px.

With shared refinement near the horizon, [the comparison](../../tooling/ridge-presets.mjs) found identical skyline heights across presets for all 103,680 near, 103,680 far and 197,760 moving and boundary columns per preset. Each of the 216 fixed views had zero holes. The far edge rose at most one pixel above the near edge. The High dense profiles still met 2 px at both spacings. The test used Chrome 159 on Apple M5, Clear at 1920 × 1080 and DPR 1. This covers the sampled relief and views. The approximation can miss a sharp peak between samples.

The Low Voyager ridge mesh grew from 7,552 to 65,606 triangles. The first attempt used 131,770. Low terrain transfers for the two inland [worker controls](../../tooling/ground-worker-smoke.mjs) grew from 288,072 bytes each to 1,199,928 and 1,223,672 bytes. All seven worker checks reproduced the local meshes and placements. The 96-step median draw plus synchronized readback went from 9.5 to 11.6 ms on Low, 13.3 to 12.4 on Medium, 13.1 to 14.1 on High and 15.1 to 16.7 on Ultra. Peak submitted triangles on Low rose from 13,633 to 66,815. These single runs shared the machine with other tests and include readback overhead.

## Ridge transitions

The [transition probe](../../tooling/ridge-transition.mjs) found shifts over 2 px in **53 of 54** mountain views on `9fc4ae5`. The worst was 65 px looking south from Survey-f82229cb90 at 4.5 km. The smooth sphere hid relief visible in the terrain pass. Both passes now draw a shared strip of terrain along the horizon. In Chrome 159 on Apple M5, High 1920 × 1080, the far silhouette extended at most 1 px above the near silhouette and the near silhouette never exceeded the far one. All 54 poses and environments matched the earlier run. No column had an internal gap. The six [dense profiles](#current-ridge-measurements) retained p95 at or below 1.32 px.

The [moving camera](../../tooling/ridge-motion.mjs) followed the worst direction from 19 to 4 km and back, Clear at 24 Hz. It matched all sampled skyline columns on return and repeated the starting PNG. Across a 2 cm height interval straddling 18, 16 and 4.2 km, the maximum shifts were 0, 0 and 1 px. The previous mask overrode partial opacity and exaggerated the 16 km boundary in the composite. The fixed-pose comparisons above isolate each pass. During the 312.5 m steps, the largest change was 17 px near 4 km. The distant sky remains hazy and relief eases toward a sphere from 16 to 18 km.

Median draw plus readback over the 96 steps rose from 12.9 to 13.3 ms. In the 16–18 km strip, culling unreachable rings cut submissions from 121,352 triangles in the initial fix to 45,740–67,350 without changing the sampled skyline. All twelve Low color checks passed on descent and ascent. These offscreen comparisons exclude display timing.

## Local ridge changes

The [worker probe](../../tooling/ridge-swap-smoke.mjs) used Chrome 159 on Apple M5, Clear, 1920 × 1080 at DPR 1. It approached all six mountains from both sides at 240 m and 1 km clearance. On `6f814d8` the local skyline exceeded the 2 px limit in 22 of 24 High views and all 24 Low views. The largest nearest-edge distances were 11 and 127.91 px respectively. These shifts occurred even though the previous [orbital comparison](#ridge-transitions) passed.

Broad subdivision around ridge lines raised one trial mesh to 2.64 million triangles. Limiting extra subdivisions to likely silhouettes reduced that cost. On Low, checking the cell centre alone still gave a 34 px shift. Matching boundary spacing and checking the corners left one 2.24 px shift at Survey-c56a77f85c. The Low check now also includes the closer adjacent angular sector.

All 96 final pairs passed in both directions. The 48 starting views on Low and High matched the controls exactly. All 1,920 columns had a crest and no holes. At each replacement the eye moved less than 1 µm and each unit basis vector changed by less than 10⁻⁸ in Euclidean length. The cost is concentrated in mountainous views. On Low the maximum active terrain data grew from 3.46 MB to 24.34 MB and peak submitted triangles from 46,182 to 460,210. The table gives maxima over 24 pairs per preset. Terrain data includes CPU vertex, index and tree arrays. Preparation includes idle scheduling and the extra diagnostic draw and readback. The runs overlapped other checks.

| Preset | Shift (px) | Active terrain (MB) | Preparation (ms) | Staged uploads (ms) |
|---|---:|---:|---:|---:|
| Low | 2.00 | 24.34 | 1,971.6 | 12.6 |
| Medium | 1.42 | 27.01 | 2,290.7 | 13.7 |
| High | 1.42 | 36.28 | 2,325.9 | 15.7 |
| Ultra | 1.42 | 42.16 | 1,979.8 | 18.0 |

The [lateral flights](../../tooling/ridge-flight-smoke.mjs) used Voyager and Survey-f82229cb90 on High and Low. Each of the four 192-step flights moved about 1,055 m before returning within 22 m of the start. Each crossed one live worker exchange and eleven intermediate weights. On `6f814d8` the depth projections missed both adjoining crests by over 2 px in 12 of 1,448,765 cases. The revised flights had no such isolated miss among 1,448,031 samples. Misses on one or both sides fell from 10,044 to 4,048. Occlusion, mesh motion and parallax can all contribute. Worker completion times and camera paths differed slightly.

Fixed columns still had 5,783 one-step reversals above 1 px, down from 6,608. The largest fell from 14 to 3 px. A change at one column can occur as different stones pass through the ray. In self-review of the two separate High color sequences, the skyline stayed connected and the survey valley opened gradually. Voyager showed a square pattern on the lit face. These routes test lateral movement with the original heading. They do not cover every turn, zoom or altitude.

### Medium and Ultra lateral flights

On `9b75fea`, the same [lateral probe](../../tooling/ridge-flight-smoke.mjs) ran in headless Chrome 159 on Apple M5 at 1920 × 1080. Each 192-step flight covered 1,055 m outward and returned within 22 m of its starting point, with one live mesh exchange, eleven intermediate blend weights and no skyline holes.

| Preset and site | Samples tracked | Over 2 px on one side | Largest nearer-neighbour error, px | Largest fixed-column reversal, px |
|---|---:|---:|---:|---:|
| Medium Voyager | 361,755 | 6 | 1.79 | 3 |
| Medium Survey-f82229cb90 | 362,254 | 1,981 | 1.54 | 2 |
| Ultra Voyager | 361,755 | 10 | 1.48 | 3 |
| Ultra Survey-f82229cb90 | 362,246 | 1,921 | 1.68 | 2 |

None of the 1,448,010 projected samples missed both neighbouring skylines by more than 2 px. This test follows the crest in depth; the separate fixed-column measure can include different terrain as the camera moves. These are instrumented depth sequences, not a visual assessment of lighting or a frame-rate test.

## Turning across a ridge

The [reversal probe](../../tooling/ridge-swap-smoke.mjs) builds the departing mesh while facing north, turns south and crosses the streaming boundary. On `70ac25d`, 46 of 48 Low and High pairs exceeded the 2 px limit despite passing with the initial southern heading. Voyager moved by 171 px on Low. The High maximum was 15.13 px on Survey-f82229cb90.

An initial four-sided sweep reached 2.56 million triangles in a trial mesh. Reducing the safety margin at every distance missed a near Voyager ridge by more than 150 px in the CPU projection. The revised sweep keeps the near margin, samples distant peaks more often and drops unused trial vertices. On Chrome 159, Apple M5, Clear 1920 × 1080 at DPR 1, all 48 original and replacement camera pairs matched the earlier poses exactly. All 1,920 columns had a resolved crest with no holes. Maximum shift was 2 px on Low and 1.42 px on High.

The additional directions increase memory and preparation time. On Low peak active terrain arrays rose from 24.34 to 43.19 MB, with the longest observed preparation rising from 1.59 to 3.61 s. On High they rose from 36.28 to 47.64 MB and from 1.91 to 2.95 s. These include the diagnostic pause and readbacks, under varying concurrent load. Peak submitted terrain triangles fell from 460,210 to 336,395 on Low and rose from 1,227,235 to 1,354,286 on High. The cameras in this test are level or slightly pitched. Wider lenses, roll, large altitude changes and other directions can expose different silhouette errors.

Medium initially shifted 3 px on the eastern Night approach at 1 km. Including the lower of two adjacent slope estimates reduced it to 1 px. The 24 Medium reruns and 24 Ultra pairs all stayed within 1.42 px. All four 192-step lateral flights passed again. Of 1,448,035 tracked skyline samples, 4,125 missed a neighbouring frame by more than 2 px on one side, previously 4,048. None missed both neighbours. The largest fixed-column reversal remained 3 px.

## Current ridge measurements

High, 1080p, level camera 240 m above each frozen mountain site, lens 1.17. The [ridge probe](../../tooling/ridge-error.mjs) supplies the same camera to the builder and the independent dense reference projection. Counts include all rings before culling.

| Seed | Height p95 / max (m) | Ridge p95 / max at 5 m (px) | Ridge p95 / max at 2.5 m (px) | Triangles |
|---|---:|---:|---:|---:|
| Aster | 2.50 / 20.07 | 0.47 / 0.74 | 0.42 / 0.74 | 600,142 |
| Voyager | 2.41 / 57.53 | 0.62 / 0.73 | 1.08 / 1.97 | 854,760 |
| Night | 2.09 / 22.52 | 0.43 / 0.61 | 0.55 / 0.61 | 830,278 |
| 123 | 2.38 / 40.99 | 0.34 / 0.52 | 0.39 / 0.53 | 699,460 |
| Survey-f82229cb90 | 2.95 / 22.28 | 1.00 / 1.15 | 1.01 / 1.41 | 809,196 |
| Survey-c56a77f85c | 1.83 / 30.65 | 0.87 / 0.99 | 0.74 / 0.99 | 622,084 |

Both spacings were repeated on all six sites with `aster-3.13`. The first survey site initially stopped the probe because a steep face filled the left side of the view. At 13 columns from −900 through −540 the mesh and dense reference both project above the top edge. The table retains all 61 projections, including those outside the frame. The visible 48 alone give 1.02 and 1.03 px at p95. All columns were visible at the other five sites. Each visible and full profile met the 2 px p95 target. This does not measure a change of representation at a fixed pose.

## Terrain baseline

The [terrain probe](../testing/terrain.md#terrain-and-picking-probe) compares the active ring geometry with the procedural surface at 22,701 locations per seed. The projected ridge measurements use 61 columns of a 1080p camera over a 1–12 km depth interval. They estimate geometry error independently of clouds, shading and camera motion.

| Seed | Height error p95 | Height error max | Ridge error p95 | Ridge error max |
|---|---:|---:|---:|---:|
| Aster | 85.34 m | 366.30 m | 35.89 px | 49.83 px |
| Voyager | 282.59 m | 646.98 m | 131.47 px | 160.97 px |
| Night | 91.10 m | 308.02 m | 41.41 px | 44.30 px |
| 123 | 169.75 m | 835.29 m | 41.47 px | 51.67 px |

The same High profiles on the M5 Mac after adaptive subdivision, measured with Node. The final column repeats the ridge test with half the 5 m sampling interval.

| Seed | Height error p95 | Height error max | Ridge error p95 | Ridge error max | Finer p95 |
|---|---:|---:|---:|---:|---:|
| Aster | 3.23 m | 39.36 m | 0.74 px | 2.50 px | 0.74 px |
| Voyager | 2.54 m | 122.65 m | 0.73 px | 1.21 px | 1.32 px |
| Night | 3.25 m | 75.46 m | 0.87 px | 1.55 px | 0.85 px |
| 123 | 2.60 m | 40.99 m | 0.99 px | 1.37 px | 0.98 px |

The 21 rings contain 237k–623k triangles before culling for these views. Voyager is sensitive to the sampling interval. Aster has one or more errors above 2 px. The test does not measure temporal stability or the orbital blend.
