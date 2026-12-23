# V3 · Landforms and foreground

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#v3--landforms-and-foreground) · [Method](../testing/landscape.md) · [Architecture](../architecture/vegetation.md)

## Findings and next checks

[Forest replay](#forest-replay) and [understory](#understory) show mixed stands. All four [landscape routes](#landscape-route-coverage) passed the High and Low checkpoint comparisons. [Four flyovers](#long-forest-approaches) test long approaches. Biome recognition remains open.

## V3a · Landforms

[Cold headwaters](#cold-headwaters) have U-shaped sections and a cirque. [Dry sections](#dry-sections) show cliffs, debris and dune crests. [Biome recognition](#blind-review) remains unverified.

## V3b · Surfaces

[Reed bank checks](V2-water-clouds.md#reed-bank-checks) cover wet and dry gravel. [Grassland](#grassland-floor), [woodland floor](#woodland-floor), [dry sections](#dry-sections) and [glacier surface](#glacier-surface) have motion checks. [Scree and sand](#scree-and-sand) have matched walking and reframe tests at nine sites. [Rock faces](#rock-faces) have twelve matched views and two lateral flights. [Snow and ice](#wind-packed-snow) have four ground tracks and two ridge views. Review remaining brightness changes on Night.

## V3c · Vegetation

[Forest replay](#forest-replay), [understory](#understory), [wind-shaped trees](#wind-shaped-trees) and [distant canopy](#distant-canopy) cover mixed stands and distant clearings. [Fast reversals](#fast-reversals) preserve foreground instances. The [crown check](#forest-edge-replacement) tracks trees on both sides of 48 swaps. [Broadleaf sprays](#broadleaf-sprays) follow their twigs through wind and reversal. The [longer flights](#long-forest-approaches) check the same trees through the fade in both directions.

## Blind review

A fresh [review kit](../../tooling/review-kit.mjs) compares `e379be2` with `961f77b`. All 38 still poses and 384 motion samples matched in camera and environment. The two captures used the same `aster-3.13` generator. Three candidate stills changed from the earlier `c7ab5cc` kit, inside clouds, at the coastline and over open ocean. The offline check decoded all 36 images, played all seven videos and verified export and scoring with 29 synthetic answers. The answer key is separate. This kit has no independent scores.

After the [bed optimization](W1-terrain.md#bed-evaluation), all 38 fixed views, 384 frames of the four paired flights and 288 frames of the three water clips matched the candidate PNG files in this kit byte for byte. The separate live startup screenshot differed. It sampled 28.3 ms of simulation time compared with 30.8 ms on the earlier run and is outside the fixed comparison.

The [motion comparison](../../tooling/motion-review.mjs) adds four pairs to the offline form. The original `f5fbe4c` control failed exact camera equality at the atmospheric horizon after the change to radial height. We retained that rejection. On `e379be2` and `c7ab5cc` the same 38 High still poses and all 384 pairs of camera and environment samples matched exactly. An initial descent from 5,350 to 3,450 m stayed inside opaque cloud. The 8,500 to 1,100 m replacement showed the top, gray interior and water on exit. The other paths crossed the forest edge, coast and Voyager ridge. The [form test](../../tooling/review-smoke.mjs) verified frame stepping, seven videos, 36 images and 29 synthetic answers. At 1× all seven four-second clips completed with zero dropped frames in headless Chrome 159 on Apple M5.

In self-review, I inspected samples from the randomized clips and stills before scoring. I already knew the scenes and had seen earlier captures. The water identifications matched all three types and the 100 m views matched all eight biome labels. Alpine was a low-confidence choice based on the open slope and scattered conifers. I preferred the revised ridge at 0–3.8 s for the joints and horizontal layers in place of a square grid, and the mountain still for the distant ledges. I rated 15 pairs unchanged and the gray inside-cloud still inconclusive. The ocean still showed two short marks near the horizon in both builds. Independent ratings remain open.

The [gallery](../../tooling/scenic-gallery.mjs) matched 38 Aster poses between `f4896bf` and `6977b27` in Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. Each build supplied 14 named views and eight biomes at 2, 100 and 1,000 m, all at 35 s and exposure 1. The HUD startup images were captured separately. The [motion study](../../tooling/water-review.mjs) on `6977b27` recorded 96 frames per water type at 24 Hz, 12 m above water in Clear at local noon. Each view changed after one second and returned exactly on rewind.

The [offline form check](../../tooling/review-smoke.mjs) played all three four-second clips, decoded 36 images and round-tripped 25 synthetic observations through local download and scoring. No independent ratings have been collected. See the [blind review procedure](../testing/visual.md#visual-comparison) to generate a new randomized kit.

## Wind-shaped trees

The [exposed slope test](../../tooling/wind-pine-smoke.mjs) compared five High 1080p views against `53f8b9d` in Chrome 159 on Apple M5. All five camera poses, selected root coordinates and random variation values matched. Within 120 m of the two Voyager Reed sites, 42 of 46 and 38 of 47 mature conifers showed the wind-shaped form. The other stands had nine of 21 at Night Reed and four of 22 at Aster Vale. The first Voyager pine shortened from 14.99 to 9.45 m. The paired 96-frame walks retained 2 m clearance. Changing wind time moved the foliage and rewinding reproduced each still exactly.

The new form added one or two color draws per view. At the first Voyager site the visible props went from 434,190 to 428,498 triangles. Median draw plus synchronized readback changed from 23.60 to 24.55 ms over eight draws on a shared device. The [worker test](../../tooling/ground-worker-smoke.mjs) matched all seven terrain and instance sets, including the exposed stand. [Root checks](../../test/surface-props.test.js) recovered the same trees after translating the frame by 311 m east and 127 m south. Wind exposure is a local terrain approximation. The test does not rate whole-forest motion or the long-range canopy transition.

## Distant canopy

The [canopy check](../../tooling/canopy-smoke.mjs) used High 1920 × 1080, Clear, on Aster in Chrome 159 on Apple M5. At 1,800 m on `b25faa8`, changing vegetation density had no effect on the sampled pixels. In the revised build the response correlated with packed tree counts at 0.934 in temperate forest and 0.778 in tropical forest across 225 squares each. Half density produced a smaller response than full density. Zero matched disabled in every sampled channel. The desert control remained byte-identical across builds.

The first version projected distant stands at sea level, producing radial streaks in the 9.5 km blend. After correcting the sample radius, the canopy responses of the two passes correlated at 0.988 and 0.929 respectively over 518,400 pixels per site. Self-review of the approach found clearer forest openings. Groups of crowns still look flat at grazing angles. The 96-frame approach and reversal reproduced its first frame exactly.

In separate runs the median of seven draws with one-pixel readback rose from 8.9 to 9.9 ms at the 1 km temperate approach and from 7.7 to 10.7 ms at 9.5 km. Computing the hidden orbital canopy at low altitude had cost 12.4 ms total at 1 km. Skipping it reduced that overhead. Poses and submitted instance counts matched across all six views. These measurements exclude display timing.

## Fast reversals

The [delayed placement check](../../tooling/prop-reversal-smoke.mjs) returned to the original view four times before allowing queued work to run. On `963ed3a` an obsolete callback replaced the active vegetation and stone buffers. At 2 m in tropical forest, 2,612 visible instances fell to 475. The first draw after release changed 1,460,552 pixels there, 903,968 over temperate forest, 87,455 over the Aster Vale ridge and 79,429 at the land site.

The callback now drops its destination when the eye returns inside the active window. All four 1920 × 1080 High buffers in Chrome 159 on Apple M5 matched exactly, including the first draw after release. No repair was queued. A further reversal followed by movement 925 m west before release rebuilt each active band at the latest requested position. At most one callback per band was pending throughout.

## Moving vegetation windows

The [landmark journey](../../tooling/landmark-journey.mjs) on `bfd171f` covered 1,007 m on foot and 50,041 m out and 50,048 m back in low flight on Aster. It returned within 6.77 m of the flight start and retained the pin through ascent. The largest eye correction across 88 swaps was below 1 mm. All 88 exceeded the previous 28 m limit for using prepared vegetation.

For a shorter comparison, each run walked 1 km and flew two 5.5 km legs on Aster in headless Chrome 159 on Apple M5, High 1920 × 1080, Partly cloudy. Times measure the terrain commit through placement and instance upload submission. Each entry gives nearest-rank p50 and maximum in ms for one run.

| Phase | Swaps per run | `bfd171f` | Independent windows |
|---|---:|---:|---:|
| Walk | 6 | 56.8 / 196.1 | 9.2 / 11.6 |
| Outbound | 4 | 52.8 / 61.0 | 10.3 / 21.9 |
| Inbound | 3 | 52.2 / 58.0 | 12.9 / 42.3 |

On the revised walk, all six swaps used worker trees and stones with cached saplings and ground cover. On the return visit each build reproduced all checked instances within 60 m of its flight start (1,133 on the original and 1,135 on the revision). The two starts differed slightly because of input timing. The [paired readbacks](../../tooling/props-swap-pixels.mjs) matched exactly on 12 fixed poses, including mixed sources and fully cached placements. Other checks shared the device. Browser callback gaps still reached 166.8 ms on the revision, including time outside swaps. Displayed FPS remains unverified.

## Glacier surface

The [glacier probe](../../tooling/glacier-smoke.mjs) used High 1920 × 1080, Clear in Chrome 159 on Apple M5. Against `64d0730`, both face and margin views improved in self-review. Blue ice, exposed rock, pale snow and the margin are distinguishable. The first fracture pattern produced conspicuous loops. The revised pattern uses tapered splits, though the spacing still looks regular in places. Powder detail on the adjacent slopes is subtle.

The two close sites changed from tundra to snow and ice. The surface rose 39.94 m on `123` and 108.98 m on Voyager. These visits compare equal clearance at different elevations. The number of packed instances within 45 m fell from 122 and 164 respectively to zero. At fixed time, the 96-frame sequence on `123` moved 1.4 m and back, held 2 m clearance within 1 cm and reproduced its first image exactly.

Median draw and one-pixel readback over seven calls at the matched Voyager face went from 11.0 to 12.1 ms. The first implementation took 24.6 ms. Sharing the drainage calculation and changing the fissure model reduced that cost. Other sessions shared the device. The result excludes independent review, presentation timing and a continuous crossing of the ice margin.

## Cold headwaters

The [headwater profiles](../../test/headwaters.test.js) on `aster-3.6` found a broad valley floor, snow on both flanks and a high headwall on Voyager Reed and `123` Reed. The former channel cutoff on `123` produced a 171.46 m height step in 20 cm of travel. After extending the blend, the same interval changed by 9 cm. This correction affects warm river sources too.

On the 500 m [landscape grid](#landscape-route-coverage) at Voyager Reed, snow candidates increased from 0 to 1,872 and forest samples fell from 10,823 to 8,127 out of 11,323 land points. Maximum elevation rose from 1,727 to 4,306 m. Reed on `123` reached 4,467 m and remained too cold for forest. The six warm catchments had no snow candidates in either version.

The [browser comparison](../../tooling/headwater-smoke.mjs) used Chrome 159 on Apple M5, High 1920 × 1080, Clear. Compared with `d13bd6b`, Voyager's 760 m approach improved in self-review. Peaks frame the inlet and the valley opens downhill on return. The channel head still looks rounded and the forest disappears at distance. The two cold rim views had different elevations at the same clearance and are excluded from matched comparisons. At the Voyager valley pose, submitted ground triangles rose from 114,298 to 257,185 and the median of seven draws with one-pixel readback rose from 7.5 to 12.0 ms. These timings do not establish presentation rate.

## Woodland floor

The [floor check](../../tooling/floor-smoke.mjs) used High 1920 × 1080, Aster, Clear, Chrome 159 on Apple M5. In self-review against `8be1109`, the 2 m stand and close views improved. The former smooth green gaps between clumps now show damp earth, moss and individual fallen leaves. Grass blades and shrub leaves still appear angular. The desert control was byte-identical. Both 96-frame sequences cover 1.4 m out and back at 24 Hz, ending at the starting position. Clearance stayed within 1 cm of 2 m.

The first implementation let a height change under a fixed eye shift the litter. After a 32 m change of terrain origin, luminance error at 1,681 fixed directions fell from 8.94 to 1.55 levels RMS on a 0–255 scale with radial projection. The nearest tested 2 px offset gave 6.51. Eight small walking steps scored 1.44–2.21 versus 19.43–25.20 at the original screen pixels. Mesh differences, lighting and filtering all affect this comparison.

The median of nine draw and one-pixel readback times rose from 6.9 to 8.4 ms looking down without plants and from 11.6 to 13.7 ms in the stand. These diagnostic samples include synchronization. The forest return, seven terrain detail controls and six Reed views passed separately. Large-scale motion and display performance remain unverified.

## Scree and sand

The [ground check](../../tooling/floor-smoke.mjs) used Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1 in Clear morning light. All ten camera poses and environments matched `54479df`. In self-review the Aster bench at 3,023 m gained angular chips among patches of soil and grass. The previous material looked almost uniform. The canyon apron lost its smooth rounded stones and fine diagonal striping. The dune kept its ripples. Snow at the 123 ridge retained the same measured detail contrast.

At each of nine downward views the probe compared 1,681 fixed directions. After rebuilding the mesh 32 m east, the ratio of tracked luminance error to the best 2 px offset fell from 0.97 to 0.21 on the apron, 0.82 to 0.44 on the dune and 1.04 to 0.13 on the bench. Low contrast limited the original bench comparison. The first revision still reached 0.55 during a step and 0.54 after a rebuild. With softer height gradients and finer sand, all 72 step ratios were below 0.47 and all nine rebuild ratios below 0.45. Eye drift stayed below 6 µm. All 144 pairs matched exactly on the three 96-frame fixed-time reversals.

The extra detail costs time. Median draw plus synchronized readback across nine draws rose from 7.1 to 9.2 ms on the apron and 4.8 to 7.1 ms on the bench. The Node suite overlapped part of the second run. These figures do not isolate GPU time or measure display cadence.

## Wind-packed snow

In Chrome 159 on Apple M5, the two Clear morning views of seed `123` retained a visible grid on `d768410`. With wind-aligned drifts, the [32 m measurement](../../tooling/strata-smoke.mjs) over 446,294 samples fell from 6.19% to 1.14% on average. The peak fell from 8.90% to 2.05%. At 240 m and 1 km RMS luma contrast rose from 1.13 and 2.27 to 5.05 and 5.73 levels. The ten mostly bare rock views changed by less than 0.012% in contrast. Only Night had a measurable change there. I could see a band of textured snow wrap around the ridge at 240 m. The distant slope still looks soft.

The [ground check](../../tooling/floor-smoke.mjs) used High at 1920 × 1080 on both glaciers and adjacent snowfields. After rebuilding 32 m east, the ratio of tracked luma error to the best 2 px offset fell from 0.88 to 0.19 on the ice on seed `123` and from 0.95 to 0.07 on Voyager. Improving crack precision alone left the ratio above 0.83. Sampling the slope on both sides of each vertex stabilized the lighting. Both snowfield ratios were below 0.11. Across 32 walking steps all ratios were below 0.26. The eye moved less than 1 µm on each rebuild. On seed `123` all 96 frame pairs repeated exactly on the two walks. In self-review the cracks passed across the frame smoothly. The snow had less contrast than exposed ice.

Median times over nine draws with a one-pixel readback changed from 6.9 to 8.6 ms on ice and 5.9 to 7.3 ms on snow on seed `123`. The Voyager samples rose from 8.1 to 8.8 ms and 5.9 to 17.6 ms. Other Chrome checks overlapped some of these draws. In an isolated repeat the four medians were 8.0, 6.9, 8.5 and 7.0 ms in the same order.

## Rock faces

The [rock check](../../tooling/strata-smoke.mjs) compared twelve matching High views at 1920 × 1080, DPR 1 in Clear morning light on Chrome 159, Apple M5. At 240 m and 1 km over Voyager, a square pattern covered the steep face on `0f9318b`. A first rotated grain replaced it with regular stripes. With folds and downhill fractures, the mean 32 m modulation across three planet axes in ten views fell from 4.92% to 0.80% over 2,237,168 samples per build. The maximum fell from 9.49% to 1.73%. Both 123 snow histograms stayed identical. Voyager's RMS luma contrast rose from 7.31 and 7.54 to 12.86 and 12.91 levels. Median draw plus readback time there increased from 24.0 and 26.6 ms to 26.3 and 27.9 ms. Another Chrome check overlapped the last part of the candidate run.

In self-review the cliff layers stayed recognizable through the 192-frame Voyager and Survey-f82229cb90 flights, each with a worker swap and eleven intermediate weights. All nine close-range tracking checks still passed. In [24 fixed-pose swaps](../../tooling/ridge-swap-smoke.mjs), upper median full-frame luminance change went from 0.68 to 0.68 RMS on the 0–255 scale. Greater contrast made some mesh differences stronger. The worst pair on Night rose from 1.36 to 1.59 RMS, with 10,954 pixels changing by over ten levels compared to 8,420 before. These checks cover one grid period and specific views.

## Grassland floor

The [floor check](../../tooling/floor-smoke.mjs) now includes the Aster automatic landing and the Grassland destination at 2 m. On `bf3c849` the grass clumps sat on a nearly uniform surface. In both downward views without plants the fixed-eye rebuild failed to distinguish the original points from the best adjacent 2 px shift by the required factor of two. At the automatic landing the errors were 1.12 and 1.12 luma levels. At Grassland they were 0.54 and 0.80.

With grass patches, exposed earth and thatch, the same comparisons gave 2.58 versus 6.20 and 1.54 versus 4.97. All eight lateral steps per site passed as well. The horizontal RMS difference between adjacent pixels in the central 512 × 512 patches rose from 0.10 to 4.88 and from 0.57 to 3.56 RGB levels. All ten views restored the original patch exactly after a material toggle. The desert image stayed identical across builds and each of the five forest controls retained over 102 dB RGB PSNR.

In Chrome 159 on Apple M5, High 1920 × 1080 Clear, both 96-frame walks kept the eye within 1 cm of 2 m. In self-review the foreground shows varying green and straw patches among the clumps. The upright blades still look angular. Median draw and readback time for the two downward views went from 7.1 to 7.2 ms and 8.6 to 6.8 ms with concurrent tests. These timings do not establish a speedup.

## Understory

On `aster-3.4`, a second tree layer filled the gaps in the 2 m stand. The [placement tests](../../test/surface-props.test.js) found both young tree types in the temperate stand, broadleaf saplings in the tropical forest, flowers on alpine land, sparse tundra and desert cover, and no small plants at the ice site. All 2,602 sampled Reed stems were on the dry side of the waterline. Six Low staged comparisons still matched pixel for pixel. Worker placements matched fresh placement on Aster and Voyager.

In the fixed High 1080p stand, 5,845 submitted instances used 1,626,979 triangles in 349 prop draws. The median of eight render and readback calls was 10.05 ms, up from 7.65 ms on the previous tree layer. The Low stand took 5.80 ms. A 96-frame fixed-step lateral move travelled 3 m and back, keeping the eye within 1 cm of 2 m. The High image repeated exactly after visiting other sites and Low. The close grass still has angular blades. The short move stays inside a single terrain frame.

## Long forest approaches

The [four live flights](../../tooling/forest-flight.mjs) crossed Aster's temperate and tropical stands in both directions at 100 m and 1 km in Clear morning light, High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. Each leg covered 4.4 km using normal flight input. Across 20 swaps and 270 placement reads, all 638,952 in-range tree observations retained their species, size and variation. Horizontal drift stayed below 0.84 mm and transported heading error below 0.00000045 radians. Of 196,358 root projections inside the lens, 4,542 tree and route combinations passed through both the fade and the nearer range on both legs. These projections omit occlusion. In sampled frames I could follow open patches through both turns. The distant cover still looks mottled at 1 km.

On `bebd1c0` the ten timed 1 km swaps reused the canopy but synchronously rebuilt saplings, ground cover and rocks. The interval from terrain commit through placement upload was 182.9–215.5 ms. Clearing obsolete out-of-range buffers and deferring cold scans reduced it to 5.9–9.7 ms in the recorded rerun. A concurrent trial had a 43.3 ms swap when the canopy needed rebuilding too. At 100 m all bands still load immediately, with ten intervals of 15.6–33.5 ms. Both boosted descents from 1 km to 60 m started with three empty bands. All three returned before reaching draw range in each descent.

The four uncut recordings decoded to 5,544 frames with increasing timestamps and no flat frames. The largest timestamp gap at 1 km fell from 277 to 50 ms over the temperate stand and from 339 to 50 ms over the tropical stand. At 100 m the maxima changed from 57 to 52 ms and 100 to 60 ms respectively. The recorder samples at up to 30 Hz and the tree checks read GPU buffers. Display pacing needs a separate measurement.

## Forest edge replacement

On `5c29629`, individual trees kept their identities but could change height with the ground. At 100 m over temperate forest on Low, the 95th percentile of projected crown displacement reached 38.43 px at a single swap. Some points moved 54.66 px. The blend ended at 240 m and the trees extended to 1,430 m. Extending the blend alone left large shifts on the coarse Low mesh. A first refinement raised the size of one Low landing to 19.8 MB.

The revised [probe](../../tooling/forest-edge-smoke.mjs) used Chrome 159 on Apple M5, Aster, Clear, 1920 × 1080 and the same two stands approached from both sides. The 48 paired draws matched all 30,242 tested tree identities. Eye motion stayed below 1 µm. The table shows the largest p95 per group in pixels.

| Preset | 2 m before | 2 m after | 100 m before | 100 m after | 1 km before | 1 km after |
|---|---:|---:|---:|---:|---:|---:|
| Low | 2.54 | 1.05 | 38.43 | 1.09 | 26.52 | 0.23 |
| Medium | — | 0.84 | — | 0.56 | — | 0.28 |
| High | 0.63 | 0.52 | 6.03 | 0.41 | 4.69 | 0.21 |
| Ultra | — | 0.40 | — | 0.34 | — | 0.17 |

In the four Low views at 100 m the largest count of pixels changing by over 16 channel levels fell from 592,983 to 15,294. At 1 km the trigger moved from 7.6 to 1.2 km, so the two builds use different outgoing frames. These are projections of points on in-frame tree instances. Occlusion and the exact boundary of a moving crown are outside this metric. Individual shifts still reached 3.33 px on Medium.

Staging across all rings in these trials took 1.8–2.8 ms on Low and 4.3–8.3 ms on High, up from 0.4–1.2 and 1.6–5.9 ms respectively under shared load. Earlier requests mean more replacements during cruise below 2.5 km. The two ordinary Low worker fixtures used 2,008,352 and 2,071,904 terrain bytes. All seven worker fixtures matched synchronous generation. The 8, 12 and 22 m moving handoffs kept the eye within 1 cm, then landed within 1 mm of 2 m clearance.

## Broadleaf sprays

The [backlit view](../../tooling/contact-smoke.mjs) used Aster, High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. At frames 0, 12, 24 and 36 the large triangular patches on `e584b85` gave way to individual blades with a central vein. An early attempt left stems floating beside the twigs. A [mesh check](../../test/surface-props.test.js) now requires the base of every spray to coincide with a persistent crown vertex on mature and young trees.

In the 48 outbound frames the mean number of blue sky pixels rose from 203,502 to 283,481. Neighbour pairs crossing the silhouette rose from 29,369 to 53,803. This view looked better in self-review, though the sprays still repeat and can look flat edge-on. All 96 camera poses matched and each build reproduced all 48 return frames exactly. Both submitted 31,456 triangles over 26 visible instances in the initial view. The grass and rock shadow counts stayed unchanged. Fewer pixels around the roots darkened by four green levels, down from 244,496 to 220,711 with the cutouts.

The backlit median draw and readback was 5.6 ms on both builds in a matched run. Looking into the crown cost 15.6 ms, previously 13.5 ms, with other tests sharing the device. The separate forest replay still restored its High image after Low.

## Forest replay

The [forest probe](../../tooling/forest-smoke.mjs) captured nine Aster views at a fixed 1920 × 1080 in Chrome 159 on Apple M5, Clear, morning. Compared with `baa22ad`, separate boughs replace the repeated tiers. The 2 m view by the trunk resolves bark and root flares. The tropical foliage still shows angular leaf clusters. At the 2 m mixed stand, High submitted 566,786 prop triangles in 200 draws, compared with 613,098 in 163 draws before the change. Low submitted 279,836 triangles in 67 draws. Median render and one-pixel readback took 7.65 ms on High and 4.60 ms on Low across eight samples each. These short measurements cannot establish display FPS.

The first High replay after Low produced the same camera and prop counts but a different image. The gallery had used the preceding view to refine the terrain. The corrected probe projects the requested pose during preparation. The return and wind rewind now match the original image byte for byte. Six [staged placement comparisons](../../tooling/props-swap-pixels.mjs) had zero differing pixels. Worker placements matched the main thread on Aster and Voyager. The shadow test verified the caster cutoff at altitude and at night. The terrain heights and water levels are unchanged from `aster-3.2`.

## Dry sections

The [four dry profiles](../../test/dry-landforms.test.js) cross 8 km in 5 m steps. Both ends were at least 350 m higher than the floor and both walls reached a grade above 1. The steepest descent on the central kilometre exceeded the steepest climb by more than 40%. Aster, Voyager and Night classified every sample as desert. The 123 section also crosses other terrain.

The [Chrome comparison](../../tooling/dry-smoke.mjs) used Aster at 3.5° S, 104.5° E, Clear morning, 1920 × 1080 on the M5. High and Low matched poses at all eight stops. Against `e4eb875`, three High camera poses matched within 1 mm. The other five used constant ground clearance and moved by 253–290 m vertically. In the matched gorge view the open plain gave way to a terraced cliff and dune rows. The apron contained 108 stones within 80 m, with a largest scale of 5.20 m. Sand had two and a largest scale of 0.32 m. The two 96-frame sequences on each build changed during motion, maintained clearance and repeated the starting image on return. The distant faces still look smooth and the closer boulders are angular.

The High gorge rose from 41,932 to 222,126 terrain triangles. Median draw and synchronized readback rose from 11.1 to 20.0 ms over seven draws per view. The revised Low gorge used 23,269 triangles and 14.7 ms. The High regional view used 747,513 triangles after an earlier version reached 1,220,289. These measurements include readback. Display timing remains open.

## Landscape route coverage

All eight [continuous flights](../testing/landscape.md#landscape-routes) started with a 400 km selection, crossed 1 km, 100 m and 2 m, included a boosted walk, retraced the route to a second landing and climbed back to 50,000 km. Chrome 159 on the M5 rendered Clear at local noon in 1920 × 1080. The High and Low runs used `76c7500` with `aster-3.9`, except for Low on Voyager and Night which included the [bay fix](W1-terrain.md#tropical-bay) in `45373f8`. Steering followed the same waypoints with real-time feedback. Input timings differed.

| Route | Walk (m) | Mesh changes | Max eye correction (mm) | Landing on return (m from pick) | Objects within 60 m | Max object drift (mm) | Max water difference (mm) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Voyager · ice, lake, forest, confluence and coast | 1075 / 1080 | 25 / 47 | 0.011 / 0.007 | 2.83 / 0.40 | 1,034 | 0.525 | 4.92 |
| Night · cape, bay, beach and tropical grove | 1649 / 1649 | 20 / 38 | 40.96 / 32.98 | 1.27 / 1.35 | 1,060 | 0.281 | 1.13 |
| 123 · glacier, inlet, cove, open lake and spillway | 526 / 530 | 18 / 39 | 0.007 / 0.001 | 1.68 / 0.02 | 10 | 0.125 | 4.51 |
| Aster · plateau, gorge, rockfall and dunes | 329 / 329 | 7 / 12 | 13.65 / 2.72 | 0.26 / 2.75 | 285 | 0.031 | Dry |

Pairs list High then Low. The [comparison](../../tooling/compare-landscape.mjs) checked water height at the same wet coordinates on the outbound and return legs and across presets. At one fixed plot per route it matched every sampled object's identity, type, size and variation. The tropical plot included seven palms, broadleaf trees and saplings. No sampled replacement breached the eye or rotation limits. These checks cover selected locations. The regular exposed sand along cold shores and abrupt thinning at a distant tropical forest edge still stand out in the stills.

The eight VP8 recordings decoded with increasing timestamps. High / Low frame counts were 2,897 / 3,014 for Voyager, 3,255 / 3,057 for Night, 1,989 / 4,043 for 123 and 3,377 / 3,102 for Aster. Concurrent recording left gaps of up to 918 ms. These clips document the routes but cannot establish uninterrupted presentation or exclude brief visual defects. Independent playback review remains open.

The `aster-3` screen used a 500 m grid in each basin frame, x from −30 to +30 km and y from −20 to +40 km. It checked land above the water surface for `temperature − 0.25 × ridgeMoisture < 0.20`. Only Reed on `123` qualified then. On `aster-3.6`, [Voyager Reed](#cold-headwaters) also qualifies. This identifies a candidate for inspection. It cannot establish a visible snowline or a complete cold route.

For P1 the [M5 trials](P1-performance.md#forest-and-surf) now cover motion in dense forest and breaking surf on Low. Distinct displayed FPS remains **Unverified**.
