# W2 · Geography that explains the landscape

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#w2--geography-that-explains-the-landscape) · [Method](../testing/watersheds.md) · [Architecture](../architecture/water.md)

## Findings and next checks

The [six-seed survey](#six-seed-survey) found continuous downhill channels, single lake outlets and no raised offshore banks at the sampled positions. [Outlet swaps](W1-terrain.md#tidal-inlet) cover both banks of twelve mouths. The bank profile still simplifies erosion.

## W2a · Drainage

[Catchment tests](../../test/inland-water.test.js) and the [six-seed survey](#six-seed-survey) cover both drainage graphs, junctions, lakes and mouths. The [mesh transects](#river-transects) crossed 10,583 ring joins per preset without a dry break. Maximum rise was below 5.88 mm.

## W2b · Geographic plausibility

The [survey](#six-seed-survey) covers twelve lakes and outlets. [Feeder streams](#feeder-streams) narrow toward their sources. [Bend deposits](V2-water-clouds.md#bend-deposits) vary the exposed gravel. [Valley profiles](#valley-profiles) check inland fill. The cross-section still simplifies erosion and bank collapse.

## W2c · Water continuity

The [replacement survey](#replacement-survey) met the 5 cm limit across four presets. [Live crossings](#live-bank-crossings) checked picks, plant roots, telemetry and hover height. [Lake rim hovers](#lake-rims), [Reed bank masks](W1-terrain.md#shoreline-alignment) and the [Night bay](W1-terrain.md#tropical-bay) have regression checks. The [grazing fork](#grazing-fork) check compares wet and dry points near a tributary tip. [Outlet swaps](W1-terrain.md#tidal-inlet) check full shorelines and the bar between the river and a shallow inlet.

## Valley profiles

On `82e9a99`, Night's Reed tributary appeared to flow on top of a ridge. The [valley survey](../../tooling/watershed-profile.mjs) found 105 of 5,142 main-stem stations and 86 of 2,172 fork stations more than one nominal channel depth above **both** valley sides. Voyager Vale reached 294.80 m above the higher side and Night Reed reached 343.49 m. The 24 m threshold is a regression check for inland fill. The separate offshore check still requires zero artificial banks.

With `aster-3.13`, the maximum over those stations was 13.92 m on the main stems and 15.03 m on the forks, rounded up. None exceeded 24 m. The six-seed downstream check retained all 16,643 wet stations with no rise in water level downstream. The outlet grids still found zero raised offshore stretches. At 100 m spacing these profiles can miss smaller features, and a single steep side can still support the channel.

The [oblique comparison](../../tooling/valley-smoke.mjs) held eye position within 0.001 mm and matched environment and basis across five camera sweeps on Chrome 159, Apple M5, High 1920 × 1080. All five returned to identical pixels on each build. Night's fork followed the opposite side of the valley. In the new view the enclosing slopes rose above the channel. The 96-step median draw plus readback on its previous route fell from 30.7 to 25.7 ms and on the new route rose from 28.6 to 48.0 ms under concurrent load. Terrain submissions for the initial view on the new route grew from 172,218 to 232,215 triangles. The upstream end appeared squared off in both builds.

All 216 [shoreline comparisons](../../tooling/shoreline-smoke.mjs) across outlets, springs, lake margins, junctions and forks had zero pixel shift. Each fork centre was wet in both passes. Eight lake hovers, the orbital bank picks, river motion and four live bank replacement sites passed again. Across 168 sections, each preset matched all 6,136 wet and 2,093 dry classifications and met the 5 cm replacement limit. The largest change was 2.36 cm on Low and 3.46 cm on Medium through Ultra, rounded up.

## Grazing fork

The [oblique test](../../tooling/fork-tip-smoke.mjs) on `bf3c849` found 1,895 false dry observations on Night's Reed tributary. All 16,550 wet and 6,620 dry mesh samples had the expected sign. At 2 km, 739 of the 1,655 wet samples looked dry because the projection began on land past the fork. The first attempt still missed five at 1.5 km. Accepting the first wet estimate could send the next one past the far bank.

Starting from a wet estimate close to the regional level restored all 16,550 wet observations and retained all 6,620 dry ones. All 26 ray tests at the fork also reproduced the original point within 1 cm. The [orbital pick](../../tooling/bank-pick-smoke.mjs), five destination replays, eight lake hovers, river motion and four bank replacement sites passed again. Across the six seeds, the 216 High shoreline pairs at outlets, forks, lakes, bends and headwaters also matched in both directions at 1920 × 1080.

The High 1920 × 1080 [valley sweep](../../tooling/valley-smoke.mjs) in Chrome 159 on Apple M5 showed a rounded tributary end. The median of 96 draws with readback on the new Night route rose from 15.1 to 16.2 ms. The four other median increases ranged from 0.1 to 2.0 ms. These are individual runs with concurrent test activity.

## Replacement survey

On `9a0facc` the [two-frame survey](../../tooling/water-replacements.mjs) found 478 Low water heights outside the 5 cm limit on six seeds and two wet/dry errors. The largest jump was 95.86 cm. On High, Aster and Voyager alone had 240 failures and a 2.52 m jump. Straight reaches met at sharp changes of slope. Smoothing those joins still left triangles that spanned both a bank and shallow water.

With `aster-3.11` and finer shoreline cells, all four presets passed 6,136 wet and 2,093 dry probes each across 168 sections in twelve catchments. Three more probes per preset fell inside the excluded band. The largest replacement change was 2.41 cm on Low and 3.46 cm on Medium, High and Ultra, rounded up. The largest error from the generated level was under 3.46 cm. The [six-seed survey](#six-seed-survey) again found no downstream rises, dry breaks or raised offshore banks.

At 900 m in Chrome 159 on Apple M5, [two origins per bank](../../tooling/water-replacement-smoke.mjs) covered the steep Voyager Vale reach, Aster Reed confluence and both survey seeds' estuaries. Low and High at 1920 × 1080 retained 5,736 wet and 4,306 dry probes, with 290 exclusions. All 40,168 pixel classifications matched across the origins and wave settings. The largest spread among generated and drawn water heights was 1.91 cm, rounded up. All 156 High shoreline pairs at 4.5–15.5 km in the outlet, inland and survey checks agreed exactly. Eight lake hovers, orbital bank picks, river motion and five destination replays passed again.

Low now builds 18 adaptive rings near watersheds. [Worker parity](../../tooling/ground-worker-smoke.mjs) held at all six sites. The Aster river rock site used 3,950,136 bytes of terrain arrays and the Voyager spillway used 1,819,640. These fixed probes sample independent mesh builds and exclude the ambiguous waterline strip. They leave live eviction, intermediate blends and unsampled banks open.

## Live bank crossings

The expanded check on `aster-3.12` repeated all eight Low and High routes at 1920 × 1080 in Chrome 159 on Apple M5. At 400 km, 32 orbital selections reproduced the same coordinates and surface labels with waves off and at maximum. Each projected within 0.001 px of the click. On a separate 2 m hover at one wet selection per route, switching waves preserved the exact eye height and the water label.

The clicks and fixed probes yielded 83,766 point observations across 24 swaps and 683 intermediate frames. No sampled point changed wet/dry state and the maximum water spread was 1.18 cm, rounded up. Telemetry agreed with the drawn support at 865 wet and 447 dry positions. Two samples fell in the excluded edge band. All 362,968 sampled plant roots were on dry triangles within 0.021 mm of their intended embedment, including 84,175 observations during blending. These counts include repeated observations. The High flight at the second survey mouth sampled no roots during the blend.

The [streaming flight](../../tooling/water-stream.mjs) on `53f8b9d` crossed four banks and returned with maximum waves at 100 m, on Low and High in Chrome 159 on Apple M5 at 1920 × 1080. Each leg covered at least 2.72 km along the basin's east axis. The first run saw 26 terrain replacements and 731 samples inside the 480 ms blends. A second run against a pinned copy saw 24 replacements and 675 blend samples.

Across 157,391 point observations the largest water-level spread including the reference level was 1.18 cm, rounded up. No sampled location changed wet/dry state. The minimum eye clearance was 99.79 m, all camera position changes at the instant of replacement were below 1 mm and no swaps were refused. The return ended within 1.32 m of the starting east coordinate. This samples the support mesh during flight. The separate pixel test above covers visible shorelines at rest.

## Six-seed survey

After freezing `76c7500` and `45373f8` we drew **Survey-f82229cb90** and **Survey-c56a77f85c** once with five random bytes each. Both builds use the same `aster-3.9` generator. The two strings join the four reference seeds in subsequent regressions. This automated draw leaves independent assessment open.

Reed and Vale were available on all six seeds. The [profile tool](../../tooling/watershed-profile.mjs) recorded 16,643 main and fork stations across twelve catchments. The largest sampled rise downstream was 0 m with no dry stations. Across 1,398,276 outlet samples there were no raised offshore banks or elevated sections with open sea on both flanks. Both flanks reached land at all twelve landing sections. The two new seeds' Reed and Vale mouths were 57.4 and 59.0 km, then 58.1 and 60.4 km downstream of their lake centres.

The [drainage tests](../../test/inland-water.test.js) checked 1,440 radial sections per lake. Each rim had one inlet and one outlet with the bed submerged at all three insets. The main stem checks now start within 101 m of the spring or ice terminus, then continue downstream every 100 m. Fork samples are 50 m apart. These are measurements of the continuous terrain functions. A separate [mesh check](#feeder-streams) addresses gaps introduced by rendering.

## River transects

On `8a4a641` the [transect check](../../tooling/river-transect.mjs) followed Reed and Vale in each of the six seeds through the indexed triangles used by the renderer. Each preset covered 28,925 segments in 731 local frames. The 24 routes per preset include the main stems through the lakes and out to sea, plus both tributaries per seed up to their junctions.

| Preset | Triangle spans | Ring joins | Largest downstream rise (mm, rounded up) |
|---|---:|---:|---:|
| Low | 208,550 | 10,583 | 5.88 |
| Medium | 330,020 | 10,583 | 5.83 |
| High | 330,527 | 10,583 | 5.83 |
| Ultra | 330,541 | 10,583 | 5.83 |

The signed waterline stayed below −1.13 m throughout. All ring crossings agreed in height and the largest uncovered length from numerical rounding was under 10⁻¹² m. The largest rise occurred between successive terrain frames on Aster Reed. Every frame change met the 5 cm limit. This check covers the mesh along the specified polylines. It leaves the visible width, bank appearance and moving water effects to separate checks.

After unifying the position calculations at the regular and adaptive ring boundary for [forest replacements](V3-landscape.md#forest-edge-replacement), all four presets passed again. The same 28,925 segments intersected 209,655 spans on Low, 331,125 on Medium, 331,632 on High and 331,646 on Ultra. Each retained 10,583 ring joins and the same maximum downstream rise. The largest numerical gap was below 2 × 10⁻¹² m.

## Lake rims

The [rim scan](../../test/inland-water.test.js) found raised riverbanks just inside the lake outline on 1,356 of 11,520 bearings with `aster-3.4`. The worst bed was 17.44 m above lake level. With `aster-3.5`, all 34,560 inner samples were underwater. Every lake had one upstream inlet and one downstream outlet. Each dry rim sample was above lake level. This checks the immediate rim. Lower ground can occur farther beyond the rim.

Chrome 159 on Apple M5, High 1920 × 1080, Clear, showed water but labeled all eight [rim probes](../../tooling/lake-rim-smoke.mjs) as land on `6825d17`. The eye was 18.61–18.70 m above lake level. On the corrected bed all eight reported inland water and held the eye within 1 mm of 2 m with waves at both 0 and 3. No object roots were found within 25 m. A separate [controller descent](../../test/target-controller.test.js) to the Aster Reed probe confirmed water before launch and arrived in hover mode.

## Estuary banks

The [estuary comparison](../../tooling/estuary-smoke.mjs) traced the rectangular bank on `123` Vale to a moisture threshold overriding sea level at damp channel margins. On `0015298`, both passes classified the same 776 submerged samples as land, including a bed 14.82 m below sea level. The shader now checks coastal relief even along a raised river.

At 4.5 km in Chrome 159 on Apple M5, High 1920 × 1080, the revised masks each agreed with all 1,290 wet and 6,797 dry samples. Another 233 ambiguous points were excluded. The rectangular extension disappeared from the `123` Vale composite. The 48 [outlet comparisons](W1-terrain.md#eight-outlets) still matched in both directions with 208,715 shoreline pixels per pass. These checks cover fixed poses and exclude animated surf.

## River profiles

On 20 December 2026, Node 26.14.0 sampled both catchments on each reference seed using the [cross-section procedure](../testing/watersheds.md#watershed-cross-sections). Six of eight landing sections had sea on both sides. On Aster Reed, the generator raises the original bed by 234.3 m at the channel center. A downhill water profile can therefore pass the drainage test while failing W2b.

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

## Estuary follow-up

The prior bank blend could lift seabed above sea level beyond the river mouth in both catchments of all four reference seeds. The [correction](../../src/inland-water.js) keeps the river carve but removes bank uplift seaward of the mouth and eases it in over the first 600 m upstream. The [regression](../../test/inland-water.test.js) reproduces the uplift on `88b7574` and passes for all eight catchments on `aster-3.1`. The full suite passes 86 tests.

The matched High 1080p Mac comparison at Aster Reed shows the offshore strips removed from the **local terrain view**. The orbital approximation is unchanged. Repeating the profile probe on `aster-3.1` reproduced all eight rows from `88b7574`, including the raised stretches farther upstream. The two-way 2 px shoreline test and same-landmark recognition still need verification.

## Feeder streams

The [cold flight](#cold-watershed-flight) showed a rounded river head 1.77 km short of the Voyager glacier. In `aster-3.8` the channel reaches the ice. At 150 m downstream from their respective sources the eight streams are 124–256 m wide. The [profile checks](../../test/headwaters.test.js) sample the upper reaches at 10 m intervals and check both banks, flow direction, bed clearance and ice separation.

Initial mesh checks found 26 cm of Low error at 5.7 km lateral offset. At 13.4 km on Medium, 22 of 195 samples were dry. With the new sampling limit, [all 195](../../test/inland-water.test.js) were wet at both offsets on each of the four presets. Each sample was within 2.5 cm of the analytic level. On High, the [shore masks](../../tooling/shoreline-smoke.mjs) matched exactly in both directions across the 24 source views at 4.5, 10 and 15.5 km.

Against `1c55a8b`, 12 of the 18 [High headwater views](../../tooling/headwater-smoke.mjs) in Chrome matched both pose and environment. The source and return views changed eye height and are excluded from direct comparisons. From 1 km over the ice the stream now bends and narrows toward the viewer. The sand band still follows both banks too evenly. At this pose the draw grew from 235,590 to 245,212 terrain triangles. Median draw and readback time over seven draws was 14.0 and 13.9 ms. Both builds produced 96 frames in each direction at 1920 × 1080. The separate glacier and current checks also passed.

## Cold watershed flight

The [route probe](../../tooling/landscape-route.mjs) followed Voyager Reed from 400 km orbit to ice at 44.216200° N, 48.132988° E. After lifting to about 1 km it followed the upper channel, lake, spillway, confluence and lower bend. It descended through 100 m over a mixed stand, landed on the west bank near the mouth and walked upstream. The return retraced the landmarks, landed on ice and climbed back to 50,000 km. The flight used Chrome on the M5, 1920 × 1080, Clear, fixed solar time and normal input handlers. The test steered from camera feedback. Both the route and input events are in the run log.

On `abf0d37`, Low sampled the spillway at 803.982 m outbound and 803.380 m on return, a **60.2 cm** disagreement. At 1 km clearance Low also classified the dry beach checkpoint as wet. [Rebuilding those same Low terrain frames](../../test/inland-water.test.js) with shoreline refinement gave 803.4133 m and 803.4140 m and restored the dry classification. The nine recorded Low site builds used 31,674–41,774 triangles each, up from 7,552. Single local CPU builds took 58–74 ms, previously 21–31 ms. Low flight now prepares these sites on the terrain worker.

The [round-trip comparison](../../tooling/compare-landscape.mjs) used High on `abf0d37` and Low with the fix. At the four water checkpoints the largest outbound versus return difference was 0.14 mm on High and 3.61 mm on Low, rounded up. Across presets the largest difference was 4.91 mm. The beach was dry on approach and landing. All 1,034 plants and stones within 60 m of the forest checkpoint matched on all four visits, with less than 0.51 mm root drift.

The walks covered 1,077 m and 1,073 m respectively. The ice return misses were 0.91 and 0.57 m. None of the 27 High or 51 Low replacements lost contact or corrected the eye by more than 0.006 mm. No sampled penetration or browser error occurred. The two uncut VP8 recordings decoded to 4,468 frames in 217.6 s and 5,865 in 206.6 s with maximum timestamp gaps of 410 and 385 ms. Callback gaps reached 373 and 305 ms during steering, recording and readbacks. These figures do not measure displayed cadence. The sampled views still show a rounded source, even sand bands and a soft distant canopy. Independent playback review remains open.
