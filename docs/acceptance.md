# Aster acceptance tracker

## V2 scorecard

V2 implementation · starting revision `334b0a8` · reviewed 23 December 2026 · [Requirements](benchmark.md) · [Test method](test-method.md)

The [architecture milestones](architecture.md) added camera and selection continuity, terrain transitions, two coastal watersheds and HDR lighting. The current generator is `aster-3.13`. The [coastline checks](#coastline-checks) supersede the earlier river profiles. The benchmark remains open.

| ID | Result | Finding and next check |
|---|---|---|
| C1 · Control | Partial | [Endpoint tests](../test/flight-controller.test.js), [paired endpoint draws](#endpoint-draws), [low orbit descent](#low-orbit-descent), [focus loss](#focus-loss), [manual pause](#manual-pause), [boosted collision](#boosted-collision), [great circles](#great-circles), [global height](#terminator-crossing), [local reentry](#local-reentry) and [tour momentum](#tour-momentum) pass. Four [landmark journeys](#landmark-journeys) and four sets of four round trips on [earlier](#default-round-trips) and [recent](#integrated-flights) builds completed. [Playback](#recording-playback) checks cover the full files and selected visual sequences. |
| C2 · Destination | Partial | Chrome confirmed [raised banks](#raised-banks), five [destination replays](#destination-replay), [landmark journeys](#landmark-journeys) and [two post-freeze picks](#survey-flights). [Landmark projections](#landmark-projections) agree through swaps. [Paired visibility](#landmark-visibility) covers all six seeds. A [two-sided flight](#dry-ridge) confirmed a dry Night crest. Visual recognition remains open. |
| W1 · Terrain | Partial | The [open ocean](#open-ocean-horizon) has one horizon at 15 heights on each preset. All [High profiles](#current-ridge-measurements) meet 2 px at p95. [Local outlet swaps](#tidal-inlet), [outlet approaches](#eight-outlets) and [inland shorelines](#survey-and-inland-shores) meet the 2 px transition limit. [Ridge transitions](#ridge-transitions) differ by at most 1 px in 54 views per preset. [Preset comparisons](#ridge-presets) agree through the moving handoff. [Local ridge changes](#local-ridge-changes) include fixed-pose and lateral flight checks. [Reversals](#turning-across-a-ridge) now include a 180° change of heading. |
| W2 · Geography | Partial | The [six-seed survey](#six-seed-survey) found continuous downhill channels, single lake outlets and no raised offshore banks at the sampled positions. [Outlet swaps](#tidal-inlet) cover both banks of twelve mouths. The bank profile still simplifies erosion. |
| V1 · Sky and light | Partial | HDR and shadows run in Chrome. [Landscape lighting](#landscape-checks) needs review in shade and backlight. |
| V2 · Clouds and water | Partial | [Channel motion](#channel-motion), [ocean crests](#ocean-crests) and [cloud motion](#cloud-motion) have fixed-step checks. Blind comparisons remain open. |
| V3 · Landforms and foreground | Partial | [Forest replay](#forest-replay) and [understory](#understory) show mixed stands. All four [landscape routes](#landscape-route-coverage) passed the High and Low checkpoint comparisons. [Four flyovers](#long-forest-approaches) test long approaches. Biome recognition remains open. |
| E1 · Tour and UI | Partial | Low and High tours completed in real time. The [latest tour](#integrated-tour) ran in 116.04 s. [All twelve shots](#tour-coverage) were sampled on each reference and survey seed. [Worker staging](#live-tour-transfers) removed the long transfer gaps. The [sunset approach](#sunset-approach) crosses one shore. [Flight controls](#flight-controls), [environment controls](#environment-controls) and [hidden HUD controls](#hidden-console) have browser checks. [Playback](#recording-playback) completed at 1×. [Placement scheduling](#placement-scheduling) reduced the worst callback gap through cloud and forest. |
| P1 · Display performance | Unverified | The [follow-up](approach-timing.md) covers 60 of 96 planned forest and surf passes. High Storm and Ultra remain open. See also the [original approaches](#forest-and-surf) and [warmed flights](#warmed-flights). [First use](#first-use), [instance culling](#visible-instances), [foliage overdraw](#foliage-overdraw) and [background depth testing](#background-depth-testing) have controls. [Upload costs](#upload-costs) and [forest flights](#long-forest-approaches) cover buffer calls and terrain swap time. Low, Medium, High and Ultra all lack distinct presented-frame measurements. |
| P2 · Stability | Pass on `c7ab5cc` | Eleven [extended soaks](#extended-soak) completed. The latest run and separate [recovery checks](#recovery-checks) cover the updated ridges, placement scheduling and outlets. The [horizon](#open-ocean-horizon) and [endpoint timing](#endpoint-draws) changes came later. |

### Landscape checks

| Check | Result | Evidence and outstanding work |
|---|---|---|
| W2a · Drainage | Pass | [Catchment tests](../test/inland-water.test.js) and the [six-seed survey](#six-seed-survey) cover both drainage graphs, junctions, lakes and mouths. The [mesh transects](#river-transects) crossed 10,583 ring joins per preset without a dry break. Maximum rise was below 5.88 mm. |
| W2b · Geographic plausibility | Partial | The [survey](#six-seed-survey) covers twelve lakes and outlets. [Feeder streams](#feeder-streams) narrow toward their sources. [Bend deposits](#bend-deposits) vary the exposed gravel. [Valley profiles](#valley-profiles) check inland fill. The cross-section still simplifies erosion and bank collapse. |
| W2c · Water continuity | Partial | The [replacement survey](#replacement-survey) met the 5 cm limit across four presets. [Live crossings](#live-bank-crossings) checked picks, plant roots, telemetry and hover height. [Lake rim hovers](#lake-rims), [Reed bank masks](#shoreline-alignment) and the [Night bay](#tropical-bay) have regression checks. The [grazing fork](#grazing-fork) check compares wet and dry points near a tributary tip. [Outlet swaps](#tidal-inlet) check full shorelines and the bar between the river and a shallow inlet. |
| V1a · Sky and exposure | Partial | [Startup framing](#startup-framing), HDR composition, fallback, [exposure in flight](#exposure-in-flight), [twilight](#twilight) and glow run in Chrome. [Local light tests](../test/target-controller.test.js) and Chrome checks cover polar day, polar night and short days. Two [night flights](#night-flights) covered automatic exposure in Clear and Storm. The [terminator crossing](#terminator-crossing) measured both sunrise and sunset in flight. |
| V1b · Landscape lighting | Partial | [Contact shadows](#contact-shadows) include roots, grass and moving foliage. [Ridge shadows](#ridge-shadows) reach objects under low sun. [Forest haze](#night-forest) follows the sun. [Moving sunlight](#moving-sunlight) has 90× and 900× checks. [Bank walks](#canopy-shade) compare gravel reflections in sun and canopy shade. [Ridge views](#mountain-edges) cover Clear and Overcast at fixed exposure. |
| V2a · Clouds and shadows | Partial | [Cloud motion](#cloud-motion) passed frozen, moving and rewind controls. [Reflections](#sky-reflections) follow the clouds. [Cloud shadows](#cloud-shadows) reach the canopy and ground. [Foreground clipping](#foreground-clipping) passed across four presets. [Horizon sampling](#horizon-sampling) improved at grazing angles. [Peak edges](#mountain-edges) have paired opacity and rotation checks. |
| V2b · Water appearance | Partial | [Reed bank checks](#reed-bank-checks) show a shallow bed and an edge that follows the pixel footprint. [Sky reflections](#sky-reflections), [distant glint](#distant-glint), [bend deposits](#bend-deposits) and the sediment plume have measured controls. The [lake margin](#lake-margin) now keeps a narrow reflection under grazing light. Nine [depth sections](#depth-sections) compare overhead and grazing views of the same margin. |
| V2c · Water motion | Partial | [Channel motion](#channel-motion), [river rocks](#river-rocks), lake shelter, [ocean crests](#ocean-crests) and [shoal foam](#shoal-foam) have fixed-step checks. Independent identification of the three [unlabeled clips](#blind-review) remains open. |
| V3a · Landforms | Partial | [Cold headwaters](#cold-headwaters) have U-shaped sections and a cirque. [Dry sections](#dry-sections) show cliffs, debris and dune crests. [Biome recognition](#blind-review) remains unverified. |
| V3b · Surfaces | Partial | [Reed bank checks](#reed-bank-checks) cover wet and dry gravel. [Grassland](#grassland-floor), [woodland floor](#woodland-floor), [dry sections](#dry-sections) and [glacier surface](#glacier-surface) have motion checks. [Scree and sand](#scree-and-sand) have matched walking and reframe tests at nine sites. [Rock faces](#rock-faces) have twelve matched views and two lateral flights. [Snow and ice](#wind-packed-snow) have four ground tracks and two ridge views. Review remaining brightness changes on Night. |
| V3c · Vegetation | Partial | [Forest replay](#forest-replay), [understory](#understory), [wind-shaped trees](#wind-shaped-trees) and [distant canopy](#distant-canopy) cover mixed stands and distant clearings. [Fast reversals](#fast-reversals) preserve foreground instances. The [crown check](#forest-edge-replacement) tracks trees on both sides of 48 swaps. [Broadleaf sprays](#broadleaf-sprays) follow their twigs through wind and reversal. The [longer flights](#long-forest-approaches) check the same trees through the fade in both directions. |

### Night forest

The [night comparison](../tooling/night-smoke.mjs) used High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. At Aster's temperate forest edge, 17,943 distant tree pixels had the same mean blue haze reading of 95.77 at noon and at night on `34bc614`. With shared scattering the diagnostic mean was 107.31 at noon and zero at night in Clear and Overcast. At dusk 14,493 samples averaged 17.91, down from 91.23. In self-review the blue row of distant crowns disappeared at night. Nearby trunks, grass and fallen wood remained visible at 2 m. All 48 return frames exactly matched the outbound walk.

Computing the haze per pixel raised tropical forest draw plus readback time from 27.6 to 32.0 ms. Vertex sampling differed from that version by at most one RGB level across nine views. In six alternating rounds per build with two warm draws then nine timed draws per round, the vertex version measured 28.0 ms against 28.1 ms for the original tropical forest. The Clear night edge regressed from 25.2 to 27.8 ms and Storm tropical forest from 35.7 to 36.9 ms. These medians include synchronized readback under concurrent browser load. Display cadence remains unmeasured here.

### Startup framing

The [orbital comparison](../tooling/orbit-light-smoke.mjs) used Aster, High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. At startup the globe had a radius of 276 px. The right edge of the title and controls stayed at least 231 px left of the globe. In self-review the default view showed a clearer southeast continent, polar ice, the day/night boundary, clouds and ocean reflection. The Moon remains small at this scale. The revised stars have round profiles and a faint band crosses the sky.

At 35 s the distance between median RGB values for 1,842 land and 4,096 deep ocean samples increased from 23.5 on `aff23a5` to 41.1 in Partly cloudy, and from 22.0 to 35.0 in Clear. Overcast and Storm still obscured much of the land. The Partly cloudy median draw plus synchronized readback took 3.6 and 3.5 ms respectively across seven warm draws. This sample excludes startup latency and display pacing.

The first adjustment faded with camera altitude. It introduced a 37-level blue shift over the same Clear ocean patch from 140 to 18 km, up from four levels. Weighting by angle instead reduced the range to one level in each channel over 62 poses. In a separate Partly cloudy descent from 50,000 to 19 km the 48 return frames exactly repeated the descent. These fixed-time views do not measure changing weather.

### Blind review

A fresh [review kit](../tooling/review-kit.mjs) compares `e379be2` with `961f77b`. All 38 still poses and 384 motion samples matched in camera and environment. The two captures used the same `aster-3.13` generator. Three candidate stills changed from the earlier `c7ab5cc` kit, inside clouds, at the coastline and over open ocean. The offline check decoded all 36 images, played all seven videos and verified export and scoring with 29 synthetic answers. The answer key is separate. This kit has no independent scores.

After the [bed optimization](#bed-evaluation), all 38 fixed views, 384 frames of the four paired flights and 288 frames of the three water clips matched the candidate PNG files in this kit byte for byte. The separate live startup screenshot differed. It sampled 28.3 ms of simulation time compared with 30.8 ms on the earlier run and is outside the fixed comparison.

The [motion comparison](../tooling/motion-review.mjs) adds four pairs to the offline form. The original `f5fbe4c` control failed exact camera equality at the atmospheric horizon after the change to radial height. We retained that rejection. On `e379be2` and `c7ab5cc` the same 38 High still poses and all 384 pairs of camera and environment samples matched exactly. An initial descent from 5,350 to 3,450 m stayed inside opaque cloud. The 8,500 to 1,100 m replacement showed the top, gray interior and water on exit. The other paths crossed the forest edge, coast and Voyager ridge. The [form test](../tooling/review-smoke.mjs) verified frame stepping, seven videos, 36 images and 29 synthetic answers. At 1× all seven four-second clips completed with zero dropped frames in headless Chrome 159 on Apple M5.

In self-review, I inspected samples from the randomized clips and stills before scoring. I already knew the scenes and had seen earlier captures. The water identifications matched all three types and the 100 m views matched all eight biome labels. Alpine was a low-confidence choice based on the open slope and scattered conifers. I preferred the revised ridge at 0–3.8 s for the joints and horizontal layers in place of a square grid, and the mountain still for the distant ledges. I rated 15 pairs unchanged and the gray inside-cloud still inconclusive. The ocean still showed two short marks near the horizon in both builds. Independent ratings remain open.

The [gallery](../tooling/scenic-gallery.mjs) matched 38 Aster poses between `f4896bf` and `6977b27` in Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. Each build supplied 14 named views and eight biomes at 2, 100 and 1,000 m, all at 35 s and exposure 1. The HUD startup images were captured separately. The [motion study](../tooling/water-review.mjs) on `6977b27` recorded 96 frames per water type at 24 Hz, 12 m above water in Clear at local noon. Each view changed after one second and returned exactly on rewind.

The [offline form check](../tooling/review-smoke.mjs) played all three four-second clips, decoded 36 images and round-tripped 25 synthetic observations through local download and scoring. No independent ratings have been collected. See the [blind review procedure](test-method.md#visual-comparison) to generate a new randomized kit.

### Valley profiles

On `82e9a99`, Night's Reed tributary appeared to flow on top of a ridge. The [valley survey](../tooling/watershed-profile.mjs) found 105 of 5,142 main-stem stations and 86 of 2,172 fork stations more than one nominal channel depth above **both** valley sides. Voyager Vale reached 294.80 m above the higher side and Night Reed reached 343.49 m. The 24 m threshold is a regression check for inland fill. The separate offshore check still requires zero artificial banks.

With `aster-3.13`, the maximum over those stations was 13.92 m on the main stems and 15.03 m on the forks, rounded up. None exceeded 24 m. The six-seed downstream check retained all 16,643 wet stations with no rise in water level downstream. The outlet grids still found zero raised offshore stretches. At 100 m spacing these profiles can miss smaller features, and a single steep side can still support the channel.

The [oblique comparison](../tooling/valley-smoke.mjs) held eye position within 0.001 mm and matched environment and basis across five camera sweeps on Chrome 159, Apple M5, High 1920 × 1080. All five returned to identical pixels on each build. Night's fork followed the opposite side of the valley. In the new view the enclosing slopes rose above the channel. The 96-step median draw plus readback on its previous route fell from 30.7 to 25.7 ms and on the new route rose from 28.6 to 48.0 ms under concurrent load. Terrain submissions for the initial view on the new route grew from 172,218 to 232,215 triangles. The upstream end appeared squared off in both builds.

All 216 [shoreline comparisons](../tooling/shoreline-smoke.mjs) across outlets, springs, lake margins, junctions and forks had zero pixel shift. Each fork centre was wet in both passes. Eight lake hovers, the orbital bank picks, river motion and four live bank replacement sites passed again. Across 168 sections, each preset matched all 6,136 wet and 2,093 dry classifications and met the 5 cm replacement limit. The largest change was 2.36 cm on Low and 3.46 cm on Medium through Ultra, rounded up.

### Grazing fork

The [oblique test](../tooling/fork-tip-smoke.mjs) on `bf3c849` found 1,895 false dry observations on Night's Reed tributary. All 16,550 wet and 6,620 dry mesh samples had the expected sign. At 2 km, 739 of the 1,655 wet samples looked dry because the projection began on land past the fork. The first attempt still missed five at 1.5 km. Accepting the first wet estimate could send the next one past the far bank.

Starting from a wet estimate close to the regional level restored all 16,550 wet observations and retained all 6,620 dry ones. All 26 ray tests at the fork also reproduced the original point within 1 cm. The [orbital pick](../tooling/bank-pick-smoke.mjs), five destination replays, eight lake hovers, river motion and four bank replacement sites passed again. Across the six seeds, the 216 High shoreline pairs at outlets, forks, lakes, bends and headwaters also matched in both directions at 1920 × 1080.

The High 1920 × 1080 [valley sweep](../tooling/valley-smoke.mjs) in Chrome 159 on Apple M5 showed a rounded tributary end. The median of 96 draws with readback on the new Night route rose from 15.1 to 16.2 ms. The four other median increases ranged from 0.1 to 2.0 ms. These are individual runs with concurrent test activity.

### Tidal inlet

On `bebd1c0` eight of 48 [bank replacements](../tooling/bank-swap-smoke.mjs) exceeded the 2 px shoreline limit. The largest Low displacement was 6.71 px and High reached 6 px. The eight were all at 1 km over the two survey estuaries. Subdividing the bed to 2 m near the waterline cleared this first set, but the wider Low survey still found three shifts above 2 px. Even finer triangles added work and missed a narrow bar on Aster by 5 px.

On seed `123` a second strip of water comes into view just beside the Reed outlet. The old mesh alone moved that edge 133 px at 50 m. Using the orbital ray at close range held the edge steady but broke it into fragments. At 24 m the two boundaries together produced over 18,000 wet-side edge pixels. Resolving the nearby noise in metres brought this down to 2,254 on the approach from the west. A later attempt to narrow the calculation to within 40 cm of zero signed waterline moved the inlet by up to 29.41 px in the 150–250 m tests.

In Chrome 159 on Apple M5, Clear at 1920 × 1080, the revised 1 km survey covered both banks and both directions across six seeds on Low and High. All 357,148 directed edge comparisons in 96 frame pairs had zero displacement. At the Reed inlet, the additional 108 pairs at 27 heights from 8 to 1,800 m shifted by at most 1 px across 535,764 comparisons. Changing waves from zero to maximum never moved an edge. The first draw after each swap included the old-height correction. These comparisons do not follow the entire blend.

At eleven High poses the [inlet check](../tooling/inlet-smoke.mjs) matched all 54,328 wet and 19,478 dry CPU samples on the earlier and revised builds. It excluded 14,634 samples at the margins. The 96-frame sequence ascends from 8 to 158 m and reverses the camera and wave clock. All 48 return images repeated exactly. In self-review I could distinguish the bar between the bright inlet and the darker river. The view looks directly down. Oblique views and other shore geometries can give different results.

The original four reaches also passed all 48 pairs, with a maximum shift of 1 px in 142,196 directed comparisons. The additional projection costs time. In isolated High runs against `d768410`, the median of nine draws with a one-pixel readback changed from 9.5 to 9.4 ms at 8 m, 10.3 to 15.6 ms at 50 m, 9.6 to 22.6 ms at 200 m, 10.1 to 25.9 ms at 700 m and 11.3 to 21.1 ms at 1 km. The oblique and distant pixels in the overlap can evaluate both projections. These timings include synchronization and do not measure displayed frames.

A second attempt to restrict local projection to a 2 m band missed seven Low replacements, including a separate shoreline 572 px away. I kept the original width. Instead, both projections now skip eleven noise samples when the hill weight is zero. Against `e6b36d6`, all eleven full color buffers and all eleven masks repeated byte for byte. Isolated High medians fell from 21.6 to 19.4 ms at 200 m, 22.6 to 20.1 ms at 400 m, 25.1 to 22.1 ms at 700 m and 21.0 to 19.5 ms at 1 km. The earlier 700 m pair went from 25.3 to 22.4 ms. These draws still cost more than the original mesh lookup. All fourteen [background views](#background-depth-testing) also repeated exactly. Their upper medians varied by −3.1 to +2.3 ms, including 22.7 to 25.0 ms on the storm coast.

### Bed evaluation

On the [Voyager surf approach](#forest-and-surf) the camera looks down a wide estuary. Most rays near the eye intersect a channel deeper than the surrounding bed. Both projections now use a [lower bound](architecture.md#watersheds) to skip hill and fine grain samples wherever those terms cannot affect the depth.

At High fixed 1920 × 1080 on Chrome 159 and Apple M5, all twelve [screening images](../tooling/landscape-cadence.mjs) matched `6444cc2` in every channel. With three warm draws and twelve timed draws per view, the upper median draw plus synchronized readback at Voyager breakers fell from 16.4 to 13.3 ms in Clear and from 20.6 to 17.4 ms in Storm. Changes at the other ten views ranged from −0.3 to +0.5 ms. The measurements ran sequentially on the two local servers.

All eleven [inlet masks](../tooling/inlet-smoke.mjs) matched the original at 8–1,000 m, with 54,328 wet and 19,478 dry probes agreeing with the CPU after 14,634 margin exclusions. The exact color check failed at 50 m. A raw RGBA comparison isolated one red channel at column 671, row 645 from the bottom. Its value changed from 100 to 99. The remaining ten poses were identical. The inlet redraw median at 700 m fell from 22.7 to 20.3 ms. This still costs more than the earlier mesh approximation. The repeated candidate run matched all eleven masks and color buffers of the first optimized run. Its 96-frame camera and wave reversal matched all 48 original frames on return.

All 216 High regional comparisons across mouths, sources, junctions, lake margins and forks had zero displacement in 1,356,394 directed shoreline checks. The 96 Low and High local 1 km replacements again showed no displacement across 357,148 checks. The 108 inlet pairs over 27 heights from 8 to 1,800 m shifted by at most 1 px across 535,764 comparisons. On the four original reaches all 48 pairs stayed within 1 px across 142,196 checks. The waves-off and maximum-wave contours agreed exactly.

### Replacement survey

On `9a0facc` the [two-frame survey](../tooling/water-replacements.mjs) found 478 Low water heights outside the 5 cm limit on six seeds and two wet/dry errors. The largest jump was 95.86 cm. On High, Aster and Voyager alone had 240 failures and a 2.52 m jump. Straight reaches met at sharp changes of slope. Smoothing those joins still left triangles that spanned both a bank and shallow water.

With `aster-3.11` and finer shoreline cells, all four presets passed 6,136 wet and 2,093 dry probes each across 168 sections in twelve catchments. Three more probes per preset fell inside the excluded band. The largest replacement change was 2.41 cm on Low and 3.46 cm on Medium, High and Ultra, rounded up. The largest error from the generated level was under 3.46 cm. The [six-seed survey](#six-seed-survey) again found no downstream rises, dry breaks or raised offshore banks.

At 900 m in Chrome 159 on Apple M5, [two origins per bank](../tooling/water-replacement-smoke.mjs) covered the steep Voyager Vale reach, Aster Reed confluence and both survey seeds' estuaries. Low and High at 1920 × 1080 retained 5,736 wet and 4,306 dry probes, with 290 exclusions. All 40,168 pixel classifications matched across the origins and wave settings. The largest spread among generated and drawn water heights was 1.91 cm, rounded up. All 156 High shoreline pairs at 4.5–15.5 km in the outlet, inland and survey checks agreed exactly. Eight lake hovers, orbital bank picks, river motion and five destination replays passed again.

Low now builds 18 adaptive rings near watersheds. [Worker parity](../tooling/ground-worker-smoke.mjs) held at all six sites. The Aster river rock site used 3,950,136 bytes of terrain arrays and the Voyager spillway used 1,819,640. These fixed probes sample independent mesh builds and exclude the ambiguous waterline strip. They leave live eviction, intermediate blends and unsampled banks open.

### Live bank crossings

The expanded check on `aster-3.12` repeated all eight Low and High routes at 1920 × 1080 in Chrome 159 on Apple M5. At 400 km, 32 orbital selections reproduced the same coordinates and surface labels with waves off and at maximum. Each projected within 0.001 px of the click. On a separate 2 m hover at one wet selection per route, switching waves preserved the exact eye height and the water label.

The clicks and fixed probes yielded 83,766 point observations across 24 swaps and 683 intermediate frames. No sampled point changed wet/dry state and the maximum water spread was 1.18 cm, rounded up. Telemetry agreed with the drawn support at 865 wet and 447 dry positions. Two samples fell in the excluded edge band. All 362,968 sampled plant roots were on dry triangles within 0.021 mm of their intended embedment, including 84,175 observations during blending. These counts include repeated observations. The High flight at the second survey mouth sampled no roots during the blend.

The [streaming flight](../tooling/water-stream.mjs) on `53f8b9d` crossed four banks and returned with maximum waves at 100 m, on Low and High in Chrome 159 on Apple M5 at 1920 × 1080. Each leg covered at least 2.72 km along the basin's east axis. The first run saw 26 terrain replacements and 731 samples inside the 480 ms blends. A second run against a pinned copy saw 24 replacements and 675 blend samples.

Across 157,391 point observations the largest water-level spread including the reference level was 1.18 cm, rounded up. No sampled location changed wet/dry state. The minimum eye clearance was 99.79 m, all camera position changes at the instant of replacement were below 1 mm and no swaps were refused. The return ended within 1.32 m of the starting east coordinate. This samples the support mesh during flight. The separate pixel test above covers visible shorelines at rest.

### Six-seed survey

After freezing `76c7500` and `45373f8` we drew **Survey-f82229cb90** and **Survey-c56a77f85c** once with five random bytes each. Both builds use the same `aster-3.9` generator. The two strings join the four reference seeds in subsequent regressions. This automated draw leaves independent assessment open.

Reed and Vale were available on all six seeds. The [profile tool](../tooling/watershed-profile.mjs) recorded 16,643 main and fork stations across twelve catchments. The largest sampled rise downstream was 0 m with no dry stations. Across 1,398,276 outlet samples there were no raised offshore banks or elevated sections with open sea on both flanks. Both flanks reached land at all twelve landing sections. The two new seeds' Reed and Vale mouths were 57.4 and 59.0 km, then 58.1 and 60.4 km downstream of their lake centres.

The [drainage tests](../test/inland-water.test.js) checked 1,440 radial sections per lake. Each rim had one inlet and one outlet with the bed submerged at all three insets. The main stem checks now start within 101 m of the spring or ice terminus, then continue downstream every 100 m. Fork samples are 50 m apart. These are measurements of the continuous terrain functions. A separate [mesh check](#feeder-streams) addresses gaps introduced by rendering.

### River transects

On `8a4a641` the [transect check](../tooling/river-transect.mjs) followed Reed and Vale in each of the six seeds through the indexed triangles used by the renderer. Each preset covered 28,925 segments in 731 local frames. The 24 routes per preset include the main stems through the lakes and out to sea, plus both tributaries per seed up to their junctions.

| Preset | Triangle spans | Ring joins | Largest downstream rise (mm, rounded up) |
|---|---:|---:|---:|
| Low | 208,550 | 10,583 | 5.88 |
| Medium | 330,020 | 10,583 | 5.83 |
| High | 330,527 | 10,583 | 5.83 |
| Ultra | 330,541 | 10,583 | 5.83 |

The signed waterline stayed below −1.13 m throughout. All ring crossings agreed in height and the largest uncovered length from numerical rounding was under 10⁻¹² m. The largest rise occurred between successive terrain frames on Aster Reed. Every frame change met the 5 cm limit. This check covers the mesh along the specified polylines. It leaves the visible width, bank appearance and moving water effects to separate checks.

After unifying the position calculations at the regular and adaptive ring boundary for [forest replacements](#forest-edge-replacement), all four presets passed again. The same 28,925 segments intersected 209,655 spans on Low, 331,125 on Medium, 331,632 on High and 331,646 on Ultra. Each retained 10,583 ring joins and the same maximum downstream rise. The largest numerical gap was below 2 × 10⁻¹² m.

### Depth sections

The [water sections](../tooling/water-section-smoke.mjs) cover a coastal shoal, Reed riverbed and Vale lake shore on Aster, Voyager and Night. Each of the 18 views projects 145 stations at 25 cm intervals. High 1920 × 1080 on Apple M5, Chrome 159, matched the 2,480 model wet and dry classifications more than 1 cm vertically from the shoreline. Each view crossed the boundary once, within one station of the model. Maximum mesh waterline error was 2.06 cm. The pixel readout differed from the interpolated mesh by at most 1.76 cm, including pixel location and quantization.

With waves disabled, mean Fresnel weight on wet stations rose from 6/255 overhead to 151–167/255 at grazing incidence. Green transmission to the bed fell in all nine pairs. The channel mask distinguished the three rivers. The narrow solar disc intersected each sea and lake section but missed the sloping river sections. The section measurements of depth, reflection, sediment, glint and optical transmission matched `372cb36`.

The wet bank previously reflected a constant blue tint beside warm low sunlight. Excluding the central glint, mean red minus blue on the wet bank was −19.6 to −3.0 display levels. Sampling the same sky as the water brought it to +22.8 to +50.7, closer to the adjacent water in all nine cases. The first version made gravel almost as bright as calm lake water. Lowering its reflected intensity with roughness preserved a visible margin in self-review. On Night's coast the wet gravel still averaged 21.5 green levels brighter than the adjacent water. With wind, waves and Partly cloudy on Aster, each of the three 96-frame lateral moves reproduced all 48 return frames exactly.

### Lake margin

At sunset on `8a4a641` an orange streak crossed almost still water right up to shore. The [lake check](../tooling/lake-light-smoke.mjs) found 48,483 and 46,312 bright warm pixels in the two shallow foreground patches with no wind. The waves responded to shelter but their reflected highlight kept the open-water width.

Matching highlight spread to the same shelter estimate kept the reflected disc by the horizon. No foreground pixels met the warm threshold in the calm and shallow controls. With wind at 2×, open water retained 35,504 bright warm pixels on Aster Vale and 31,075 on Night Vale. In 0.6 seconds the RGB change at the shallow sites was 1.62 and 1.23 levels RMS against 31.11 and 25.14 on open water. Resetting the wind and clock restored all six patches exactly.

The 2 m views used Chrome 159 on Apple M5, High 1920 × 1080, Clear and a sun elevation of 2.58°. Three 96-frame Aster clips cover the bank, shallow margin and lake centre. In self-review the sheltered reflection now breaks into small moving highlights. Wind shelter still uses water depth as a proxy for fetch. Distant sea glint, reflections, channel flow, shoal foam, Reed banks, eight rim hovers and the grazing fork checks passed again.

### Distant glint

On `61c2998`, the [sunrise check](../tooling/glint-smoke.mjs) showed a 22–29 px separation between the two highlights at 4.2–10 km. Only the orbital reflection survived at 12,999, 13,000 and 15,500 m. With the shared solar term, all 5,468,115 sampled pixels agreed across seven altitudes and three wave settings in Clear at High 1920 × 1080 on Chrome 159 and Apple M5. This isolates reflected sunlight before scattering and exposure.

In the full-color descent the reflection now extends from the horizon toward the viewer. At normal waves its vertical spread was 1.16–1.49 times the horizontal spread in the measured window, up from 0.48–0.57. All 48 frames repeated exactly on the return at fixed time. The separate 2 m sunset check retained 33 red levels of local contrast at +2.6° and at most two at −2.1° and −5.1°. Both checks cover open sea.

### Sky reflections

The [calm sea check](../tooling/reflection-smoke.mjs) matched eight High 1920 × 1080 poses against `aa2977d` on the M5 in Chrome. The correlation of reflected motion with the sky at grazing angles changed from −0.181, 0.058 and −0.234 to 0.974, 0.907 and 0.937 facing south, east and west. The fitted gain ranged from 0.758 to 0.835 at grazing angles and 0.495 to 0.576 in the steeper band. Clear stayed unchanged and every image repeated on rewind.

At −2.1° the narrow glint in the [twilight check](#twilight) fell from 73 to 2 red bytes of local contrast. At +2.6° it remained visible at 33. The 96-frame sunset with waves also returned to the starting image. Some softness remains in the reflected clouds. Each view added one triangle in one draw and the renderer retains a 409,600-byte texture. Median draw and readback time for the Clear morning rose from 6.8 to 7.0 ms. The south-facing Partly cloudy view measured 15.4 and 14.8 ms respectively over seven draws per build. The frozen Low reframe difference stayed below 1.6% of the wave signal and the dry control stayed zero.

One [stability cycle](../tooling/stability-soak.mjs) with the new texture returned to the original live GL counts and byte totals after landing, walking, weather and quality changes, ascent and reseeding. The peak tracked texture allocation was 9,034,360 bytes. All 11 framebuffer checks passed.

### Fading weather

The [cloud fade check](../tooling/cloud-fade-smoke.mjs) found visible jumps in two Aster tour shots when cloud amount crossed 0.015. At 26.963 s the largest RGB change across the threshold on `1ad5ee5` was 55 levels, with 784,004 pixels changing by at least four levels in a channel. At 50.922 s the maximum was 40 across 1,076,693 affected pixels. Rendering clouds down to zero density and scaling the sample cutoff with weather reduced those maxima to one and zero. Five fixed views also stayed within one level at the old threshold and at zero. Clear and Partly cloudy controls matched the earlier images byte for byte.

The High 1920 × 1080 run in Chrome 159 on Apple M5 completed all twelve shots in 116.04 s with all three sites ready and no safety holds. The longest callback interval was 159.6 ms during cloud passage at 46.46 s. The extra cloud work below 0.015 can affect timing. This recording ran with concurrent browser tests. In the coastal approach the camera still crossed several strips of land at high speed.

### Foreground clipping

The [weather comparison](../tooling/weather-smoke.mjs) found cloud opacity in front of 314 tree pixels across three High Storm views on `338cd3a`. Some reached 255/255. The full-resolution depth check reduced the count to zero. All nine Clear frames and the six other Storm frames, including a ridge and a peak inside the layer, stayed byte-identical. At 3,450 m above the sea the dense core still covered all 2,073,600 pixels. Cloud shadows and reflections continue to change surface color below the clouds.

On a moving Aster forest edge, 24 Storm poses per preset gave 1,797 affected samples on Low, 1,981 on Medium, 1,748 on High and 1,185 on Ultra. The revised path gave zero across 125,549,633 tested foreground samples. All 48 High return frames reproduced their outbound counterparts. The check applies to rays entirely below the layer. It cannot rule out halos where the camera or the surface enters a cloud.

Chrome 159 on Apple M5, 1920 × 1080 at DPR 1, also ran six alternating rounds of nine High Storm draws per build after two warm draws per round. Median draw plus readback changed from 46.3 to 45.5 ms at the forest edge, 53.5 to 54.1 ms in the mixed stand and 59.7 to 58.4 ms at the peak. Concurrent browser flights make these small differences inconclusive.

### Cloud shadows

The direct sun on vegetation and stones previously ignored cloud cover. The [receiver comparison](../tooling/cloud-shadow-smoke.mjs) used High 1920 × 1080 in Chrome 159 on Apple M5. At the mountain, the first lookup could differ from direct sampling by 25 levels out of 255 at the lower cloud boundary. Tapering each layer near the receiver reduced that maximum to one. Across eight views and 4,147,200 terrain pixels the largest error was three levels and the highest per-view RMS was 0.58. Rotation by 90 degrees preserved the shadow pattern. Rewinding reproduced the initial samples exactly.

The 198,183 tropical prop pixels in Storm averaged 254 out of 255 cloud attenuation before applying the 53% limit on direct light. Clear and night controls stayed at zero. In overcast temperate forest the mean absolute difference between objects and the ground beneath them was 0.27 levels. In the full-color High tropical Storm view, 753,040 pixels darkened by more than two green levels relative to `f4896bf`. The [depth views](../tooling/prop-batch-views.mjs) retained the same Clear surf and night buffers.

The maps share the existing reflection draw and texture. Median draw plus readback changed from 30.80 to 26.80 ms on the High Storm coast and 17.95 to 16.95 ms in tropical Storm. At 4,200 m over the mountain the median rose from 25.15 to 28.30 ms. The device was shared. These twelve-draw measurements do not establish presentation rate.

### Mountain edges

The [peak comparison](../tooling/peak-smoke.mjs) used six seeds in Clear, Partly cloudy, Overcast and Storm in Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. Clear had zero cloud opacity throughout the sampled area. Rotating the camera 180° reverses the sampling pattern over the same terrain. This reveals where the reconstructed opacity depends on a single ray. In the 18 cloudy views, the following results compare matching depth samples on opposite sides of a range discontinuity. A large change is at least eight levels out of 255.

| Position | Paired rays | RMS on `00854ab` | RMS with wider support | Large changes before → after | Largest before → after |
|---|---:|---:|---:|---:|---:|
| Near side | 41,394 | 1.354 | 1.043 | 306 → 152 | 62 → 59 |
| Far side | 41,409 | 3.550 | 2.384 | 1,454 → 792 | 85 → 58 |

A stricter depth cutoff alone barely helped. Eight additional equally weighted offsets increased large changes on the far side to 1,544. Completing the wider filter with weights that fade towards its boundary reduced variation in all three cloudy regimes. In the separate comparison with nearby points on each face, 29,740 pairs met the stability conditions per build. The near-side RMS difference fell from 1.256 to 1.116 and far-side from 2.798 to 2.296. Local cloud structure can also contribute to those differences. Residuals remain at steep edges.

Both normal 96-frame moves over seed 123 in Partly cloudy returned through 48 identical pairs. The upper median time for the last redraw and synchronized readback, including pending work from two previous draws, increased from 80.3 to 81.2 ms. In a separate [14-view comparison](../tooling/prop-batch-views.mjs) with `PLANET_DEPTH=1`, changes in per-view upper medians of 12 warmed draws with readback ranged from −0.8 to +0.8 ms. The largest full-frame RMS color difference was 0.72 RGB levels in the Low tropical forest. Individual channels changed by up to 90 levels in small gaps at the stormy coast. Repeating the moving forest check found zero cloud leaks in 125,576,902 foreground samples over all four presets.

Four further views compared the same ridges in Clear and Overcast on Aster, Night and both survey seeds. At exposure 1 the mean luma difference between distant and nearby terrain ranged from 12.83 to 36.78 in Clear. The sampled surfaces also differ in slope and material. In self-review the distant Aster ridge was distinct in Clear and disappeared into Overcast, while the near slope stayed visible. The two survey views showed separate layers of rock and haze.

### Horizon sampling

The [horizon comparison](../tooling/cloud-horizon-smoke.mjs) used Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. In 18 cloudy views of Aster over the sea and mountains, the mean RMS difference after a quarter turn fell from 0.819 on `08da061` to 0.638 RGB levels. The worst RMS fell from 1.777 to 1.388 inside Overcast. The largest single-channel difference fell from 23 to 15. All six Clear controls stayed below 0.02 RMS. The average horizontal difference at 16 pixels fell from 1.176 to 1.056 RMS, including the reduction in grain. Green range lost at most four levels in any patch.

A uniform interleaved pattern left diagonal stripes above the storm. Varying the phase gradually and capping the centre weight reduced them. In frames 0–47 of the turn from 8.6 km to 7.2 km, some grain remained near the left horizon. All 48 return PNGs matched exactly. The thickest clouds obscured the mountain outline, limiting the peak comparison. Separate wind, clipping, reflection, shadow and twilight checks still passed.

### Cloud motion

The [motion probe](../tooling/cloud-motion-smoke.mjs) used Chrome on the M5, High 1920 × 1080. All 12 land, water and sky cases reproduced the original patch exactly on rewind. Advancing 60 s with no wind or doubling speed and halving elapsed time also matched exactly. With wind, Clear stayed unchanged. Across the three cloudy presets, the 60 s change exceeded the frozen roll residual in every case. The water measurement includes both shadows and reflections.

| Receiver | Maximum roll RMS | Partly cloudy | Overcast | Storm |
|---|---:|---:|---:|---:|
| Land | 0.033 | 2.384 | 0.454 | 0.332 |
| Water | 0.017 | 1.360 | 0.496 | 0.191 |
| Sky | 0.352 | 3.416 | 1.502 | 0.482 |

Values are RGB byte RMS differences. Compared with `c3f742a`, all 384 camera samples matched on the four 8,200–702 m return passages. Every Clear frame matched byte for byte. All four passages returned to their starting pixels. Self-review of sampled frames found more distinct cloud tops and shaded gaps above Storm. Some grazing views still show grain and the dense interior can be featureless.

All 15 [structure views](../tooling/cloud-structure.mjs) matched poses. In the 10 km Storm view the horizontal and vertical luma differences at 16 px separation rose from 0.72 and 2.27 to 4.40 and 5.50 RMS in the central 720 × 360 patch. Noise also contributes. The median of seven draws with one-pixel readback increased from 16.6 to 18.6 ms there and from 19.7 to 23.2 ms in the 9.5 km Overcast view. Display pacing remains unmeasured.

### Forest and surf

The [screening draws](../tooling/landscape-cadence.mjs) on `469b336` used High, 1920 × 1080 at DPR 1 and maximum waves. Night's tropical canopy submitted 1,941 instances and 4,900 shadow casters compared with 930 and 4,272 at the Voyager forest. Voyager's breakers were the most expensive of four coast views, at 16.2 ms in Clear and 20.8 ms in Storm for draw plus readback. The other three ranged from 7.6 to 13.1 ms. All six sites used the mean terrain mesh for any visible water, with no additional deep-water swell triangles.

The following [native trials](test-method.md#performance-and-endurance) used visible Chrome 159.0.8154.113 on Apple M5 via ANGLE Metal. The two builds alternated order on Low fixed at 1920 × 1080, DPR 1. Each pass held W for 112 m at 100 m clearance after 100 warm callbacks. The initial cameras, settings and environment matched exactly before warm-up. All 10,643 motion samples in 24 passes were in focus. No capture, timer queries, readback or allocation tracking ran during movement. Power mode and physical refresh were unrecorded.

| Build | Site | Weather | Callback p50 / p95 / p99 / max (ms) | Max feedback gap (ms) | Dropped / partial reports |
|---|---|---|---|---:|---:|
| `e379be2` | Night canopy | Clear | 8.3 / 9.6 / 10.3 / 33.3 | 41.67 | 13 / 1,015 |
| `469b336` | Night canopy | Clear | 8.3 / 9.9 / 10.4 / 10.4 | 16.67 | 0 / 0 |
| `e379be2` | Night canopy | Storm | 8.3 / 10.1 / 10.3 / 33.2 | 16.67 | 10 / 1,017 |
| `469b336` | Night canopy | Storm | 8.3 / 16.0 / 17.1 / 17.8 | 16.67 | 87 / 1,240 |
| `e379be2` | Voyager breakers | Clear | 8.3 / 10.1 / 10.4 / 10.4 | 25.00 | 3 / 1,028 |
| `469b336` | Voyager breakers | Clear | 10.0 / 17.6 / 18.2 / 18.6 | 19.55 | 465 / 946 |
| `e379be2` | Voyager breakers | Storm | 8.3 / 9.8 / 10.3 / 10.4 | 25.00 | 3 / 1,023 |
| `469b336` | Voyager breakers | Storm | 16.3 / 17.9 / 18.3 / 24.7 | 16.85 | 552 / 832 |

Intervals show the worst value across three trials per row. No callback interval exceeded 33.3 ms. Feedback gaps are between distinct compositor timestamps. Dropped and partial pipeline reports are totals across each set of three. One sequence can have several reports. The higher callback p95 at the river mouth in both weathers motivated a separate test of the [inlet projection](#tidal-inlet). Displayed FPS remains unverified.

### Upload costs

The [separate moving diagnostic](../tooling/landscape-cadence.mjs) used High headless Chrome 159 on Apple M5 with the [bed optimization](#bed-evaluation), 1920 × 1080 and DPR 1. Each 112 m pass remained inside one terrain window. No terrain worker or replacement was pending during any sample. Placement queued at most one idle callback against the four-band limit. The longest slices exceeded the 5 ms target by up to 0.4 ms. They include the work to finish a group of cells or upload a batch.

| Approach | Weather | Peak submitted instances | Peak instance stream (bytes) | Buffer calls | Total CPU time in buffer calls (ms) | Idle slices | Longest slice (ms) |
|---|---|---:|---:|---:|---:|---:|---:|
| Night canopy | Clear | 1,975 | 55,468 | 260 | 1.3 | 19 | 5.4 |
| Night canopy | Storm | 1,974 | 55,440 | 247 | 2.8 | 22 | 5.4 |
| Voyager breakers | Clear | 1 | 28 | 243 | 1.0 | 13 | 5.0 |
| Voyager breakers | Storm | 1 | 28 | 213 | 0.4 | 13 | 5.1 |

These are main-thread calls to `bufferData` during motion. Individual calls took at most 0.1 ms at the available clock precision. The measurements exclude site setup and asynchronous GPU work. Other tests shared the device.

### Warmed flights

The [native flight](../tooling/continuous-flight.mjs) used Chrome 159 on Apple M5 via ANGLE Metal. Two frozen builds alternated order on the Aster automatic route, three warmed runs each in Clear and Storm. All twelve ran in visible windows with Low at fixed 1920 × 1080, DPR 1. Every motion sample was in the foreground. Adaptive scaling, recording, pixel readback, GL allocation tracking and timer queries were off. Power mode and physical panel refresh were unrecorded.

Each cell below gives the worst measurement across three runs. Launch is click to first moving submission. The callback columns show p50 / p95 / p99 / maximum in milliseconds. Motion excludes the idle pause between descent and ascent. No moving callback interval exceeded 33.3, 50 or 100 ms.

| Revision | Weather | Launch (ms) | Descent | Ascent | Motion |
|---|---|---:|---|---|---|
| `36154c2` | Clear | 6.7 | 8.3 / 10.3 / 10.4 / 24.9 | 8.3 / 10.2 / 10.4 / 16.9 | 8.3 / 10.3 / 10.4 / 24.9 |
| `61c2998` | Clear | 6.5 | 8.3 / 10.3 / 10.4 / 24.9 | 8.3 / 10.3 / 10.4 / 17.2 | 8.3 / 10.3 / 10.4 / 24.9 |
| `36154c2` | Storm | 6.7 | 8.3 / 10.3 / 16.7 / 25.0 | 8.3 / 15.0 / 16.7 / 18.8 | 8.3 / 10.4 / 16.7 / 25.0 |
| `61c2998` | Storm | 7.7 | 8.3 / 10.3 / 16.7 / 25.0 | 8.3 / 10.4 / 16.7 / 18.8 | 8.3 / 10.3 / 16.7 / 25.0 |

The [trace analysis](../tooling/presentation-feedback.mjs) separates renderer feedback and pipeline reports. Feedback counts and state totals below cover three descents and three ascents per row. Gaps are the largest intervals between distinct feedback timestamps within a phase.

| Revision | Weather | Feedback events | Distinct times | Largest gap (ms) | Partial reports | Dropped reports |
|---|---|---:|---:|---:|---:|---:|
| `36154c2` | Clear | 17,980 | 16,449 | 17.718 | 6,040 | 21 |
| `61c2998` | Clear | 17,963 | 16,707 | 25.000 | 7,647 | 37 |
| `36154c2` | Storm | 17,395 | 16,935 | 16.667 | 14,898 | 603 |
| `61c2998` | Storm | 17,433 | 16,927 | 16.667 | 14,975 | 569 |

All feedback events had valid begin-frame IDs and matching pipeline reports. No repeated sequence IDs were found within a phase. Multiple sequences can share a timestamp and partial reports can accompany full ones. The trace cannot establish whether a complete, distinct canvas image reached the display for each update. **Displayed FPS remains unverified.**

The [walking check](../tooling/ground-stream-soak.mjs) on `61c2998` made three moving terrain replacements in each weather at 4.7 m/s. All 3,377 measured render entries had 2 m clearance. The largest eye correction was under 0.001 mm. The Clear and Storm callback p50 / p95 / p99 intervals both measured 8.3 / 10.2 / 10.4 ms. Their maxima were 24.9 and 25.2 ms. No callback interval exceeded 33.3 ms. The longest swap through draw submission took 7.3 ms in Clear and 7.1 ms in Storm. Both walks stayed in focus. These single walks are separate from the twelve flights.

### First use

In visible Chrome 159 on Apple M5, Low 1920 × 1080 Clear, the first descent on `36154c2` had a 116.7 ms callback interval near 12.8 km and a 49.9 ms interval near 690 m. The revised first flight peaked at 18.1 ms. The next original run peaked at 16.8 ms. All three used fresh browser profiles without a warm-up and recorded zero background motion samples. These runs cannot separate driver caching from the change. The first run's 3,222 descent feedback sequences shared 3,048 distinct timestamps. A separate warmed run also included partial pipeline reports. Distinct displayed canvas frames remain unverified.

The [first-use diagnostic](../tooling/first-use.mjs) used fresh shader variants in four alternating pairs on the same M5, in headless Chrome 159 at Low 1080p. It compared each first draw plus one-pixel readback with four repeats. Startup includes navigation, GPU preparation and first readback.

| Measurement in ms | `36154c2` | Prepared at startup |
|---|---:|---:|
| Startup median | 354.2 | 468.5 |
| First reflection at 12,999 m | 97.3–106.0 | 11.4–11.6 |
| First forest at 600 m | 37.2–37.5 | 6.5–7.3 |

With the normal shaders, all 14 fixed [comparison views](../tooling/prop-batch-views.mjs) reproduced the original RGBA buffers exactly. One 57.42 s stability cycle restored the same settled resource counts and byte totals as the sixth extended run. All 11 framebuffer checks passed. Worker comparisons, terrain recovery, deliberate context loss, cloud shadows and delayed placement reversals passed separately.

### Open ocean horizon

The 7 m High gallery image on `c7ab5cc` had a dark line on each side of the horizon at row 418. Each line spanned 46 pixels. The [ocean check](../tooling/sea-limb-smoke.mjs) traced them to the background sphere filling pixels above the opaque water mesh. Across four presets at 1920 × 1080 in Clear, 41 of 60 views had differences from the local silhouette, totalling 5,438 pixels with up to 110 levels of channel error. During the 7 m High tilt and turn, 54 of 96 frames showed the issue, totalling 6,003 pixels.

With the mesh alone defining the opaque surface, every static mask and color buffer matched the local pass exactly. No column had a sky gap, and the maximum tangent residual in 115,200 columns was 0.89 px. All 96 moving images matched their respective local passes. The swell continued moving. The first video export read the canvas after Chrome cleared it, so we recaptured inside the rendering callback and checked all frame hashes for uniqueness. In a separate High comparison the median of nine redraws with a one-pixel readback changed from 5.5 to 5.6 ms. Headless Chrome 159 on Apple M5 shared the device with other checks.

### Background depth testing

Against `d2fe560` in headless Chrome 159 on Apple M5, [27 fixed 1080p comparisons](../tooling/prop-batch-views.mjs) matched every RGBA byte. The 96 [ridge flight](../tooling/ridge-motion.mjs) PNGs also matched exactly. The masks showed no through-holes. The table gives median milliseconds over twelve draws, each followed by a one-pixel readback after three warmups. The stability run shared the machine.

| Scene | Background first | Depth tested when opaque |
|---|---:|---:|
| High tropical forest, Clear | 15.65 | 12.05 |
| High tropical forest, Storm | 22.90 | 17.95 |
| Low tropical forest, Storm | 11.55 | 9.15 |
| High coast, Clear | 24.00 | 15.30 |
| High coast, Storm | 33.90 | 30.80 |
| High swell, Storm | 18.45 | 14.10 |
| High mountain, 4,200 m | 31.85 | 25.15 |
| High mountain, 4,201 m | 31.85 | 34.30 |
| High sky | 13.80 | 14.05 |

The blended view at 4,201 m still draws the complete background first. Sky-facing and orbital views have little or no covered area to reject. The Storm coast and mountain approach remain expensive. These timings do not establish presentation rate.

### Foliage overdraw

The [layer count](../tooling/prop-overdraw-smoke.mjs) compares `e584b85` with `6bcf6f4` on Aster, Chrome 159, Apple M5, 1920 × 1080 at DPR 1 in Clear. Before depth testing, the table gives mean prop fragments per screen pixel at rasterization and after the shader discards holes and faded geometry. It includes bare pixels. The p95 and maximum columns use all incoming prop fragments on the newer build.

| View | Incoming before → after | Kept before → after | p95 | Maximum |
|---|---:|---:|---:|---:|
| High mixed stand | 5.23 → 5.62 | 4.46 → 3.82 | 19 | 98 |
| High forest edge | 4.56 → 4.92 | 3.86 → 3.32 | 18 | 55 |
| High tropical | 8.50 → 9.07 | 7.23 → 6.47 | 28 | 93 |
| High canopy at 100 m | 0.62 → 0.63 | 0.52 → 0.52 | 4 | 24 |
| Low mixed stand | 3.35 → 3.64 | 2.71 → 2.17 | 12 | 41 |

Anchoring the sprays increased triangle coverage. In the tropical view the tree foliage alone covered 7.25 layers on average, of which 4.79 survived the cutouts and fade. The mixed stand repeated exactly after Low on both builds. A trial moving the discards before lighting changed 22 channel values by one level across 13 full frames. In six alternating rounds of nine timed draws after two warmups, the largest median reduction was 0.4 ms in the mixed stand and the largest increase was 0.3 ms at the night forest edge. These include one-pixel readback. The trial was dropped.

### Visible instances

Against `7a84eb5`, Chrome 159 on Apple M5 returned identical RGBA bytes at all [13 fixed poses](../tooling/prop-batch-views.mjs) and identical PNGs through the [96-frame forest walk](../tooling/forest-smoke.mjs). Both runs used fixed 1920 × 1080. All four presets were sampled. Color submissions exclude the shadow passes.

| High view | Prop draws before → after | Triangles before → after | Upload bytes | Draw and readback ms before → after |
|---|---:|---:|---:|---:|
| Mixed forest | 349 → 14 | 1,626,979 → 502,428 | 66,052 | 17.0 → 16.1 |
| Tropical forest | 237 → 10 | 1,933,910 → 650,756 | 78,820 | 17.6 → 16.4 |
| Coast | 144 → 8 | 451,230 → 142,324 | 30,744 | 25.9 → 25.4 |
| Canopy | 282 → 9 | 1,223,885 → 224,641 | 26,012 | 15.8 → 14.4 |

These are upper medians of twelve headless redraws with a one-pixel readback. Timing varied under concurrent test load. The Low ridge and orbital controls each increased by 0.1 ms. The coastal view remained expensive after culling. Display performance needs a separate foreground run.

### Wind-shaped trees

The [exposed slope test](../tooling/wind-pine-smoke.mjs) compared five High 1080p views against `53f8b9d` in Chrome 159 on Apple M5. All five camera poses, selected root coordinates and random variation values matched. Within 120 m of the two Voyager Reed sites, 42 of 46 and 38 of 47 mature conifers showed the wind-shaped form. The other stands had nine of 21 at Night Reed and four of 22 at Aster Vale. The first Voyager pine shortened from 14.99 to 9.45 m. The paired 96-frame walks retained 2 m clearance. Changing wind time moved the foliage and rewinding reproduced each still exactly.

The new form added one or two color draws per view. At the first Voyager site the visible props went from 434,190 to 428,498 triangles. Median draw plus synchronized readback changed from 23.60 to 24.55 ms over eight draws on a shared device. The [worker test](../tooling/ground-worker-smoke.mjs) matched all seven terrain and instance sets, including the exposed stand. [Root checks](../test/surface-props.test.js) recovered the same trees after translating the frame by 311 m east and 127 m south. Wind exposure is a local terrain approximation. The test does not rate whole-forest motion or the long-range canopy transition.

### Distant canopy

The [canopy check](../tooling/canopy-smoke.mjs) used High 1920 × 1080, Clear, on Aster in Chrome 159 on Apple M5. At 1,800 m on `b25faa8`, changing vegetation density had no effect on the sampled pixels. In the revised build the response correlated with packed tree counts at 0.934 in temperate forest and 0.778 in tropical forest across 225 squares each. Half density produced a smaller response than full density. Zero matched disabled in every sampled channel. The desert control remained byte-identical across builds.

The first version projected distant stands at sea level, producing radial streaks in the 9.5 km blend. After correcting the sample radius, the canopy responses of the two passes correlated at 0.988 and 0.929 respectively over 518,400 pixels per site. Self-review of the approach found clearer forest openings. Groups of crowns still look flat at grazing angles. The 96-frame approach and reversal reproduced its first frame exactly.

In separate runs the median of seven draws with one-pixel readback rose from 8.9 to 9.9 ms at the 1 km temperate approach and from 7.7 to 10.7 ms at 9.5 km. Computing the hidden orbital canopy at low altitude had cost 12.4 ms total at 1 km. Skipping it reduced that overhead. Poses and submitted instance counts matched across all six views. These measurements exclude display timing.

### Endpoint draws

At touchdown and return to orbit the flight controller renders twice inside one animation callback. A [browser observer](../tooling/endpoint-smoke.mjs) captured each pair in Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. On `c7ab5cc` the second draw advanced simulation time by 1.1 and 0.5 ms on Automatic in Clear and by 0.4 and 0.3 ms over the selected ocean site in Storm. At a 900× day rate the largest change corresponded to 0.99 seconds of solar time. The pose was already within tolerance.

With the shared timestamp all four pairs had identical solar time, simulation time, sun vector, weather and exposure. Maximum eye displacement was 3.29 µm at the ocean site. All basis changes were below 0.000001° and the lens did not change. Both flights reached 2 m within 1 µm, grounded on land and hovering over water. Both returned to 50,000 km. The controller test also advances a simulated wall clock during draw submission.

### Default round trips

The [continuous flight harness](../tooling/continuous-flight.mjs) used pinned `c3f742a`, Aster, Automatic, High 1920 × 1080 at DPR 1 in headless Chrome 159 on Apple M5, ANGLE Metal. Each weather ran twice in one tab without resetting. The four walks measured 120.26–120.29 m at median 4.7 m/s. Each lifted to 15.08 m and landed with Tab at 2 m within 1 cm. All 12 walking replacements used staged placements. Eye corrections stayed below 0.001 mm. Both tabs recovered their original tracked GL allocation counts and bytes on both returns, with zero context losses or incomplete framebuffer checks.

Each ascent and descent sampled all eight altitude bands within 10% of target. The longest flight callback intervals were 16.8 ms in Clear and 33.4 ms in Storm. The two Clear canvas recordings decoded to 2,447 and 2,445 frames over 81.58 and 81.53 s. The two Storm recordings decoded to 2,446 and 2,443 frames over 81.60 and 81.58 s. Encoded timestamps increased throughout, with maximum gaps of 94, 98, 104 and 106 ms respectively. The recorder can omit visual events between frames. These checks do not establish display rate or replace a normal-speed visual review.

### Integrated flights

Two further sets of [round trips](../tooling/continuous-flight.mjs) used Aster Automatic, High fixed 1920 × 1080 at DPR 1 in headless Chrome 159 on Apple M5. Each row represents one trip with the normal walk, manual lift, Tab landing and return to orbit. The second trip used the same tab. All eight altitude bands were observed in both directions. Each build had 12 walking swaps with staged placements. Each return restored the tracked GL resources.

| Revision | Weather | Trip | Largest ascent or descent callback gap (ms) | Decoded frames | Largest video gap (ms) | Dropped at 1× replay |
|---|---|---:|---:|---:|---:|---:|
| `c7ab5cc` | Clear | 1 | 66.7 | 2,134 | 500 | 4 |
| `c7ab5cc` | Clear | 2 | 16.8 | 2,446 | 51 | 0 |
| `c7ab5cc` | Storm | 1 | 33.5 | 2,446 | 136 | 0 |
| `c7ab5cc` | Storm | 2 | 50.1 | 2,425 | 137 | 173 |
| `961f77b` | Clear | 1 | 16.8 | 2,448 | 52 | 0 |
| `961f77b` | Clear | 2 | 16.8 | 2,445 | 52 | 107 |
| `961f77b` | Storm | 1 | 33.5 | 2,448 | 101 | 3 |
| `961f77b` | Storm | 2 | 33.5 | 2,444 | 84 | 61 |

On `961f77b` the walks measured 120.25–120.26 m at median 4.7 m/s, with eye corrections under 1 µm. Each lift reached 15.08 m before the return to 2 m. Including ground activity, the longest callback interval was 83.4 ms in Storm. All 9,785 frames decoded with increasing timestamps and no flat images. In sampled frames I saw similar patches of grass and exposed earth during the walks. In Storm the distant cloud cover looked speckled during ascent at 74–77 s.

Other tests overlapped capture and playback, especially the first set of flights. During the half-second recording gap ending at 38.85 s, the controller still logged 30 animation callbacks. The [player](../tooling/playback-realtime.mjs) finished all eight files without a wait, seek or stall after playback started. The table separates callback intervals, encoded timestamps and the player's dropped frames. These runs cannot establish a change in display performance.

### Recording playback

A second four-flight set on `651d35a` used the same Aster Automatic settings, Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. The walks measured 120.28–120.31 m at median 4.7 m/s. All twelve walking swaps had staged plants. Both tabs repeated the lift, landing and return to orbit. The two Clear clips had 2,447 and 2,446 frames with maximum timestamp gaps of 131 and 113 ms. The two Storm clips had 2,446 frames each with maximum gaps of 118 and 135 ms.

The [normal-speed check](../tooling/playback-realtime.mjs) played these four recordings and the [sunset tour](#sunset-approach) through to the end in headless Chrome. No waits, stalls or seeks were logged after playback began. Elapsed time and media duration differed by less than 35 ms per file. Chrome reported 1, 1, 0, 167 and 6 dropped playback frames respectively while other tests ran. Replaying the same second Storm file separately dropped 39. These are decoding and playback results. They cannot establish game display rate.

In self-review, sampled frames around the eight largest separated changes per clip showed foliage passing the camera during the walks, rapid changes in apparent cloud scale, and the coast and water reflection during the tour. The tour recording includes a change from the startup globe to the opening shot at 0.05 s. No intervening loading screen was apparent. The grassland between plants looked unusually flat. This inspection samples images from each recording. A viewer's uninterrupted visual review is still open.

### Survey flights

The [landmark journey](../tooling/landmark-journey.mjs) ran on both [survey seeds](#six-seed-survey) in Chrome 159 on Apple M5, High 1920 × 1080 with Partly cloudy. A 400 km pick produced temperate forest at 55.242115° N, 10.002037° E on the first seed and grassland at 34.963120° N, 37.979052° E on the second. All four arrivals were within 1 cm of their selected point at 2 m clearance. Each run walked upstream, flew out and back at about 100 m clearance and returned to 50,000 km with the selection intact.

| Build and seed suffix | Walk (m) | Out / back (m) | Distance from liftoff after flight (m) | Mesh changes | Max eye correction (mm) | Matched objects |
|---|---:|---:|---:|---:|---:|---:|
| `76c7500` · f82229cb90 | 1,012 | 50,041 / 50,066 | 25.02 | 66 | 0.122 | 1,114 |
| `45373f8` · f82229cb90 | 1,010 | 50,052 / 50,067 | 15.56 | 83 | 0.233 | 1,114 |
| `76c7500` · c56a77f85c | 1,010 | 50,055 / 50,063 | 7.13 | 64 | 0.600 | 902 |
| `45373f8` · c56a77f85c | 1,010 | 50,067 / 50,068 | 0.99 | 78 | 0.221 | 903 |

Object comparisons used the same 60 m plot centred at each run's liftoff. Real-time key release changed the plot centre slightly between runs. Every sampled ID, kind, size and variation matched on return within its run. The same ground point stayed dry with at most 0.82 mm difference in height. No sampled ground penetration or loss of contact occurred. Maximum callback gaps were 290–429 ms with other jobs running. Continuous image tracking and independent review remain open.

### Landmark visibility

On `34bc614`, six High 1920 × 1080 flights repeated the bank selection, 1 km walk, 50 km flight each way and ascent in Chrome 159 on Apple M5. At 6,393 sampled poses, the [visibility probe](../tooling/landmark-visibility.mjs) compared the Clear and Partly cloudy centre pixels of 12,272 projected landmarks. The first surface depth agreed across weather for every pair. All 2,492 direct canvas spot checks matched the diagnostic RGB bytes exactly. The reported counts below require surface depth within tolerance **and** cloud opacity at most 25/255.

| Seed | Projected samples | Open mouth | Open bend | Open ridge | Canvas checks |
|---|---:|---:|---:|---:|---:|
| Aster | 1,867 | 91 | 15 | 34 | 378 |
| Voyager | 2,168 | 45 | 40 | 10 | 436 |
| Night | 1,550 | 20 | 8 | 0 | 314 |
| 123 | 2,414 | 25 | 33 | 12 | 496 |
| Survey-f82229cb90 | 2,142 | 24 | 29 | 15 | 436 |
| Survey-c56a77f85c | 2,131 | 39 | 21 | 77 | 432 |

Depth agreed with the anchor for 552 samples, including 538 with open sky along the ray. Another 8,874 first hits were nearer, 2,011 farther and 835 had no local depth. Night's ridge had 153 nearer hits and 37 without local depth. A slope at a grazing angle can shift the sampled hit. These are measurements of individual rays. They cannot establish recognition of a whole landmark or continuous visibility between samples.

Across 519 replacements, 657 paired projections shifted by less than 0.000065 px. Peak same-time eye correction was under 0.265 mm. All 5,533 sampled object identities matched on return. A shorter Aster repeat with the subsequent foreground clipping change matched all 142 direct RGB checks. These instrumented flights include extra renders and readback.

### Dry ridge

The earlier selector measured a drop to the bed under a tributary on Night. A separate 2.5 km diagnostic on `82e9a99` showed that the apparent crest was a riverbank. The [selector](../tooling/landmark-projection.mjs) now requires dry terrain at the centre and 1 km to either side. The other five seeds retained their anchors on that build. Old logs still use their original selection rule. An attempt to approach the new Night crest with 1,050 m clearance found no open, depth-aligned centre on the near side in 31 samples.

On `aster-3.13` the dry crest was 1,493 m above sea level with at least 45 m of drop on both flanks. The [extended Night flight](../tooling/landmark-journey.mjs) used High 1920 × 1080 in Chrome 159 on Apple M5. It walked 1,007 m, flew 50 km out and back at about 100 m clearance and returned within 18.89 m with 1,027 of 1,027 root identities matching. An additional crossing at 221 m clearance confirmed the crest from both sides. Five of 42 near-side and 12 of 41 far-side samples met the original cloud and depth limits.

The trip continued to orbit with the original bank selected. In total 33 ridge, 28 mouth and 19 bend observations met both limits. All 456 direct RGB checks agreed. Across 90 terrain swaps, 102 paired projections moved less than 0.0005 px and the largest same-time eye correction was 1.64 mm, rounded up. This supplements the valley route with a dedicated crossing. It does not show uninterrupted ridge visibility from the river.

### Landmark projections

The [projection check](../tooling/landmark-projection.mjs) used the original logged camera axes and generator for each High 1080p journey. For each seed it tracked the centre of the outlet, the strongest turn in the next 8 km upstream of the selected bank, and a nearby crest with ground falling away on both flanks. The width test uses the channel width or the 2 km crest section and assumes a face-on view.

| Build | Seed | Samples | Replacements | Pairs in view | Maximum shift (px, rounded up) |
|---|---|---:|---:|---:|---:|
| `b25faa8` | Aster | 1,562 | 86 | 96 | 0.000011 |
| `b25faa8` | Voyager | 1,574 | 83 | 118 | 0.000006 |
| `b25faa8` | Night | 1,559 | 82 | 80 | 0.000514 |
| `b25faa8` | 123 | 1,574 | 82 | 100 | 0.000024 |
| `45373f8` | Survey-f82229cb90 | 1,653 | 83 | 109 | 0.000042 |
| `45373f8` | Survey-c56a77f85c | 1,816 | 78 | 106 | 0.000043 |

Across 494 terrain replacements, all 609 projected points with a centre in frame and a nominal width of at least four pixels met those conditions on both sides. The check includes potentially hidden landmarks. It measures the shift caused by the camera handoff only. Terrain occlusion, cloud cover and the actual rendered contours need separate comparisons.

### Landmark journeys

The [input-driven run](../tooling/landmark-journey.mjs) used `b25faa8`, Chrome 159 on Apple M5, High 1920 × 1080, Partly cloudy. Each journey selected the Reed bank at 400 km, descended, walked upstream, lifted to 99.75–101.60 m, flew out and back, and climbed to 50,000 km with its original selection. Return errors below measure distance to the low-flight start after braking. All landings were within 1 cm of their selected point.

| Seed | Walk (m) | Out (m) | Back (m) | Return error (m) | Matched instances | Swaps |
|---|---:|---:|---:|---:|---:|---:|
| Aster | 1,008.38 | 50,054.27 | 50,055.25 | 0.99 | 1,134 | 86 |
| Voyager | 1,010.26 | 50,052.65 | 50,056.21 | 3.56 | 1,126 | 83 |
| Night | 1,008.01 | 50,058.56 | 50,058.78 | 0.24 | 1,022 | 82 |
| `123` | 1,008.79 | 50,058.59 | 50,053.22 | 5.37 | 230 | 82 |

Across 333 replacements the largest same-time eye correction was 1.83 mm. No sampled walking eye left the 2 m ±1 cm range. No refusal, collision, wet/dry change at the revisit, missing root, pending terrain on return or browser error was recorded. All 3,512 roots checked within 60 m matched in cell, kind, size and variation with less than 5 cm position error. The first two runs printed the revisit summary only to the console. Subsequent runs also retain it in the JSON file.

These headless sessions ran in pairs alongside other diagnostics. The longest observed callback interval was 286.7 ms. The run logged controller state and screenshots at stops. It leaves continuous visual tracking of the bend, ridge and outlet, the clear-weather comparison and independent playback review open.

### Fast reversals

The [delayed placement check](../tooling/prop-reversal-smoke.mjs) returned to the original view four times before allowing queued work to run. On `963ed3a` an obsolete callback replaced the active vegetation and stone buffers. At 2 m in tropical forest, 2,612 visible instances fell to 475. The first draw after release changed 1,460,552 pixels there, 903,968 over temperate forest, 87,455 over the Aster Vale ridge and 79,429 at the land site.

The callback now drops its destination when the eye returns inside the active window. All four 1920 × 1080 High buffers in Chrome 159 on Apple M5 matched exactly, including the first draw after release. No repair was queued. A further reversal followed by movement 925 m west before release rebuilt each active band at the latest requested position. At most one callback per band was pending throughout.

### Moving vegetation windows

The [landmark journey](../tooling/landmark-journey.mjs) on `bfd171f` covered 1,007 m on foot and 50,041 m out and 50,048 m back in low flight on Aster. It returned within 6.77 m of the flight start and retained the pin through ascent. The largest eye correction across 88 swaps was below 1 mm. All 88 exceeded the previous 28 m limit for using prepared vegetation.

For a shorter comparison, each run walked 1 km and flew two 5.5 km legs on Aster in headless Chrome 159 on Apple M5, High 1920 × 1080, Partly cloudy. Times measure the terrain commit through placement and instance upload submission. Each entry gives nearest-rank p50 and maximum in ms for one run.

| Phase | Swaps per run | `bfd171f` | Independent windows |
|---|---:|---:|---:|
| Walk | 6 | 56.8 / 196.1 | 9.2 / 11.6 |
| Outbound | 4 | 52.8 / 61.0 | 10.3 / 21.9 |
| Inbound | 3 | 52.2 / 58.0 | 12.9 / 42.3 |

On the revised walk, all six swaps used worker trees and stones with cached saplings and ground cover. On the return visit each build reproduced all checked instances within 60 m of its flight start (1,133 on the original and 1,135 on the revision). The two starts differed slightly because of input timing. The [paired readbacks](../tooling/props-swap-pixels.mjs) matched exactly on 12 fixed poses, including mixed sources and fully cached placements. Other checks shared the device. Browser callback gaps still reached 166.8 ms on the revision, including time outside swaps. Displayed FPS remains unverified.

### Glacier surface

The [glacier probe](../tooling/glacier-smoke.mjs) used High 1920 × 1080, Clear in Chrome 159 on Apple M5. Against `64d0730`, both face and margin views improved in self-review. Blue ice, exposed rock, pale snow and the margin are distinguishable. The first fracture pattern produced conspicuous loops. The revised pattern uses tapered splits, though the spacing still looks regular in places. Powder detail on the adjacent slopes is subtle.

The two close sites changed from tundra to snow and ice. The surface rose 39.94 m on `123` and 108.98 m on Voyager. These visits compare equal clearance at different elevations. The number of packed instances within 45 m fell from 122 and 164 respectively to zero. At fixed time, the 96-frame sequence on `123` moved 1.4 m and back, held 2 m clearance within 1 cm and reproduced its first image exactly.

Median draw and one-pixel readback over seven calls at the matched Voyager face went from 11.0 to 12.1 ms. The first implementation took 24.6 ms. Sharing the drainage calculation and changing the fissure model reduced that cost. Other sessions shared the device. The result excludes independent review, presentation timing and a continuous crossing of the ice margin.

### Cold headwaters

The [headwater profiles](../test/headwaters.test.js) on `aster-3.6` found a broad valley floor, snow on both flanks and a high headwall on Voyager Reed and `123` Reed. The former channel cutoff on `123` produced a 171.46 m height step in 20 cm of travel. After extending the blend, the same interval changed by 9 cm. This correction affects warm river sources too.

On the 500 m [landscape grid](#landscape-route-coverage) at Voyager Reed, snow candidates increased from 0 to 1,872 and forest samples fell from 10,823 to 8,127 out of 11,323 land points. Maximum elevation rose from 1,727 to 4,306 m. Reed on `123` reached 4,467 m and remained too cold for forest. The six warm catchments had no snow candidates in either version.

The [browser comparison](../tooling/headwater-smoke.mjs) used Chrome 159 on Apple M5, High 1920 × 1080, Clear. Compared with `d13bd6b`, Voyager's 760 m approach improved in self-review. Peaks frame the inlet and the valley opens downhill on return. The channel head still looks rounded and the forest disappears at distance. The two cold rim views had different elevations at the same clearance and are excluded from matched comparisons. At the Voyager valley pose, submitted ground triangles rose from 114,298 to 257,185 and the median of seven draws with one-pixel readback rose from 7.5 to 12.0 ms. These timings do not establish presentation rate.

### Lake rims

The [rim scan](../test/inland-water.test.js) found raised riverbanks just inside the lake outline on 1,356 of 11,520 bearings with `aster-3.4`. The worst bed was 17.44 m above lake level. With `aster-3.5`, all 34,560 inner samples were underwater. Every lake had one upstream inlet and one downstream outlet. Each dry rim sample was above lake level. This checks the immediate rim. Lower ground can occur farther beyond the rim.

Chrome 159 on Apple M5, High 1920 × 1080, Clear, showed water but labeled all eight [rim probes](../tooling/lake-rim-smoke.mjs) as land on `6825d17`. The eye was 18.61–18.70 m above lake level. On the corrected bed all eight reported inland water and held the eye within 1 mm of 2 m with waves at both 0 and 3. No object roots were found within 25 m. A separate [controller descent](../test/target-controller.test.js) to the Aster Reed probe confirmed water before launch and arrived in hover mode.

### Ridge shadows

With `aster-3.13`, the original Aster edge check at 13.10 solar hours failed on both the pinned `08da061` and the moving sunlight build. Both measured mean shadow attenuation of 240.68 on objects and 224.32 on terrain. The comparison retains that darker view and adds the edge three solar minutes later, at 187.05 and 206.30 respectively. Both builds passed the five-view check. The new full-color traversal returned through 48 identical pairs.

The [light comparison](../tooling/ridge-light-smoke.mjs) used High 1920 × 1080 in Chrome 159 on Apple M5. Previously only the terrain pass read the ridge map. In deep shade all 32,828 Voyager and 75,140 Night object pixels in the central crop received full ridge attenuation, matching the ground. Under direct sun the same Night objects averaged 0.043 levels out of 255 and none exceeded half attenuation. At the Aster shadow edge the mean was 179 on objects and 151 on ground. The two sets cover different areas and heights. Turning shadows off yielded zero throughout. Moving the map away and back reproduced every crop.

In the full-color views the mean green level in the shaded Night crop fell from 37.34 on `1f99886` to 36.26. The direct sun control remained 58.51. The 96-frame Aster traversal returned through 48 identical frame pairs on each build. With other tests running, the median of twelve draws with one-pixel readback rose from 8.50 to 8.80 ms at the edge and from 9.60 to 12.60 ms in the shaded Night view. These are diagnostic timings.

### Canopy shade

On `e379be2`, trees cast a diffuse shadow on the gravel but left direct solar reflections at full strength. In the [canopy check](../tooling/canopy-walk-smoke.mjs), 2,610,529 fully shaded ground samples had measurable direct highlights with shadows disabled. Enabling shadows previously left the same highlights. With the new shading, the isolated direct contribution rounded to zero at all those samples. The shader preserves sky reflections and ambient light.

At 676,672 partially covered samples with measurable, unsaturated highlights, mean absolute error against the unobstructed reflection multiplied by the visible fraction of the sun fell from 9.48 to 0.27 diagnostic levels on Aster and 4.65 to 0.28 on Voyager. Among 4,458,517 samples classified as open, the largest difference from disabling shadows was one level. The diagnostic amplifies direct highlights by 16 before quantization to eight bits. It measures the response to shadow coverage, not the physical accuracy of that coverage.

Chrome 159 on Apple M5 ran High at 1920 × 1080 in Clear. Both builds repeated each of the 22 fixed views exactly after cycling shadows. In two 144-frame walks, exposure stayed at 1, all paired camera and environment samples matched and the eye stayed 2 m above the mesh over 27.81 m of travel. In self-review the change was subtle at normal exposure. Individual pebbles remained visible under trees. The young firs and reed heads still had angular outlines. These six-second sequences use a stepped clock.

### Moving sunlight

The [solar sweep](../tooling/shadow-time-smoke.mjs) tested Aster at High 1920 × 1080 in Chrome 159 on Apple M5. At 90× the previous temperate forest refreshed its light maps on only three of 144 ticks. The close tile now follows each light change, with filtered depth comparisons for thin blades. The table counts the largest number of pixels with an eight-level change in the shadow contribution between adjacent ticks. Each crop has 518,400 pixels.

| Morning scene | 90× on `3e586c3` | 90× revised | 900× on `3e586c3` | 900× revised |
|---|---:|---:|---:|---:|
| Temperate roots | 11,787 | 2,790 | 17,585 | 4,976 |
| Grassland | 4,150 | 39 | 4,521 | 40 |
| Tropical roots | 0 | 0 | 3,046 | 2,824 |

All 576 changed poses drew shadow casters. All six static repeats reused the maps, and the 48 full-color return frames matched exactly. The 900× temperate clip showed a steadier progression across the ground, though thin shadows still changed abruptly in places. In tropical shade at 900× peak RMS **increased** from 1.105 to 1.150 levels. Updating both tiles continuously cost 9.4 ms median in the 90× tropical view. With the wide tile cached, medians across the six views were 7.7–8.7 ms compared with 7.4–8.0 ms before, including readback. A repeat with clip capture and other checks running ranged from 8.2 to 9.3 ms. Early shader warmup produced GL error 1282 until the shadow sampler was assigned its own texture unit for the startup draws.

### Contact shadows

The [contact probe](../tooling/contact-smoke.mjs) compared five matched Aster views against `00a6cc9` on Chrome 159, Apple M5, High 1920 × 1080. With wind off, enabling shadows darkened **105,222** pixels by four or more green levels in the 960 × 960 grass crop, up from zero. The rock shadow changed from a broad blur to a tighter patch extending away from the sun. The average green change rose from 2.57 to 4.33 levels around the roots and from 0.38 to 6.22 in the crown. The backlit tree now shows shaded forks and brighter exposed leaves. Thin blade tips can still cast broken shadows.

At wind 3, 12,486 grass pixels changed by at least four levels across 0.5 s while the corresponding unshadowed values stayed constant. The 96-frame sequence rewound exactly. All five views repeated the green channel after a 5 m east and 4 m north detour. The wind pass used 4–8 draws and 4,029–37,799 triangles. With still air and a fixed pose, the second frame reused both depth tiles. Per-view upper medians of eight 960 × 960 readbacks including rendering ranged from 8.2 to 16.2 ms, previously 7.1 to 16.2 ms.

All twelve staged versus fresh placement checks matched pixel for pixel. The forest replay returned to the original High view after quality changes. One stability cycle restored the initial tracked allocation counts including the extra buffer. A longer run on this resource layout remains open.

### Woodland floor

The [floor check](../tooling/floor-smoke.mjs) used High 1920 × 1080, Aster, Clear, Chrome 159 on Apple M5. In self-review against `8be1109`, the 2 m stand and close views improved. The former smooth green gaps between clumps now show damp earth, moss and individual fallen leaves. Grass blades and shrub leaves still appear angular. The desert control was byte-identical. Both 96-frame sequences cover 1.4 m out and back at 24 Hz, ending at the starting position. Clearance stayed within 1 cm of 2 m.

The first implementation let a height change under a fixed eye shift the litter. After a 32 m change of terrain origin, luminance error at 1,681 fixed directions fell from 8.94 to 1.55 levels RMS on a 0–255 scale with radial projection. The nearest tested 2 px offset gave 6.51. Eight small walking steps scored 1.44–2.21 versus 19.43–25.20 at the original screen pixels. Mesh differences, lighting and filtering all affect this comparison.

The median of nine draw and one-pixel readback times rose from 6.9 to 8.4 ms looking down without plants and from 11.6 to 13.7 ms in the stand. These diagnostic samples include synchronization. The forest return, seven terrain detail controls and six Reed views passed separately. Large-scale motion and display performance remain unverified.

### Scree and sand

The [ground check](../tooling/floor-smoke.mjs) used Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1 in Clear morning light. All ten camera poses and environments matched `54479df`. In self-review the Aster bench at 3,023 m gained angular chips among patches of soil and grass. The previous material looked almost uniform. The canyon apron lost its smooth rounded stones and fine diagonal striping. The dune kept its ripples. Snow at the 123 ridge retained the same measured detail contrast.

At each of nine downward views the probe compared 1,681 fixed directions. After rebuilding the mesh 32 m east, the ratio of tracked luminance error to the best 2 px offset fell from 0.97 to 0.21 on the apron, 0.82 to 0.44 on the dune and 1.04 to 0.13 on the bench. Low contrast limited the original bench comparison. The first revision still reached 0.55 during a step and 0.54 after a rebuild. With softer height gradients and finer sand, all 72 step ratios were below 0.47 and all nine rebuild ratios below 0.45. Eye drift stayed below 6 µm. All 144 pairs matched exactly on the three 96-frame fixed-time reversals.

The extra detail costs time. Median draw plus synchronized readback across nine draws rose from 7.1 to 9.2 ms on the apron and 4.8 to 7.1 ms on the bench. The Node suite overlapped part of the second run. These figures do not isolate GPU time or measure display cadence.

### Wind-packed snow

In Chrome 159 on Apple M5, the two Clear morning views of seed `123` retained a visible grid on `d768410`. With wind-aligned drifts, the [32 m measurement](../tooling/strata-smoke.mjs) over 446,294 samples fell from 6.19% to 1.14% on average. The peak fell from 8.90% to 2.05%. At 240 m and 1 km RMS luma contrast rose from 1.13 and 2.27 to 5.05 and 5.73 levels. The ten mostly bare rock views changed by less than 0.012% in contrast. Only Night had a measurable change there. I could see a band of textured snow wrap around the ridge at 240 m. The distant slope still looks soft.

The [ground check](../tooling/floor-smoke.mjs) used High at 1920 × 1080 on both glaciers and adjacent snowfields. After rebuilding 32 m east, the ratio of tracked luma error to the best 2 px offset fell from 0.88 to 0.19 on the ice on seed `123` and from 0.95 to 0.07 on Voyager. Improving crack precision alone left the ratio above 0.83. Sampling the slope on both sides of each vertex stabilized the lighting. Both snowfield ratios were below 0.11. Across 32 walking steps all ratios were below 0.26. The eye moved less than 1 µm on each rebuild. On seed `123` all 96 frame pairs repeated exactly on the two walks. In self-review the cracks passed across the frame smoothly. The snow had less contrast than exposed ice.

Median times over nine draws with a one-pixel readback changed from 6.9 to 8.6 ms on ice and 5.9 to 7.3 ms on snow on seed `123`. The Voyager samples rose from 8.1 to 8.8 ms and 5.9 to 17.6 ms. Other Chrome checks overlapped some of these draws. In an isolated repeat the four medians were 8.0, 6.9, 8.5 and 7.0 ms in the same order.

### Rock faces

The [rock check](../tooling/strata-smoke.mjs) compared twelve matching High views at 1920 × 1080, DPR 1 in Clear morning light on Chrome 159, Apple M5. At 240 m and 1 km over Voyager, a square pattern covered the steep face on `0f9318b`. A first rotated grain replaced it with regular stripes. With folds and downhill fractures, the mean 32 m modulation across three planet axes in ten views fell from 4.92% to 0.80% over 2,237,168 samples per build. The maximum fell from 9.49% to 1.73%. Both 123 snow histograms stayed identical. Voyager's RMS luma contrast rose from 7.31 and 7.54 to 12.86 and 12.91 levels. Median draw plus readback time there increased from 24.0 and 26.6 ms to 26.3 and 27.9 ms. Another Chrome check overlapped the last part of the candidate run.

In self-review the cliff layers stayed recognizable through the 192-frame Voyager and Survey-f82229cb90 flights, each with a worker swap and eleven intermediate weights. All nine close-range tracking checks still passed. In [24 fixed-pose swaps](../tooling/ridge-swap-smoke.mjs), upper median full-frame luminance change went from 0.68 to 0.68 RMS on the 0–255 scale. Greater contrast made some mesh differences stronger. The worst pair on Night rose from 1.36 to 1.59 RMS, with 10,954 pixels changing by over ten levels compared to 8,420 before. These checks cover one grid period and specific views.

### Grassland floor

The [floor check](../tooling/floor-smoke.mjs) now includes the Aster automatic landing and the Grassland destination at 2 m. On `bf3c849` the grass clumps sat on a nearly uniform surface. In both downward views without plants the fixed-eye rebuild failed to distinguish the original points from the best adjacent 2 px shift by the required factor of two. At the automatic landing the errors were 1.12 and 1.12 luma levels. At Grassland they were 0.54 and 0.80.

With grass patches, exposed earth and thatch, the same comparisons gave 2.58 versus 6.20 and 1.54 versus 4.97. All eight lateral steps per site passed as well. The horizontal RMS difference between adjacent pixels in the central 512 × 512 patches rose from 0.10 to 4.88 and from 0.57 to 3.56 RGB levels. All ten views restored the original patch exactly after a material toggle. The desert image stayed identical across builds and each of the five forest controls retained over 102 dB RGB PSNR.

In Chrome 159 on Apple M5, High 1920 × 1080 Clear, both 96-frame walks kept the eye within 1 cm of 2 m. In self-review the foreground shows varying green and straw patches among the clumps. The upright blades still look angular. Median draw and readback time for the two downward views went from 7.1 to 7.2 ms and 8.6 to 6.8 ms with concurrent tests. These timings do not establish a speedup.

### Raised banks

The old picker could move a ray from the channel onto a dry bank, then revert to the sphere while leaving the marker at water height. On Aster Reed this displaced the pin by up to 1.73 px at 400 km and 31.21 px at a diagnostic 23 km. With a continuous projection, all 15,392 [test rays](../test/navigation.test.js) across both rivers, four seeds, two altitudes and two lens settings reprojected within 0.1 px.

Chrome 159 at High 1920 × 1080 placed all 56 [bank pins](../tooling/bank-pick-smoke.mjs) at the clicked pixel after dragging and zooming to 400 km. All 19 inland-water and 37 dry selections agreed with the adjacent surface mask. In the Reed transition check, the maximum shoreline displacement was 2 px on descent, 1 px on ascent and 1 px in the overhead survey. The sea horizon stayed within 1 px.

### Understory

On `aster-3.4`, a second tree layer filled the gaps in the 2 m stand. The [placement tests](../test/surface-props.test.js) found both young tree types in the temperate stand, broadleaf saplings in the tropical forest, flowers on alpine land, sparse tundra and desert cover, and no small plants at the ice site. All 2,602 sampled Reed stems were on the dry side of the waterline. Six Low staged comparisons still matched pixel for pixel. Worker placements matched fresh placement on Aster and Voyager.

In the fixed High 1080p stand, 5,845 submitted instances used 1,626,979 triangles in 349 prop draws. The median of eight render and readback calls was 10.05 ms, up from 7.65 ms on the previous tree layer. The Low stand took 5.80 ms. A 96-frame fixed-step lateral move travelled 3 m and back, keeping the eye within 1 cm of 2 m. The High image repeated exactly after visiting other sites and Low. The close grass still has angular blades. The short move stays inside a single terrain frame.

### Long forest approaches

The [four live flights](../tooling/forest-flight.mjs) crossed Aster's temperate and tropical stands in both directions at 100 m and 1 km in Clear morning light, High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. Each leg covered 4.4 km using normal flight input. Across 20 swaps and 270 placement reads, all 638,952 in-range tree observations retained their species, size and variation. Horizontal drift stayed below 0.84 mm and transported heading error below 0.00000045 radians. Of 196,358 root projections inside the lens, 4,542 tree and route combinations passed through both the fade and the nearer range on both legs. These projections omit occlusion. In sampled frames I could follow open patches through both turns. The distant cover still looks mottled at 1 km.

On `bebd1c0` the ten timed 1 km swaps reused the canopy but synchronously rebuilt saplings, ground cover and rocks. The interval from terrain commit through placement upload was 182.9–215.5 ms. Clearing obsolete out-of-range buffers and deferring cold scans reduced it to 5.9–9.7 ms in the recorded rerun. A concurrent trial had a 43.3 ms swap when the canopy needed rebuilding too. At 100 m all bands still load immediately, with ten intervals of 15.6–33.5 ms. Both boosted descents from 1 km to 60 m started with three empty bands. All three returned before reaching draw range in each descent.

The four uncut recordings decoded to 5,544 frames with increasing timestamps and no flat frames. The largest timestamp gap at 1 km fell from 277 to 50 ms over the temperate stand and from 339 to 50 ms over the tropical stand. At 100 m the maxima changed from 57 to 52 ms and 100 to 60 ms respectively. The recorder samples at up to 30 Hz and the tree checks read GPU buffers. Display pacing needs a separate measurement.

### Forest edge replacement

On `5c29629`, individual trees kept their identities but could change height with the ground. At 100 m over temperate forest on Low, the 95th percentile of projected crown displacement reached 38.43 px at a single swap. Some points moved 54.66 px. The blend ended at 240 m and the trees extended to 1,430 m. Extending the blend alone left large shifts on the coarse Low mesh. A first refinement raised the size of one Low landing to 19.8 MB.

The revised [probe](../tooling/forest-edge-smoke.mjs) used Chrome 159 on Apple M5, Aster, Clear, 1920 × 1080 and the same two stands approached from both sides. The 48 paired draws matched all 30,242 tested tree identities. Eye motion stayed below 1 µm. The table shows the largest p95 per group in pixels.

| Preset | 2 m before | 2 m after | 100 m before | 100 m after | 1 km before | 1 km after |
|---|---:|---:|---:|---:|---:|---:|
| Low | 2.54 | 1.05 | 38.43 | 1.09 | 26.52 | 0.23 |
| Medium | — | 0.84 | — | 0.56 | — | 0.28 |
| High | 0.63 | 0.52 | 6.03 | 0.41 | 4.69 | 0.21 |
| Ultra | — | 0.40 | — | 0.34 | — | 0.17 |

In the four Low views at 100 m the largest count of pixels changing by over 16 channel levels fell from 592,983 to 15,294. At 1 km the trigger moved from 7.6 to 1.2 km, so the two builds use different outgoing frames. These are projections of points on in-frame tree instances. Occlusion and the exact boundary of a moving crown are outside this metric. Individual shifts still reached 3.33 px on Medium.

Staging across all rings in these trials took 1.8–2.8 ms on Low and 4.3–8.3 ms on High, up from 0.4–1.2 and 1.6–5.9 ms respectively under shared load. Earlier requests mean more replacements during cruise below 2.5 km. The two ordinary Low worker fixtures used 2,008,352 and 2,071,904 terrain bytes. All seven worker fixtures matched synchronous generation. The 8, 12 and 22 m moving handoffs kept the eye within 1 cm, then landed within 1 mm of 2 m clearance.

### Broadleaf sprays

The [backlit view](../tooling/contact-smoke.mjs) used Aster, High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. At frames 0, 12, 24 and 36 the large triangular patches on `e584b85` gave way to individual blades with a central vein. An early attempt left stems floating beside the twigs. A [mesh check](../test/surface-props.test.js) now requires the base of every spray to coincide with a persistent crown vertex on mature and young trees.

In the 48 outbound frames the mean number of blue sky pixels rose from 203,502 to 283,481. Neighbour pairs crossing the silhouette rose from 29,369 to 53,803. This view looked better in self-review, though the sprays still repeat and can look flat edge-on. All 96 camera poses matched and each build reproduced all 48 return frames exactly. Both submitted 31,456 triangles over 26 visible instances in the initial view. The grass and rock shadow counts stayed unchanged. Fewer pixels around the roots darkened by four green levels, down from 244,496 to 220,711 with the cutouts.

The backlit median draw and readback was 5.6 ms on both builds in a matched run. Looking into the crown cost 15.6 ms, previously 13.5 ms, with other tests sharing the device. The separate forest replay still restored its High image after Low.

### Forest replay

The [forest probe](../tooling/forest-smoke.mjs) captured nine Aster views at a fixed 1920 × 1080 in Chrome 159 on Apple M5, Clear, morning. Compared with `baa22ad`, separate boughs replace the repeated tiers. The 2 m view by the trunk resolves bark and root flares. The tropical foliage still shows angular leaf clusters. At the 2 m mixed stand, High submitted 566,786 prop triangles in 200 draws, compared with 613,098 in 163 draws before the change. Low submitted 279,836 triangles in 67 draws. Median render and one-pixel readback took 7.65 ms on High and 4.60 ms on Low across eight samples each. These short measurements cannot establish display FPS.

The first High replay after Low produced the same camera and prop counts but a different image. The gallery had used the preceding view to refine the terrain. The corrected probe projects the requested pose during preparation. The return and wind rewind now match the original image byte for byte. Six [staged placement comparisons](../tooling/props-swap-pixels.mjs) had zero differing pixels. Worker placements matched the main thread on Aster and Voyager. The shadow test verified the caster cutoff at altitude and at night. The terrain heights and water levels are unchanged from `aster-3.2`.

### River rocks

On Aster Reed the [wake probe](../tooling/wake-smoke.mjs) found two emergent boulders within 15 m. On High 1920 × 1080 in Chrome 159 on Apple M5, the downstream strips gained 7.20 and 10.63 red levels on average, with zero gain upstream. Both patterns moved **14 px downstream in 0.25 s**, about 1.14 m/s, with normalized dot products of 0.985 and 0.984. The signal vanished at zero density. The crops and the 96-frame joint view returned exactly after rewind. Twelve draws per setting including a 640 × 1080 readback took 16.3 ms at the upper median with objects off and 16.7–17.0 ms with objects on. These timings include all nearby objects.

The [worker check](../tooling/ground-worker-smoke.mjs) matched Low mesh and instance data at all six sites, including this reach. The [placement tests](../test/surface-props.test.js) check identity, bed depth and positions through an origin change. All eight lake rim hovers still held 2 m clearance. The wakes approximate local foam transport. Rocks have no separate collision surface.

### Shoal foam

The [Voyager Reed comparison](../tooling/shoal-smoke.mjs) used High 1920 × 1080 in Chrome on the M5, Clear, with matching views and settings on `abf0d37` and the revised shader. The grid of repeated bright patches seen from 1 km broke up. Across ten nadir samples, peak correlation at offsets of 26–130 m fell from 0.755–0.778 to 0.175–0.282. Mean positive red difference from still water went from 39.3–40.5 to 40.2–42.6 bytes. The half-second motion difference was 26.21 and 26.28 bytes RMS. All four poses and both 96-frame sequences repeated on rewind.

Median draw and readback time over seven draws per view rose from 12.1–13.0 to 12.7–13.6 ms. The swell, channel motion and origin change checks still passed. This check covers one shoal and measures repetition, leaving wave realism for the unlabeled review.

### Ocean crests

The [swell probe](../tooling/swell-smoke.mjs) used Chrome 159 on Apple M5, Aster, High 1920 × 1080, Clear, with vegetation disabled. At 2 m over deep ocean the largest crest rose 96 px above the still skyline at 42 s with waves set to 3. The 12 moving samples had no sky gaps below the water silhouette. At a 15 m view over the Reed shoal, all 1,036,855 wet pixels and the dry pixels kept their classifications. The camera and clearance stayed fixed. Two 60-frame local sequences show the passing crest and changing white water along the shoal.

Deep sea added one draw and 41,472 triangles. The shoal added none. Rendering and reading the complete buffer took 8.3–10.3 ms over the ocean and 14.4–15.7 ms at the shoal for those moving samples under shared load. This includes synchronization and readback. The Low [reframe check](../tooling/water-rebase.mjs) measured at most 1.53% of the wave signal and zero dry signal. The [tour sea pass](../tooling/tour-water-smoke.mjs) covered all 25 samples. [Sun restoration](../tooling/water-smoke.mjs) reproduced the HUD-hidden ocean image byte for byte. The full-HUD comparison stalled while formatting an image difference and was stopped. The new comparison isolates the scene.

### Bend deposits

The [matched test](../tooling/deposition-smoke.mjs) used Voyager Reed, Chrome 159 on Apple M5, High 1920 × 1080, Clear, 3.5 local solar hours after noon with vegetation disabled. The inner bank was west at −23 km and east at −43 km in basin coordinates. In the first revision the dry west contrast was only 6.69 bytes. A warmer sand fraction on inside bends brought it to 16.23. The table gives mean red minus blue on the inner side less the same measure on the outer side. Each strip used 61 samples. The mouth rows give red minus blue directly over 51 samples centred on the channel. The metric checks the location of the tint.

| Strip | `51a83f9` | Revised |
|---|---:|---:|
| West · 110 m into the water | −16.18 | 32.08 |
| West · 80 m inland | −1.70 | 16.23 |
| East · 110 m into the water | 16.23 | 57.79 |
| East · 80 m inland | 2.03 | 31.87 |
| Outlet · 6 km eye | −63.31 | −19.10 |
| Outlet · 16 km eye | −71.00 | −34.18 |

Both versions recorded two 96-frame flights at 24 Hz, 950 m above the surface. The return frame matched the first exactly. The revised frames show a narrower dark margin on the outside and a wider light shelf on the inside. The outlet glint is less linear. The bank outline is still smooth. At 2,450 m above the west and east bends the median of twelve draws with readback changed from 18.3 ms each to 22.0 and 20.5 ms. At 6 and 16 km it changed from 25.5 and 9.6 ms to 26.8 and 11.0 ms. These separate timing samples include the readback cost.

All six 2 m bank views passed, as did the eight flow checks, shoal motion and rebase controls. The 48 High shoreline mask pairs still agreed exactly. Both passes classified all 8,087 unambiguous estuary probes correctly. The remaining 233 were excluded near the edge. All 139 logic tests passed.

### Channel motion

The [motion probe](../tooling/flow-smoke.mjs) used High 800 × 450 Clear in Chrome 159 on Apple M5, looking down from 12 m. On the `c09bc33` shaders, the best image shifts over 0.25 s at the bend, fork and lake outlet were −3, −4 and 0 px along the downstream axis. With advection enabled the shifts were +28 px at the bend and fork, +8 px in the pool and outlet and +25 px at the mouth. These correspond to about 2.35, 0.67 and 2.10 m/s respectively. The measurement follows rendered detail and includes reflection changes.

The exposed lake patch changed by 10.01 RGB levels RMS against 1.30 at the sheltered margin and 1.09 in calm conditions. Restoring the clock reproduced all eight patches byte for byte. Two render-and-read calls per pose averaged 2.5–3.3 ms per call across poses under shared load. This includes synchronization and cannot measure display FPS. The Low ripple check stayed below 3.6% relative RMS through both origin changes. The bend, mouth, exposed lake and sheltered lake each have 60 fixed-step frames at 24 Hz locally. Tracking past fixed rocks, long journeys and blind identification remain open.

### Reed bank checks

The [bank probe](../tooling/bank-smoke.mjs) captured six High 1920 × 1080 views on Aster, 6.5 km upstream of the Reed mouth. Self-review against `025cae2` found a clearer sand and pebble boundary in Clear. The old 3 m vertical blend tinted a broad strip of gently sloping dry ground. The new edge follows the pixel footprint. The submerged view resolves stones through shallow water. Pebbles affect shading only, so they have no silhouette or parallax.

Switching terrain detail from zero to one preserved the eye and basis exactly in each pair and kept clearance within 1 cm of 2 m. RGB RMS changes in the foreground were 25.0 on gravel, 14.5 on damp ground, 13.4 by the edge, 10.4 there in Overcast, 11.9 at grazing incidence and 31.2 over the bed on a 0–255 scale. This measures how much the pixels changed. The nine shoreline comparisons still measured at most 2 px. The terrain detail, prop shadow and ripple checks also passed. Motion and independent review remain open.

### Estuary banks

The [estuary comparison](../tooling/estuary-smoke.mjs) traced the rectangular bank on `123` Vale to a moisture threshold overriding sea level at damp channel margins. On `0015298`, both passes classified the same 776 submerged samples as land, including a bed 14.82 m below sea level. The shader now checks coastal relief even along a raised river.

At 4.5 km in Chrome 159 on Apple M5, High 1920 × 1080, the revised masks each agreed with all 1,290 wet and 6,797 dry samples. Another 233 ambiguous points were excluded. The rectangular extension disappeared from the `123` Vale composite. The 48 [outlet comparisons](#eight-outlets) still matched in both directions with 208,715 shoreline pixels per pass. These checks cover fixed poses and exclude animated surf.

### Survey and inland shores

On `9fc4ae5`, Chrome 159 on Apple M5, High 1920 × 1080, the [shoreline check](../tooling/shoreline-smoke.mjs) compared mean water with both passes at 4.5, 10 and 15.5 km. The two survey seeds added 36 views with 32,382 overhead shore pixels, 79,404 facing the mouths and 16,977 at the headwaters. All six seeds also contributed 72 views with 96,578 shore pixels around lake outlets and 102,456 at confluences. The maximum difference in both directions was **0 px** across all 108 pairs. This measures agreement at fixed poses. Errors shared by both projections remain possible.

### Eight outlets

The [shoreline comparison](../tooling/shoreline-smoke.mjs) covered both rivers on all four reference seeds, straight down and toward the sea at 4.5, 10 and 15.5 km. On `a98e4b8`, 3 of 24 overhead pairs and 19 of 24 oblique pairs exceeded 2 px. The maximum orbital-to-local distance was 26.42 px on Night Vale. Local-to-orbital reached 52.09 px on Voyager Vale.

With the same ray and water-level projection in both passes, the 67,813 overhead and 138,873 oblique shoreline pixels matched exactly in both directions. The original Aster descent and ascent check had zero shift at resolved shores and at most 1 px on the sea horizon. All 56 bank picks still reprojected exactly. The runs used Chrome 159 on Apple M5, High, Clear, 1920 × 1080 with waves off. The subsequent [estuary comparison](#estuary-banks) checks for shore errors shared by both passes.

### Shoreline alignment

On 23 December 2026 the [fixed-pose check](../tooling/shoreline-smoke.mjs) compared the orbital and local waterline on Aster Reed with headless Chrome 159 on Apple M5, High, Clear, 1920 × 1080 and DPR 1. The baseline used `d694104` with the mask instrumentation added. The revised globe includes the coastal relief bands and the local pass resolves fine shoreline features between distant vertices.

Maximum nearest-edge distances in drawing-buffer pixels are listed in both directions. A missing feature can give a large distance to the next visible edge.

| View | Height (km) | Globe to mesh before | Mesh to globe before | Globe to mesh after | Mesh to globe after |
|---|---:|---:|---:|---:|---:|
| Descent | 4.5 | 69.12 | 1,100.62 | 2 | 1 |
| Ascent | 4.5 | 70.09 | 1,336.01 | 1 | 1 |
| Overhead | 15.5 | 94.54 | 102.83 | 1 | 1 |
| Overhead | 10 | 1 | 1 | 1 | 1 |
| Overhead | 4.5 | 1 | 1 | 1 | 1 |

The 10 and 15.5 km approach and return views face open sea without a measurable shore. The sea horizon differed by at most 1 px in either direction at all six oblique poses. The overhead views include both banks. These are frozen samples, with waves and plants disabled. They do not measure motion between poses or the silhouette of a mountain.

### Coastline checks

On 23 December 2026 the [profile scan](../tooling/watershed-profile.mjs) compared `99bf402` with `aster-3.2` at 321 stations on each of eight rivers. Each section includes 361 samples at 25 m spacing and both exact bank edges, for 932,184 samples per build. The number of stations with a raised bed over submerged terrain and sea on both flanks fell from 606 to zero. Neither build raised seabed into dry land seaward of its outlet. All eight revised landing sections had land at both endpoints.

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

The [oblique views](../tooling/watershed-smoke.mjs) used headless Chrome 159, High, Clear and 1920 × 1080 on Aster. The old Reed bank station now shows open sea. A sharp color boundary across each outlet disappeared after blending the freshwater contribution along the channel. The [real-time visit](../tooling/target-smoke.mjs) landed on the revised Reed bank and returned within 5.43 cm after coordinate replay. Repeated wave fronts remain visible. These checks do not establish the 2 px shoreline tolerance or coverage on blind seeds.

### River profiles

On 20 December 2026, Node 26.14.0 sampled both catchments on each reference seed using the [cross-section procedure](test-method.md#watershed-cross-sections). Six of eight landing sections had sea on both sides. On Aster Reed, the generator raises the original bed by 234.3 m at the channel center. A downhill water profile can therefore pass the drainage test while failing W2b.

The first three elevations are metres above sea level at the center of the section 6.5 km upstream. The flank columns sample 4.5 km to either side along the basin's east axis. The final column gives the longest consecutive stretch of flagged stations in kilometres upstream of the nominal mouth.

| Seed | River | Original ground (m) | Shaped bed (m) | Water (m) | Sea at −4.5 km | Sea at +4.5 km | Flagged interval (km) |
|---|---|---:|---:|---:|---|---|---:|
| Aster | Reed | −96.3 | 138.0 | 162.0 | Yes | Yes | 1.0–14.5 |
| Aster | Vale | −7.8 | 31.1 | 55.1 | Yes | No | 2.9–5.6 |
| Voyager | Reed | −27.8 | 78.2 | 102.2 | Yes | Yes | 1.6–8.2 |
| Voyager | Vale | 4.4 | 91.6 | 115.6 | Yes | No | 2.2–3.9 |
| Night | Reed | −76.5 | 135.6 | 159.6 | Yes | Yes | 1.0–13.2 |
| Night | Vale | −37.7 | 35.9 | 59.9 | Yes | Yes | 2.7–11.3 |
| 123 | Reed | −42.0 | 35.9 | 59.9 | Yes | Yes | 2.7–7.9 |
| 123 | Vale | −46.3 | 27.5 | 51.5 | Yes | Yes | 3.1–9.7 |

The scan covered 321 stations per catchment at 100 m intervals. We flagged stations where the original ground lay below sea level, the shaped bed lay above sea level with water over it, and both flanks were sea. These are generator measurements. Fixed-pose shoreline error and visible motion still require rendered comparisons.

### Estuary follow-up

The prior bank blend could lift seabed above sea level beyond the river mouth in both catchments of all four reference seeds. The [correction](../src/inland-water.js) keeps the river carve but removes bank uplift seaward of the mouth and eases it in over the first 600 m upstream. The [regression](../test/inland-water.test.js) reproduces the uplift on `88b7574` and passes for all eight catchments on `aster-3.1`. The full suite passes 86 tests.

The matched High 1080p Mac comparison at Aster Reed shows the offshore strips removed from the **local terrain view**. The orbital approximation is unchanged. Repeating the profile probe on `aster-3.1` reproduced all eight rows from `88b7574`, including the raised stretches farther upstream. The two-way 2 px shoreline test and same-landmark recognition still need verification.

### Dry sections

The [four dry profiles](../test/dry-landforms.test.js) cross 8 km in 5 m steps. Both ends were at least 350 m higher than the floor and both walls reached a grade above 1. The steepest descent on the central kilometre exceeded the steepest climb by more than 40%. Aster, Voyager and Night classified every sample as desert. The 123 section also crosses other terrain.

The [Chrome comparison](../tooling/dry-smoke.mjs) used Aster at 3.5° S, 104.5° E, Clear morning, 1920 × 1080 on the M5. High and Low matched poses at all eight stops. Against `e4eb875`, three High camera poses matched within 1 mm. The other five used constant ground clearance and moved by 253–290 m vertically. In the matched gorge view the open plain gave way to a terraced cliff and dune rows. The apron contained 108 stones within 80 m, with a largest scale of 5.20 m. Sand had two and a largest scale of 0.32 m. The two 96-frame sequences on each build changed during motion, maintained clearance and repeated the starting image on return. The distant faces still look smooth and the closer boulders are angular.

The High gorge rose from 41,932 to 222,126 terrain triangles. Median draw and synchronized readback rose from 11.1 to 20.0 ms over seven draws per view. The revised Low gorge used 23,269 triangles and 14.7 ms. The High regional view used 747,513 triangles after an earlier version reached 1,220,289. These measurements include readback. Display timing remains open.

### Feeder streams

The [cold flight](#cold-watershed-flight) showed a rounded river head 1.77 km short of the Voyager glacier. In `aster-3.8` the channel reaches the ice. At 150 m downstream from their respective sources the eight streams are 124–256 m wide. The [profile checks](../test/headwaters.test.js) sample the upper reaches at 10 m intervals and check both banks, flow direction, bed clearance and ice separation.

Initial mesh checks found 26 cm of Low error at 5.7 km lateral offset. At 13.4 km on Medium, 22 of 195 samples were dry. With the new sampling limit, [all 195](../test/inland-water.test.js) were wet at both offsets on each of the four presets. Each sample was within 2.5 cm of the analytic level. On High, the [shore masks](../tooling/shoreline-smoke.mjs) matched exactly in both directions across the 24 source views at 4.5, 10 and 15.5 km.

Against `1c55a8b`, 12 of the 18 [High headwater views](../tooling/headwater-smoke.mjs) in Chrome matched both pose and environment. The source and return views changed eye height and are excluded from direct comparisons. From 1 km over the ice the stream now bends and narrows toward the viewer. The sand band still follows both banks too evenly. At this pose the draw grew from 235,590 to 245,212 terrain triangles. Median draw and readback time over seven draws was 14.0 and 13.9 ms. Both builds produced 96 frames in each direction at 1920 × 1080. The separate glacier and current checks also passed.

### Cold watershed flight

The [route probe](../tooling/landscape-route.mjs) followed Voyager Reed from 400 km orbit to ice at 44.216200° N, 48.132988° E. After lifting to about 1 km it followed the upper channel, lake, spillway, confluence and lower bend. It descended through 100 m over a mixed stand, landed on the west bank near the mouth and walked upstream. The return retraced the landmarks, landed on ice and climbed back to 50,000 km. The flight used Chrome on the M5, 1920 × 1080, Clear, fixed solar time and normal input handlers. The test steered from camera feedback. Both the route and input events are in the run log.

On `abf0d37`, Low sampled the spillway at 803.982 m outbound and 803.380 m on return, a **60.2 cm** disagreement. At 1 km clearance Low also classified the dry beach checkpoint as wet. [Rebuilding those same Low terrain frames](../test/inland-water.test.js) with shoreline refinement gave 803.4133 m and 803.4140 m and restored the dry classification. The nine recorded Low site builds used 31,674–41,774 triangles each, up from 7,552. Single local CPU builds took 58–74 ms, previously 21–31 ms. Low flight now prepares these sites on the terrain worker.

The [round-trip comparison](../tooling/compare-landscape.mjs) used High on `abf0d37` and Low with the fix. At the four water checkpoints the largest outbound versus return difference was 0.14 mm on High and 3.61 mm on Low, rounded up. Across presets the largest difference was 4.91 mm. The beach was dry on approach and landing. All 1,034 plants and stones within 60 m of the forest checkpoint matched on all four visits, with less than 0.51 mm root drift.

The walks covered 1,077 m and 1,073 m respectively. The ice return misses were 0.91 and 0.57 m. None of the 27 High or 51 Low replacements lost contact or corrected the eye by more than 0.006 mm. No sampled penetration or browser error occurred. The two uncut VP8 recordings decoded to 4,468 frames in 217.6 s and 5,865 in 206.6 s with maximum timestamp gaps of 410 and 385 ms. Callback gaps reached 373 and 305 ms during steering, recording and readbacks. These figures do not measure displayed cadence. The sampled views still show a rounded source, even sand bands and a soft distant canopy. Independent playback review remains open.

### Tropical bay

The Night Low flight on `76c7500` crossed the same bay twice. From the cape, the mesh classified the checkpoint as wet but put it **1.860 m above sea level**. On the way back the level was −0.00052 m. The [regression test](../test/inland-water.test.js) recreates the two landing frames. Low now refines the shore in sites where the continental elevation is within 250 m of sea level. The repeated flight reduced the outbound versus return difference to 0.93 mm. The largest High versus Low difference was 1.13 mm.

The [worker check](../tooling/ground-worker-smoke.mjs) compared five pairs of Low builds in Chrome. Vertex arrays, indices, spatial trees, batch bounds and object placements matched the main thread. The two regular sites each had 288,072 bytes of vertex and index arrays. Including the spatial trees, the cape used 1,220,208 bytes, the Aster dune field 2,701,936 bytes and the Voyager spillway 1,351,856 bytes.

### Landscape route coverage

All eight [continuous flights](test-method.md#landscape-routes) started with a 400 km selection, crossed 1 km, 100 m and 2 m, included a boosted walk, retraced the route to a second landing and climbed back to 50,000 km. Chrome 159 on the M5 rendered Clear at local noon in 1920 × 1080. The High and Low runs used `76c7500` with `aster-3.9`, except for Low on Voyager and Night which included the [bay fix](#tropical-bay) in `45373f8`. Steering followed the same waypoints with real-time feedback. Input timings differed.

| Route | Walk (m) | Mesh changes | Max eye correction (mm) | Landing on return (m from pick) | Objects within 60 m | Max object drift (mm) | Max water difference (mm) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Voyager · ice, lake, forest, confluence and coast | 1075 / 1080 | 25 / 47 | 0.011 / 0.007 | 2.83 / 0.40 | 1,034 | 0.525 | 4.92 |
| Night · cape, bay, beach and tropical grove | 1649 / 1649 | 20 / 38 | 40.96 / 32.98 | 1.27 / 1.35 | 1,060 | 0.281 | 1.13 |
| 123 · glacier, inlet, cove, open lake and spillway | 526 / 530 | 18 / 39 | 0.007 / 0.001 | 1.68 / 0.02 | 10 | 0.125 | 4.51 |
| Aster · plateau, gorge, rockfall and dunes | 329 / 329 | 7 / 12 | 13.65 / 2.72 | 0.26 / 2.75 | 285 | 0.031 | Dry |

Pairs list High then Low. The [comparison](../tooling/compare-landscape.mjs) checked water height at the same wet coordinates on the outbound and return legs and across presets. At one fixed plot per route it matched every sampled object's identity, type, size and variation. The tropical plot included seven palms, broadleaf trees and saplings. No sampled replacement breached the eye or rotation limits. These checks cover selected locations. The regular exposed sand along cold shores and abrupt thinning at a distant tropical forest edge still stand out in the stills.

The eight VP8 recordings decoded with increasing timestamps. High / Low frame counts were 2,897 / 3,014 for Voyager, 3,255 / 3,057 for Night, 1,989 / 4,043 for 123 and 3,377 / 3,102 for Aster. Concurrent recording left gaps of up to 918 ms. These clips document the routes but cannot establish uninterrupted presentation or exclude brief visual defects. Independent playback review remains open.

The `aster-3` screen used a 500 m grid in each basin frame, x from −30 to +30 km and y from −20 to +40 km. It checked land above the water surface for `temperature − 0.25 × ridgeMoisture < 0.20`. Only Reed on `123` qualified then. On `aster-3.6`, [Voyager Reed](#cold-headwaters) also qualifies. This identifies a candidate for inspection. It cannot establish a visible snowline or a complete cold route.

For P1 the [M5 trials](#forest-and-surf) now cover motion in dense forest and breaking surf on Low. Distinct displayed FPS remains **Unverified**.

## Verification runs

The 19 December development runs used an Apple M5 Mac on Darwin 27 arm64 with Node 26.14.0 and headless Chrome 159.0.8154.108 through ANGLE Metal. The final logic suite passed 85 tests. Implementation and verification took about 25 minutes of elapsed development time. Raw captures and logs stay in the ignored `evidence/` directory. The starting and latest views are in `baseline/` and `journey-final/` within that directory. This was a developer self-review. The runs used the four published seeds or Aster alone, without blind seeds or an independent reviewer.

- **Camera and picking.** The [journey smoke test](../tooling/journey-smoke.mjs) checked Escape at 44, 61.99, 62.01, 72, 84.49, 84.51, 94 and 101 seconds. The largest same-event eye difference was below 0.00001 m and all three axis differences were below 0.00001°. Clock, light, weather and exposure matched. A preliminary probe sampled after Playwright returned from Escape. Coasting could already have advanced the next frame. The final probe observes the key event synchronously. It also checked the marker within one CSS pixel on a viewport of 853 × 491 pixels.
- **Streaming.** [High controller run](../tooling/route-distance.mjs), Aster temperate forest, 50 ms steps, boosted motion and speed scale 6. A 1,001.30 m walk crossed 30 terrain replacements with a maximum eye correction below 0.000002 m. Two approximately 50 km flight legs crossed 11 replacements and returned within 4.36 m of the flight start. The fixture runs the actual terrain builder with no-op GL and synchronous idle work. In two Low Chrome walking samples the worker and staging took 367.5 and 382.3 ms to readiness, including 0.9 and 0.8 ms of main-thread upload work. Two samples cannot establish a latency distribution.
- **Water.** The [drainage tests](../test/inland-water.test.js) check 100 m main-channel steps and 50 m tributary steps on Reed and Vale. High triangles built in reverse ring order reproduced Aster lake, junction, fork and lower channel heights to within 5 cm from two frames. The [ripple check](../tooling/water-rebase.mjs) measured a maximum RMS difference below 3.6% of the wave signal on Low with two reframings per light and zero signal on dry land.
- **Visuals.** Matched High views at 1920 × 1080, DPR 1, include startup, ridge, forest, sea, cloud and terrain blend. The startup globe shows more distinct cloud masses after orbital filtering. Ocean reflections break up some straight bands. The ridge was hazy in both captures. A nearby trunk blocks the center of the forest view. Cloud and blend comparisons were inconclusive. The new Reed network, confluence and bank are separate world captures. An early candidate placed Reed in polar night on Aster, prompting a light term in outlet ranking. A forced 8-bit fallback also rendered a Low ocean view.
- **Tour and UI.** The [tour check](../tooling/tour-smoke.mjs) sampled 12 shots and nine interruptions and ran the full 116-second tour on Low at 640 × 400 CSS pixels. The [console check](../tooling/console-smoke.mjs) passed at 960 × 650, 375 × 667, 320 × 400 and 667 × 320.

### Twilight

The [daylight probe](../tooling/daylight-views.mjs) matched 13 views and 97 sunset samples including the repeated endpoint against `abd5a6f` in Chrome on the M5 at High 1920 × 1080. The 96-frame sequence returned to the starting image exactly. On self-review, the green cast receded from the sea horizon and the sky above the ridge. At +1.5° the lower sky patch averaged 178/134/97 RGB. At −5.1° it averaged 56/58/80, previously 70/63/36. The largest per-channel step there increased from 10.85 to 13.92 bytes per 3 solar minutes. A glint still showed below the horizon on water. The 2 m dusk draw with one-pixel readback increased from 5.4 to 7.3 ms and the 12 km dusk view from 7.4 to 8.6 ms, medians of seven draws each. The two shells approximate absorption with tuned RGB coefficients.

### Exposure in flight

The [exposure probe](../tooling/exposure-smoke.mjs) used High 1920 × 1080 in Chrome. From the equator at local dawn, it flew south at 50 km with Shift and speed scale 6, Clear and a fixed sun. All 500 camera poses matched `abd5a6f`. At the last pose the sun was 28° below the local horizon. Automatic exposure reached 1.741, up from 1.478 when the controller used the departure coordinates. The largest change per virtual 50 ms tick was 0.0192. Pause held exposure fixed and manual lock returned exactly 1.25.

### Night flights

During a midnight flight over Aster on `bf3c849`, Storm left the entire cloud deck bright blue. With the new grassland on `dcbfcc6` the [cloud probe](../tooling/night-cloud-smoke.mjs) reproduced a mean of 43/55/72 RGB in the central 128 × 128 pixels under, inside and above the deck. The 2 m view had about half the green brightness of noon at the same manual exposure.

With diffuse illumination for clouds in planetary shadow, the means rounded to 16/19/24 at 2 m, 15/19/24 at 3.2 km, 18/22/28 at 12 km and 16/20/26 at 400 km. All four HDR noon images stayed byte-identical across builds. The largest difference between the nighttime HDR and 8-bit channel means was 1.0 level. Centre opacity stayed the same between noon and midnight in both paths. These are regression checks on a dense storm, not a calibration of night luminance.

Two [automatic flights](../tooling/continuous-flight.mjs) with the revised lighting ran for 81.6 s each in Chrome 159 on Apple M5, High 1920 × 1080. The sun stayed more than 10° below the horizon at the eye. Clear and Storm reached 2.10 and 2.32 exposure on the ground, then returned to within 0.001 of unity at orbit. The largest changes between samples were 0.0113 and 0.0131 or less. Both runs covered all eight height bands each way, walked over 120 m through three swaps, lifted to 15 m and landed again. In self-review the foreground grass and soil remained visible against a much darker sky. The recordings contained 2,425 and 2,448 decoded frames. Maximum timestamp gaps were 233 and 142 ms during concurrent testing.

### Great circles

The [Chrome probe](../tooling/great-circle-smoke.mjs) completed six Clear circuits at High 1920 × 1080 with a virtual clock. Four started at 0°, 0° and crossed both poles or the date line in opposite directions. Two started on the exact polar axes. Across 1,836 boosted diagonal steps, the maximum cross-track displacement at mean radius fell from 67,385.91 m on `59179bf` with the same test positions to below 0.001 m. Maximum camera axis vector error fell from 0.00755 to below 1e−12. All 12 local and global handoffs preserved the lens and kept residual eye displacement below 0.022 mm after removing the change in altitude. These values measure the controller in double precision.

### Tour momentum

The [takeover probe](../tooling/momentum-smoke.mjs) interrupted 18 shots and transitions in Chrome 159 on Apple M5, Aster, High 1920 × 1080. On `6ed1869` the first manual tick lost pitch and roll rates and dropped too much horizontal speed. After accounting for intended braking over 16 ms, the largest velocity error relative to incoming speed fell from 8.69% to 1.57%. The largest absolute difference in a unit camera axis rate fell from 0.427 to 0.0043 per second. Terrain slope, curvature and differences between finite sampling intervals contribute to the residual.

At the instant of takeover the maximum eye shift was below 0.000001 m. Basis vectors agreed within 0.000001 in Euclidean norm. Lens, weather, light, clock and exposure were unchanged. [Controller tests](../test/tour-velocity.test.js) check the basis rates at 1 ms and compare one 50 ms coast with ten 5 ms ticks.

### Boosted collision

The [collision probe](../tooling/collision-smoke.mjs) used seed `123`, High 1920 × 1080 and 50 ms virtual ticks in Chrome 159 on Apple M5. At a mountain crest 9.8 km west and 1.8 km south of the vista, a 4.83 m low-flight step on `6ed1869` put the line between two safe camera poses 0.612 m below terrain. The sweep shortened that step to 2.415 m. The next step cleared the crest at full speed. Sampling 1,001 points per segment over three steps gave a minimum gap of 1.554 m. The drawn endpoints retained 2 m clearance. [Tests](../test/terrain-sweep.test.js) cover both directions, shared edges, vertices and a changing terrain weight.

The [accelerated controller route](../tooling/route-distance.mjs) on High covered 1,001.30 m walking across 30 swaps, then 50,001.32 m out and 50,000.89 m back across 81 more swaps. Maximum same-time eye corrections were below 0.000002 m. The return ended 4.21 m from the flight start. This uses synchronous idle work and no-op GL. It establishes controller and mesh coverage only.

### Extended soak

The eighth through eleventh runs each completed **32 cycles** in Chrome 159 on Apple M5 via ANGLE Metal. All used the same route. Other tests shared the device. Low gained finer distant terrain on the ninth run and more detailed inland terrain on the tenth. On the eleventh we set the minimum cycle count to three. The 30-minute minimum kept the run going past the ten cycles required by the [procedure](test-method.md#v2-evaluation).

| Revision | Elapsed (s) | Peak terrain (bytes) | Peak GL buffers (bytes) | Peak sampled JS heap (bytes) | Framebuffer checks |
|---|---:|---:|---:|---:|---:|
| `651d35a` | 1,836.43 | 288,072 | 1,698,676 | 40,335,136 | 137 |
| `82e9a99` | 1,837.60 | 1,200,952 | 3,426,644 | 45,177,128 | 135 |
| `08da061` | 1,837.78 | 2,016,672 | 4,911,624 | 45,245,317 | 145 |
| `c7ab5cc` | 1,838.37 | 2,016,608 | 4,911,532 | 42,169,478 | 137 |

All 128 settled orbits returned to 30 buffers, 14 vertex arrays, six textures, five framebuffers, seven programs and no other tracked handles. Buffer storage returned to 852,444 bytes and texture storage to 6,455,904 bytes from a peak of 9,820,792. At most one replacement was staged and one worker active. Both counts and terrain bytes returned to zero at orbit. All framebuffer checks succeeded with no unexpected errors. JS sampling excludes workers and the GL counts exclude driver storage.

On the tenth run every walk exceeded 33 m. Live counts peaked at 114 buffers and 56 vertex arrays. The final sampled JS heap was 18,261,018 bytes, below the largest settled sample of 27,057,900 bytes.

On the eleventh run walks ranged from 33.16 to 33.67 m. Live counts again peaked at 114 buffers and 56 vertex arrays. The final sampled JS heap was 21,860,882 bytes and the largest settled sample was 23,461,474 bytes.

The seventh run, on `34bc614`, covered the prewarmed pipelines and revised shadow maps in Chrome 159 on Apple M5 via ANGLE Metal. It completed **32 cycles in 1,836.42 seconds**. Each cycle restored 30 buffers, 14 vertex arrays, six textures, five framebuffers, seven programs and zero other tracked handles. Peak counts were 114 buffers and 56 vertex arrays. Tracked buffers returned from 1,698,676 to 852,444 bytes and textures from 9,820,792 to 6,455,904 bytes. All 135 framebuffer checks succeeded with no unexpected errors.

Terrain peaked at 288,072 bytes with one staged replacement and one active worker. All three returned to zero at each settled orbit. The sampled JS heap peaked at 42,611,075 bytes. Settled readings ranged from 4,938,802 to 27,357,905 bytes and ended at 16,300,089. The heap sample excludes workers. GL counts exclude driver storage.

The sixth run on `d2fe560` included the compact instance stream and wind-shaped conifers. Chrome 159 on Apple M5 via ANGLE Metal completed **32 cycles in 1,835.36 seconds**. Every settled orbit restored 30 buffers, 14 vertex arrays, six textures, five framebuffers, seven programs and no other tracked handles. Buffer storage returned from a peak of 1,698,676 to 852,444 bytes and textures from 9,820,792 to 6,455,904 bytes. Terrain peaked at 288,072 bytes with one staged job and one active worker. Sampled JS heap peaked at 42,293,703 bytes and settled between 8,835,324 and 26,447,125 bytes. All 137 framebuffer checks passed, with no unexpected errors. Other tests shared the device.

The fifth run on `7a84eb5` added the contact shadow atlas. Chrome 159 on Apple M5 via ANGLE Metal completed **32 cycles in 1,835.59 seconds**. Each settled orbit restored 27 buffers, 13 vertex arrays, six textures, five framebuffers and seven programs, with no other tracked objects. Buffer usage returned from 1,608,968 to 771,444 bytes and texture usage from 9,820,792 to 6,455,904 bytes. Terrain peaked at 288,072 bytes with one staged job and one active worker. Sampled JS heap peaked at 41,040,562 bytes and settled between 8,553,004 and 26,262,224 bytes. All 141 framebuffer checks passed, with no unexpected errors.

The fourth run, on `9fc4ae5` with `aster-3.10` and river rocks, completed **32 cycles in 1,835.84 seconds** in Chrome 159 on Apple M5 via ANGLE Metal. Every settled orbit restored 26 buffers, 13 vertex arrays, six textures, five framebuffers, seven programs and no other tracked objects. Buffer storage returned from a peak of 1,608,604 to 771,444 bytes and textures from 9,034,360 to 5,669,472 bytes. The terrain peak was 288,072 bytes, one staged job and one active worker. Sampled JS heap peaked at 40,213,157 bytes and ranged from 5,015,763 to 21,762,123 bytes at rest. No unexpected errors were logged.

The [same-tab test](../tooling/stability-soak.mjs) on `76c7500` with `aster-3.9`, Chrome 159 and Apple M5 via ANGLE Metal ran **32 cycles in 1,847.01 seconds**. Each cycle used Low Clear at 640 × 400 for the descent and walk, changed to High Storm at 720 × 450, returned to Low for ascent and reseeded twice. The first moving swap occurred 32.79–33.79 m into the walk. All 32 landings measured 2 m within 1 mm. Every settled orbit restored the initial allocations. No unexpected errors were logged.

| Tracked allocation on `76c7500` | Peak | Each settled orbit |
|---|---:|---:|
| Buffer bytes | 1,600,828 | 763,668 |
| Texture bytes | 9,034,360 | 5,669,472 |
| Buffers / vertex arrays | 108 / 54 | 24 / 12 |
| Textures / framebuffers / programs | 6 / 5 / 7 | 6 / 5 / 7 |
| Shaders / queries / renderbuffers | 2 / 0 / 0 | 0 / 0 / 0 |
| Terrain bytes / staged jobs / busy workers | 288,072 / 1 / 1 | 0 / 0 / 0 |

The sky reflection target accounts for the 409,600 additional texture bytes. The sampled JS heap peaked at 43,084,939 bytes. Settled readings ranged from 5,206,417 to 26,353,261 bytes. The GL counters cover app allocations and exclude browser and driver overhead.

The repeat on pinned `6ed1869` included the swell grid, detailed trees and understory. Chrome 159 on Apple M5, ANGLE Metal, finished 32 cycles in 1,834.61 s. Each cycle walked 32.73–32.94 m. The Low drawing buffer measured 409 × 256 in a 640 × 400 viewport. High Storm measured 720 × 450. All 156 framebuffer checks succeeded. All settled states matched the initial allocations. The sampled JS heap peaked at 24,060,866 bytes, varied from 7,640,868 to 20,563,431 bytes at rest and ended at 14,276,047 bytes. No unexpected errors or context losses were recorded. Other browser sessions shared the device.

| Tracked allocation on `6ed1869` | Peak | Each settled orbit |
|---|---:|---:|
| Buffer bytes | 1,600,828 | 763,668 |
| Texture bytes | 8,624,760 | 5,259,872 |
| Buffers / vertex arrays | 108 / 54 | 24 / 12 |
| Textures / framebuffers / programs | 5 / 4 / 7 | 5 / 4 / 7 |
| Shaders / queries / renderbuffers | 2 / 0 / 0 | 0 / 0 / 0 |
| Terrain bytes / staged jobs / busy workers | 288,072 / 1 / 1 | 0 / 0 / 0 |

On 23 December 2026 the [stability harness](../tooling/stability-soak.mjs) from `d694104` drove a pinned copy of `2ea1f68` for 1,833.42 s in one headless Chrome 159 tab on Apple M5, ANGLE Metal. All 32 cycles landed at 2 m, walked 32.72–32.94 m through a terrain swap, switched from Low Clear 640 × 400 to High Storm 720 × 450 and back, returned to orbit, reseeded with Atlas or Terra and restored Aster. Other browser sessions shared the device.

| Tracked allocation | Peak | Each settled orbit |
|---|---:|---:|
| Buffer bytes | 882,060 | 47,952 |
| Texture bytes | 8,624,760 | 5,259,872 |
| Buffers / vertex arrays | 92 / 46 | 8 / 4 |
| Textures / framebuffers / programs | 5 / 4 / 7 | 5 / 4 / 7 |
| Shaders / queries / renderbuffers | 2 / 0 / 0 | 0 / 0 / 0 |
| Terrain bytes / staged jobs / busy workers | 288,072 / 1 / 1 | 0 / 0 / 0 |

All settled GL totals matched the initial orbit and stayed within the [declared limits](test-method.md#performance-and-endurance). The sampled JS heap peaked at 25,521,490 bytes. Settled readings varied from 7,302,653 to 19,316,852 bytes and ended at 11,810,432. These approximate readings exclude worker heaps. Tracked GL storage excludes driver allocations. All 140 framebuffer checks succeeded with no unexpected errors or context losses.

### Recovery checks

On the same `c7ab5cc` server as the eleventh soak, a 16 s preparation delay engaged the 18 km guard. The site was ready after 16,600.2 ms, 162.6 ms before blending. Without a worker preparation took 538 ms, 12,692.1 ms before blending, with no hold. Both traced 800 × 500 Low Clear flights returned to orbit. Separate checks passed for cancellation, reseeding during launch, recovery from an unsafe replacement and WebGL loss with reload. All seven worker fixtures matched synchronous geometry and object placement exactly.

On `08da061` a 16 s delay engaged the 18 km guard, with preparation finishing 161.7 ms before blending. Fallback without a worker took 530.9 ms with no hold. Cancellation, synchronous comparison, reseed during launch, unsafe replacement recovery and context loss with reload also passed separately on this build.

On `651d35a` and `82e9a99`, a 16 s preparation delay engaged the 18 km guard. The sites were ready 161.3 and 162.5 ms before blending. Without a worker preparation took 475.3 and 529.1 ms respectively, with no hold. Both builds passed cancellation, synchronous comparison, reseed during launch, unsafe replacement recovery and context loss with reload.

The fault tests repeated separately on the same `34bc614` server as the seventh soak. A 16 s preparation delay triggered the 18 km guard. The site became ready 162.4 ms before blending. With the worker unavailable, the main thread prepared the site in 573 ms with no hold. Both Low Clear flights returned to orbit. Cancelling a stalled worker terminated it after one post with zero replies or swaps. A subsequent walk restored 2 m clearance. The seven worker fixtures matched synchronous terrain and object placements exactly.

Reseeding during a delayed launch left zero stale completions. A rejected unsafe terrain replacement recovered on climb and the pilot landed at 2 m. Deliberate context loss stopped navigation and the reload action restored a nonblank 50,000 km orbit with GL error zero.

On `45373f8` the same M5 and Chrome repeated the fault checks. A stalled worker received one post and one termination with no stale response. The next walk restored 2 m clearance. Changing seed during a delayed launch left zero stale completions and the new site had 288,072 terrain bytes. The [unsafe replacement test](../tooling/terrain-recovery-smoke.mjs) preserved the eye within 1 nm on recovery, eased 4.408 m over 2.204 seconds and landed at 2 m. WebGL context loss stopped descent. Reload produced a nonblank 50,000 km view with GL error 0.

Two Low Clear cold-launch traces used an 800 × 500 viewport. Without a worker the site was ready 601.3 ms after the click, 12,643.8 ms before the blend, with no safety hold. Injecting a 16-second delay triggered the hold. The site became ready at 17,052.1 ms, 159.4 ms before blending. These timings include concurrent tests.

On 23 December 2026 headless Chrome 159 ran the following cases against `2ea1f68` on Apple M5. These are functional checks. Other browser sessions shared the machine.

- [Cancellation](../tooling/ground-worker-cancel.mjs) terminated the stalled worker on reseed without a stale response or terrain swap. The next walking swap finished at 2 m clearance. [Worker output](../tooling/ground-worker-smoke.mjs) matched the main thread for all 288,072 terrain bytes and all placement arrays on Aster and Voyager.
- [Launch controls](../tooling/launch-controls-smoke.mjs) cancelled a delayed build while changing seed. The test originally assumed the wheel could zoom below the 155 km threshold. Its 400 km limit still requires deferred preparation. The revised check verified that path after zooming, then used **O** from global flight to exercise immediate preparation below the threshold.
- With the worker constructor disabled, a [Low round trip](../tooling/continuous-flight.mjs) prepared the site on the main thread in 399.3 ms from click without a hold. [Terrain recovery](../tooling/terrain-recovery-smoke.mjs) rejected a replacement with unsafe clearance, retried on climb, preserved the eye and landed with 2 m clearance.
- A separate Low round trip with a 16-second build delay held at 18 km, then reached the mesh blend 164 ms after the site became ready.
- [Context loss](../tooling/context-loss-smoke.mjs) during descent stopped navigation, disabled flight and exposed the reload action. Reload restored a nonblank 50,000 km orbit with no GL error.

### Local reentry

At a new site, crossing from global to local flight built every ring and the surrounding objects on the main thread. In [four vertical descents](../tooling/reentry-smoke.mjs) the maximum gap between animation callbacks at the handoff changed as follows. Each cell represents one run on Aster in Clear at 1920 × 1080, DPR 1, Chrome 159 on Apple M5. These timings measure callback intervals, not displayed frames.

| Site | Preset | `2c4eecf` | With preparation | Request to ready |
|---|---|---:|---:|---:|
| Mountain | Low | 393.0 ms | 18.1 ms | 535.3 ms |
| Sea | Low | 243.2 ms | 17.4 ms | 366.7 ms |
| Mountain | High | 986.1 ms | 18.1 ms | 1,218.6 ms |
| Sea | High | 376.6 ms | 18.2 ms | 518.5 ms |

The largest gap anywhere on the four prepared descents was 18.9 ms. Radial height decreased monotonically, lateral drift stayed below one micrometre and all four sites were ready before entry. With the worker held, steering, switching to orbit, resetting and changing quality canceled the original job. A late handoff built the site synchronously and preserved the commanded eye within 1 cm. That fallback can still stall.

With forward thrust held throughout, the worker now aims at the predicted crossing. The same setup on `b5a6bf8` saw handoff gaps of 396.0 and 242.1 ms on Low and 625.8 and 351.0 ms on High, mountain first in each pair. With prediction they measured **18.1, 17.1, 18.4 and 16.9 ms**. All four flights covered more than 15 km horizontally. The actual eye was 19.2–162.3 m from the prepared centre and stayed within a micrometre of the commanded great-circle plane through entry. A boosted [turn test](../test/flight-controller.test.js) deliberately changed the forecast and compared the full pose with uninterrupted global flight at the crossing. Fast or repeated turns can still invalidate a site too late for the replacement to finish.

### Terminator crossing

The [global flight](../tooling/terminator-smoke.mjs) crossed the terminator towards the sun and reversed with the same heading. At 36 km on `e2532e5`, horizontal input alone moved the eye up to **6,900.28 m** vertically over mountain terrain. The largest change was 1,152.45 m in a 50 ms tick. Holding radial height in global flight brought the total variation below one micrometre. Both weather runs followed identical camera paths across 672 ticks each in Chrome 159 on Apple M5, High 1920 × 1080.

The solar centre rose past the geometric limb at tick 63, crossed the horizontal at 161 and reversed those crossings at 514 and 611. In self-review the dark blue sky acquired a red rim before the disc emerged. In Clear a reflection extended across the water. In Storm the cloud tops brightened while gaps stayed dark. Across sunrise and sunset, at most 130 of 518,400 central pixels reached luma 250 in one draw. No such pixels appeared with the disc more than 0.006 radians below the limb. The largest mean luma step fell from 1.31 to 0.86 levels in Clear and 1.73 to 1.22 in Storm. Exposure changed by less than 0.00275 per tick.

The six [great-circle checks](../tooling/great-circle-smoke.mjs) retained the commanded climb and descent through both handoffs. The largest eye discrepancy after removing the 50 ms radial input was below one micrometre. [Controller tests](../test/flight-controller.test.js) cover automatic ascent and descent into the local frame over a mountain. The browser also passed pause, **O**, descent to a selected destination, 18 tour takeovers and cancellation during regional transfers.

### Low orbit descent

On `4f6ea42`, switching to orbit with **O** at 23.006 km and starting a descent moved the eye by 1,018.61 m at the same simulation time. In a separate descent to the Reed bank, the first 50 ms sample below 16 km put the eye direction 5,541 km from the site by straight-line distance across the sphere.

On 23 December 2026 the [controller tests](../test/flight-controller.test.js) preserved the pose through **O** and descent from global flight near 23, 50, 110 and 160 km. The [browser check](../tooling/global-flight-smoke.mjs) measured a 1,004.95 m jump on the old build and 0 m after the fix. At the start of the mesh blend the direction under the eye matched the selected bank within 1 cm. The run used headless Chrome 159, Aster, Low and an 800 × 500 CSS viewport. This checks camera alignment. Shoreline and ridge motion during the blend still need visual comparison.

The [continuous flight check](../tooling/continuous-flight.mjs) used the same browser and preset with a 16-second terrain delay from high orbit. Descent held at 18 km. The site was ready 162.5 ms before the mesh blend began, and the round trip finished without browser errors.

### Flight controls

In Chrome 159 on Apple M5, the [local control check](../tooling/flight-input-smoke.mjs) entered and exited fullscreen with F. At 100 m over the sea, each arrow matched its WASD equivalent to within 1 cm. A 320 ms forward press moved 6.68 m, rising to 9.01 m after scrolling by −200 pixels. Shift multiplied forward travel by 2.30. E banked the camera to 0.32 rad and the bank held on release. Q reversed the bank to −0.32 rad. Enabling auto-level reduced it to −0.0021 rad after 1.008 s. These motion checks used the virtual clock at Low on a 960 × 600 viewport.

### Environment controls

The [settings check](../tooling/environment-smoke.mjs) covered 18 independent changes in Chrome 159 on Apple M5 at fixed 1920 × 1080. Each changed at least 36,428 pixels by four or more levels in a channel. Returning to the original setting reproduced every RGB byte. At 50,000 km, turning off wind after 35 s changed the image by only two levels at most. In the cloud deck and at 2 m among trees it changed 181,194 and 478,414 pixels respectively by at least four levels. The original field-of-view slider rounded 1.00 to 1.01 and could only reach 1.49. The finer step preserves the 1.01 default framing and accepts 0.65, 1.00 and 1.50 exactly.

Resizing to a compact screen during keyboard navigation sometimes closed the panel between the tour button and the environment controls. A focused tour button reproduced the collapse on `338cd3a` at 320 × 400. The panel now stays open through a resize with focus on the tour button, weather selector or seed at all three compact sizes. All 27 controls remained reachable. The material slider and plant and rock controls now describe their separate effects.

### Hidden console

On `34bc614`, the centre of the startup globe was behind the console at 320 × 400, 375 × 667 and 667 × 320. At 320 × 400 a click there hit **Descend**. With the compact console the [selection check](../tooling/compact-smoke.mjs) reached the canvas at all three sizes and 1920 × 1080. At default zoom the console cleared the full disc by at least 3.6 CSS px even after selecting a target. Both primary actions stayed visible. The 27 keyboard controls remained reachable on all three small screens. Resizing with the seed field focused preserved focus. Desktop Tab order, context loss and launch controls passed in Chrome 159.

On `76c7500`, pressing **Tab** after clicking the canvas and hiding the HUD left the pilot grounded. The [manual flight check](../tooling/global-flight-smoke.mjs) now verifies lift-off, landing, canvas focus and **Esc** revealing and focusing the console. Normal focus traversal before clicking the canvas still works. [Console checks](../tooling/console-smoke.mjs) passed in Chrome at 960 × 650, 375 × 667, 320 × 400 and 667 × 320.

### Focus loss

On `89dd686`, holding **Space** as the canvas lost focus increased altitude from 101.4 m to 133.9 m in one simulated second. The revised [controller test](../test/flight-controller.test.js) compares canvas and window focus loss with releasing **W**, **Shift**, **E** and **Space** together. Even with key repeats after focus loss, the camera poses match after one second of coasting and again after a fresh press of **Space**.

On 23 December 2026 the [flight check](../tooling/global-flight-smoke.mjs) confirmed that **Esc** ended the climb and drag when focus moved to the console. A second climb stopped when **Tab** moved focus into the seed field. The run used headless Chrome 159, Aster, Low and an 800 × 500 CSS viewport.

### Manual pause

On `9692eb5`, holding **W** for one simulated second after pressing **P** moved the eye 4.59 m on foot, 32.82 m in local flight and 6.84 km in global flight. The revised [controller tests](../test/flight-controller.test.js) hold the pose and clocks through a three-second pause. The first 16 ms after resuming matches the same step without a pause. A terrain replacement that finishes during pause is discarded and retried on resume if still needed.

On 23 December 2026 the [Chrome check](../tooling/global-flight-smoke.mjs) held the view, navigation state and environment steady under forward input and a drag in all three modes. Motion and the 900× solar clock resumed. The run used headless Chrome 159 on Apple M5, Aster, Low and an 800 × 500 CSS viewport.

### Destination replay

The [five-site check](../tooling/destination-replay-smoke.mjs) used Aster, High 1920 × 1080, Clear, Chrome 159 on Apple M5. It used a virtual clock for the flights and waited for terrain preparation. The initial ocean click and four off-center clicks after rotating, zooming and resizing all placed the marker at the requested pixel. A sky miss cleared the target. Each return preserved the coordinates. Regenerating Night and then Aster cleared the target before each coordinate replay from high orbit. The night-side grassland stayed in darkness. The ocean hover and all grounded visits kept 2 m clearance within 1 mm.

| Site | Replay distance from click | Matching objects within 100 m | Largest profile change |
|---|---:|---:|---:|
| Ocean | 4.18 cm | 0 | 0.10 mm |
| Temperate forest | 4.22 cm | 2,898 | 1.45 mm |
| Alpine ledge | 3.51 cm | 2,633 | 1.19 mm |
| Reed bank | 2.83 cm | 2,565 | 0.17 mm |
| Night grassland | 0.75 cm | 2,667 | 0.32 mm |

All 10,763 object cells in the GPU buffers retained kind, size, variation and orientation within the test tolerance. Horizontal root positions shifted by less than 0.01 mm. These counts include instances outside the field of view. Bisection found the same Reed shoreline within 0.2 mm. These are endpoint comparisons. They do not measure display cadence or establish continuity along a walking route.

On 23 December 2026, the [real-time browser check](../tooling/target-smoke.mjs) reproduced a lost destination confirmation after returning to orbit on `815497c`. The point remained selected, but the button read **Descend** and the site summary was blank. The revised controller restored **Descend to selected site**, the marker and the original bank summary.

Headless Chrome 159.0.8154.113 on Apple M5, High, Clear, 960 × 650, Aster. The first landing at the Reed river mouth bank was within 1 mm of the confirmed point. After regenerating Night and then Aster, replaying `7.642950, 108.116422` landed 6.2 mm from the original point. Eye clearance was 2.000 m on both visits.

### Tour coverage

The [High tour probe](../tooling/tour-smoke.mjs) sampled all twelve shots on the four reference and two survey seeds. At 45 seconds in `45373f8` five of the six eyes exceeded the 5,300 m test ceiling. Only Aster fell in the target range. The highest eye was 6,482.71 m. The revised path sets the cloud knot at 45 seconds and subtracts local ground elevation from 4,500 m, with 650–4,000 m clearance. The six measured heights were 4,499.88–4,550.70 m. Cloud coverage at a particular point still depends on weather.

On Chrome 159, M5, 1920 × 1080, the revised run captured all 72 views and passed the nine interruption checks. The forest assertion now reads the biome separately from the shot title. All six reported temperate forest with 3,775–4,740 visible instances. Each sea pass was over water at 7 m and each sunset over dry land at 2 m. The 18 [momentum samples](#tour-momentum) also passed. All 138 logic tests passed.

A separate live Aster recording traversed all twelve phases in order and returned to orbit. The 116.047 s VP8 file decoded to 1,802 frames. Gaps of 1.451, 1.341 and 5.827 s occurred at the start and the two regional changes where terrain was built synchronously. The longest gap extended into the sea shot. These are capture timestamps under concurrent load. Native display pacing remains unverified.

### Live tour transfers

The [real-time check](../tooling/tour-stream.mjs) used fresh Aster tabs, High 1920 × 1080, Chrome 159 on Apple M5. It started with **C** and observed the controller and canvas through all twelve phases and the return to orbit. The runs were sequential. The pinned `51a83f9` build generated terrain synchronously. The revised director starts each job during the global view.

| Measurement | Pinned | Worker |
|---|---:|---:|
| Key to orbit (s) | 116.037 | 116.038 |
| Observed callbacks | 6,335 | 6,651 |
| Longest callback interval (ms) | 4,148.1 | 140.2 |
| Decoded VP8 frames | 3,303 | 3,455 |
| Largest video timestamp gap (ms) | 4,183 | 141 |

The earlier pauses occurred on startup, at 62 s and at 84.5 s. In the revised run the mountain, forest and coast were ready at 0.959, 59.872 and 87.138 s. Preparation took 926, 833 and 5,099 ms including 1.4, 0.8 and 9.6 ms staging uploads. There were no missing local surfaces, safety waits or stale jobs at the end. The longest remaining callback interval was at 46.44 s during cloud passage. This is a functional recording with a callback observer. It cannot certify native presentation.

The [cancellation check](../tooling/tour-cancel-smoke.mjs) withheld four worker responses. Escape preserved the eye, basis, lens and environment on startup and both transfers. Holding the coast job into local descent preserved the last global pose. Reset also cancelled a pending job. All four workers terminated. The [controller fixture](../test/tour-velocity.test.js) completed the route without a worker. The complete logic suite passed 139 tests.

### Sunset approach

The [frame scan](../tooling/playback-continuity.mjs) flagged Aster at 99.949 s on the build with the cloud fade fix. The mean absolute luma change across that frame was 27.41 levels. In self-review the camera rushed through shallow water, dry islands and trees. Sampling the path at 60 Hz found seven shore crossings and a peak horizontal speed of 1,629 m/s between 94 and 101 s. On Night and 123 the peak was 2,443 m/s. A first shorter approach still looked inland at sunset on Voyager and Night.

The revised director found a 192 m approach for all six benchmark seeds. In Chrome 159 on Apple M5 at High 1920 × 1080, the [mesh check](../tooling/tour-smoke.mjs) sampled 169 poses per seed. Each path crossed one shore with a peak eye speed below 41.15 m/s. The sun and water were both visible in each 2 m sunset frame. The 72 stills and nine interruption checks passed separately on High and Low. All 25 foreground samples in the Low ocean control remained covered by the local mesh.

The revised Aster recording completed 12 shots in 116.03 s with no missing terrain or waits. At 94–101 s the largest mean absolute luma change fell to 7.64 levels and p95 from 18.06 to 6.60. The two recordings had 181 and 210 frames in that interval under different concurrent loads. In the revised clip foam gave way to a single beach and the reflection remained in view during the retreat. The largest callback gap was 164.2 ms during cloud passage. The longest encoded timestamp gap was 167 ms. This leaves pacing work outside the coastal shot. Unseen seeds can still fall back to the wider transect.

### Integrated tour

The [live tour](../tooling/tour-stream.mjs) on `edbe204` ran in headless Chrome 159 on Apple M5, Aster High at 1920 × 1080 and DPR 1. It traversed all twelve shots and returned to orbit after 116.04 s, with three staged builds and no terrain waits. The longest interval among 6,541 callbacks was 69.5 ms during cloud passage. The 475 placement slices took 1,930.2 ms in total and at most 6.1 ms each. Across 5,794 samples the smallest estimated flat-ground margins were 155.9 m for mature trees, 57.3 m for young trees, 44.4 m for grass and 6.39 m for stones.

The recording overlapped the endurance run. It decoded to 3,438 frames over 115.99 s with a maximum timestamp gap of 72 ms and no flat frames. Normal-speed replay took 116.024 s with one dropped video frame and no interruptions. The later endpoint change in `961f77b` affects automatic flight.

### Placement scheduling

In an [instrumented Aster tour](../tooling/tour-stream.mjs) on `70ac25d`, all six callback gaps over 50 ms overlapped placement of trees, stones or grass. The longest was 164.4 ms at 46.45 s during cloud passage. The forest scan occupied 164.1 ms of that interval. The next longest was 100.0 ms in the valley with 99.6 ms spent placing young trees.

In fresh Chrome 159 tabs on Apple M5, High 1920 × 1080 at DPR 1, all four measured tours below completed twelve shots and returned to orbit in 116.03–116.04 s with three worker builds and zero terrain waits. Each row gives the worst interval between callbacks, the longest and total placement work on the main thread, and the number of frames per band with a potential gap at the edge of a flat surface. Frame counts vary with timing. Some runs overlapped CPU tests.

| Scheduling | Gap (ms) | Longest work (ms) | Total work (s) | Forest | Young trees | Grass | Stones |
|---|---:|---:|---:|---:|---:|---:|---:|
| `70ac25d` | 151.4 | 151.2 | 1.31 | 1 | 20 | 10 | 18 |
| Short slices | 38.3 | 6.5 | 2.06 | 20 | 52 | 56 | 25 |
| Earlier start | 41.3 | 6.0 | 2.97 | 0 | 0 | 0 | 0 |
| Earlier start and cache reuse | 38.4 | 7.4 | 1.96 | 0 | 0 | 0 | 0 |

In the last run, 459 slices produced 65 completed uploads across 6,634 observed frames. The smallest estimated margins over 5,911 band samples were 174.9 m for mature trees, 42.4 m for young trees, 5.4 m for grass and 56.5 m for stones. Starting earlier increased the total work relative to the original 42 uploads. The four [reversal checks](#fast-reversals) also interrupted partial jobs and changed a forest request from 525 to 925 m west. The active centre went straight from 0 to 920 m west in all four cases. Full buffers matched on return. These checks cover sampled placement and callback timing. Occlusion, sloped terrain and displayed frame rate require separate evidence.

One concurrent VP8 capture had a 1,351 ms gap at startup, before the first placement callback. The first shot was observed 1.37 s after **C**. Repeating the same instrumented recording with no other test running yielded 3,454 decoded frames over 115.987 s, a maximum timestamp gap of 65 ms and no flat frames. The worst callback gap was 60.6 ms during cloud passage. The longest placement slice took 6.1 ms. Both recordings kept nonnegative estimated margins. In self-review at 45–51 s the hill emerged gradually through cloud. At 69–75 s the individual trees resolved at different distances, though distant woodland still showed strong light and dark patches. The isolated run did not reproduce the startup delay. Its cause is unresolved.

### Tour coast checks

On 23 December 2026, the [tour](../src/tour.js) at `6214e5f` flew over dry land at 94 seconds on Voyager and 123. The revised search found ocean on both seeds and preserved the camera poses on Aster and Night. Two additional [regression seeds](../test/tour.test.js) cover a first choice in polar day (`Survey 2`) and a first search with no coastal candidate (`Survey 42`).

Headless Chrome 159.0.8154.113 on Apple M5, ANGLE Metal, sampled all six seeds at High (1920 × 1080) and Low (614 × 345). At 94 seconds the mesh waterline was negative and telemetry reported Ocean on every visit. Eye altitude above mean sea level was 7.00 m on High and 6.87–7.00 m on Low. At 101 seconds all sites were dry with the sun at 2.87°. The [browser test](../tooling/tour-smoke.mjs) also completed the 116-second Aster tour on Low and checked nine interruptions without errors. These checks do not measure display pacing or the visibility of the sun through terrain.

### Recorded flights

Aster Automatic, High, fixed 1920 × 1080, 800 × 500 CSS viewport, DPR 1. Canvas recording and readback were enabled. The figures below measure requestAnimationFrame callback intervals. The [native procedure](test-method.md#native-performance) requires separate presentation evidence.

| Run | Descent p95 | Ascent p95 | Longest descent blend gap | Longest ascent blend gap |
|---|---:|---:|---:|---:|
| Clear with walking, lighting worktree | 16.8 ms | 16.7 ms | 116.6 ms | 16.8 ms |
| Storm, `89dc9b2` | 16.7 ms | 16.8 ms | 16.8 ms | 33.3 ms |
| Clear with walking, `298be55` | 16.7 ms | 16.7 ms | 116.6 ms | 16.8 ms |
| Clear with walking, startup pass preparation | 16.8 ms | 16.8 ms | 16.8 ms | 16.8 ms |

All four runs landed within 0.001 m of the 2 m clearance target and returned to 50,000 km. The first Clear recording has a sparse descent interval between 15,522 m and 15,286 m, so visual continuity there is inconclusive. The second Clear run reproduced a 116.6 ms gap on terrain entry. With the production startup preparation included in `5710cc0`, the longest blend gap in one repeat was 16.8 ms in both directions. The repeat had no callback gaps above 33.3 ms during descent or ascent. The effect on time to the first startup frame is unmeasured.

Three walking swaps at 4.7 m/s used staged props with zero refusals. At settled orbit the tracked GL buffer and texture requests totaled 47,952 and 33,958,592 bytes respectively before and after flight. These counts exclude driver overhead, browser memory and worker heap. Storm was a flight-only run. Recordings and JSON results are under `evidence/high-clear`, `evidence/high-storm`, `evidence/high-clear-final` and `evidence/high-clear-primed` in table order. The last run exercised the startup change before the elevated-water selection adjustment in the same commit.

## Ridge presets

On `651d35a` each quality preset passed the 2 px orbital-to-local test alone, yet changing presets moved crests. Compared with High, Low differed by over 2 px in 20,266 of 103,680 near-pass columns, with p95 of 6 px and maximum of 35 px. Medium and Ultra reached 22 and 15 px respectively. On the Survey-f82229cb90 descent and return, Low reached 38 px.

With shared refinement near the horizon, [the comparison](../tooling/ridge-presets.mjs) found identical skyline heights across presets for all 103,680 near, 103,680 far and 197,760 moving and boundary columns per preset. Each of the 216 fixed views had zero holes. The far edge rose at most one pixel above the near edge. The High dense profiles still met 2 px at both spacings. The test used Chrome 159 on Apple M5, Clear at 1920 × 1080 and DPR 1. This covers the sampled relief and views. The approximation can miss a sharp peak between samples.

The Low Voyager ridge mesh grew from 7,552 to 65,606 triangles. The first attempt used 131,770. Low terrain transfers for the two inland [worker controls](../tooling/ground-worker-smoke.mjs) grew from 288,072 bytes each to 1,199,928 and 1,223,672 bytes. All seven worker checks reproduced the local meshes and placements. The 96-step median draw plus synchronized readback went from 9.5 to 11.6 ms on Low, 13.3 to 12.4 on Medium, 13.1 to 14.1 on High and 15.1 to 16.7 on Ultra. Peak submitted triangles on Low rose from 13,633 to 66,815. These single runs shared the machine with other tests and include readback overhead.

## Ridge transitions

The [transition probe](../tooling/ridge-transition.mjs) found shifts over 2 px in **53 of 54** mountain views on `9fc4ae5`. The worst was 65 px looking south from Survey-f82229cb90 at 4.5 km. The smooth sphere hid relief visible in the terrain pass. Both passes now draw a shared strip of terrain along the horizon. In Chrome 159 on Apple M5, High 1920 × 1080, the far silhouette extended at most 1 px above the near silhouette and the near silhouette never exceeded the far one. All 54 poses and environments matched the earlier run. No column had an internal gap. The six [dense profiles](#current-ridge-measurements) retained p95 at or below 1.32 px.

The [moving camera](../tooling/ridge-motion.mjs) followed the worst direction from 19 to 4 km and back, Clear at 24 Hz. It matched all sampled skyline columns on return and repeated the starting PNG. Across a 2 cm height interval straddling 18, 16 and 4.2 km, the maximum shifts were 0, 0 and 1 px. The previous mask overrode partial opacity and exaggerated the 16 km boundary in the composite. The fixed-pose comparisons above isolate each pass. During the 312.5 m steps, the largest change was 17 px near 4 km. The distant sky remains hazy and relief eases toward a sphere from 16 to 18 km.

Median draw plus readback over the 96 steps rose from 12.9 to 13.3 ms. In the 16–18 km strip, culling unreachable rings cut submissions from 121,352 triangles in the initial fix to 45,740–67,350 without changing the sampled skyline. All twelve Low color checks passed on descent and ascent. These offscreen comparisons exclude display timing.

## Local ridge changes

The [worker probe](../tooling/ridge-swap-smoke.mjs) used Chrome 159 on Apple M5, Clear, 1920 × 1080 at DPR 1. It approached all six mountains from both sides at 240 m and 1 km clearance. On `6f814d8` the local skyline exceeded the 2 px limit in 22 of 24 High views and all 24 Low views. The largest nearest-edge distances were 11 and 127.91 px respectively. These shifts occurred even though the previous [orbital comparison](#ridge-transitions) passed.

Broad subdivision around ridge lines raised one trial mesh to 2.64 million triangles. Limiting extra subdivisions to likely silhouettes reduced that cost. On Low, checking the cell centre alone still gave a 34 px shift. Matching boundary spacing and checking the corners left one 2.24 px shift at Survey-c56a77f85c. The Low check now also includes the closer adjacent angular sector.

All 96 final pairs passed in both directions. The 48 starting views on Low and High matched the controls exactly. All 1,920 columns had a crest and no holes. At each replacement the eye moved less than 1 µm and each unit basis vector changed by less than 10⁻⁸ in Euclidean length. The cost is concentrated in mountainous views. On Low the maximum active terrain data grew from 3.46 MB to 24.34 MB and peak submitted triangles from 46,182 to 460,210. The table gives maxima over 24 pairs per preset. Terrain data includes CPU vertex, index and tree arrays. Preparation includes idle scheduling and the extra diagnostic draw and readback. The runs overlapped other checks.

| Preset | Shift (px) | Active terrain (MB) | Preparation (ms) | Staged uploads (ms) |
|---|---:|---:|---:|---:|
| Low | 2.00 | 24.34 | 1,971.6 | 12.6 |
| Medium | 1.42 | 27.01 | 2,290.7 | 13.7 |
| High | 1.42 | 36.28 | 2,325.9 | 15.7 |
| Ultra | 1.42 | 42.16 | 1,979.8 | 18.0 |

The [lateral flights](../tooling/ridge-flight-smoke.mjs) used Voyager and Survey-f82229cb90 on High and Low. Each of the four 192-step flights moved about 1,055 m before returning within 22 m of the start. Each crossed one live worker exchange and eleven intermediate weights. On `6f814d8` the depth projections missed both adjoining crests by over 2 px in 12 of 1,448,765 cases. The revised flights had no such isolated miss among 1,448,031 samples. Misses on one or both sides fell from 10,044 to 4,048. Occlusion, mesh motion and parallax can all contribute. Worker completion times and camera paths differed slightly.

Fixed columns still had 5,783 one-step reversals above 1 px, down from 6,608. The largest fell from 14 to 3 px. A change at one column can occur as different stones pass through the ray. In self-review of the two separate High color sequences, the skyline stayed connected and the survey valley opened gradually. Voyager showed a square pattern on the lit face. These routes test lateral movement with the original heading. They do not cover every turn, zoom or altitude.

### Turning across a ridge

The [reversal probe](../tooling/ridge-swap-smoke.mjs) builds the departing mesh while facing north, turns south and crosses the streaming boundary. On `70ac25d`, 46 of 48 Low and High pairs exceeded the 2 px limit despite passing with the initial southern heading. Voyager moved by 171 px on Low. The High maximum was 15.13 px on Survey-f82229cb90.

An initial four-sided sweep reached 2.56 million triangles in a trial mesh. Reducing the safety margin at every distance missed a near Voyager ridge by more than 150 px in the CPU projection. The revised sweep keeps the near margin, samples distant peaks more often and drops unused trial vertices. On Chrome 159, Apple M5, Clear 1920 × 1080 at DPR 1, all 48 original and replacement camera pairs matched the earlier poses exactly. All 1,920 columns had a resolved crest with no holes. Maximum shift was 2 px on Low and 1.42 px on High.

The additional directions increase memory and preparation time. On Low peak active terrain arrays rose from 24.34 to 43.19 MB, with the longest observed preparation rising from 1.59 to 3.61 s. On High they rose from 36.28 to 47.64 MB and from 1.91 to 2.95 s. These include the diagnostic pause and readbacks, under varying concurrent load. Peak submitted terrain triangles fell from 460,210 to 336,395 on Low and rose from 1,227,235 to 1,354,286 on High. The cameras in this test are level or slightly pitched. Wider lenses, roll, large altitude changes and other directions can expose different silhouette errors.

Medium initially shifted 3 px on the eastern Night approach at 1 km. Including the lower of two adjacent slope estimates reduced it to 1 px. The 24 Medium reruns and 24 Ultra pairs all stayed within 1.42 px. All four 192-step lateral flights passed again. Of 1,448,035 tracked skyline samples, 4,125 missed a neighbouring frame by more than 2 px on one side, previously 4,048. None missed both neighbours. The largest fixed-column reversal remained 3 px.

## Current ridge measurements

High, 1080p, level camera 240 m above each frozen mountain site, lens 1.17. The [ridge probe](../tooling/ridge-error.mjs) supplies the same camera to the builder and the independent dense reference projection. Counts include all rings before culling.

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

The [terrain probe](test-method.md#terrain-and-picking-probe) compares the active ring geometry with the procedural surface at 22,701 locations per seed. The projected ridge measurements use 61 columns of a 1080p camera over a 1–12 km depth interval. They estimate geometry error independently of clouds, shading and camera motion.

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
