# V2 · Clouds and water

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#v2--clouds-and-water) · [Method](../testing/water.md) · [Architecture](../architecture/water.md)

## Findings and next checks

[Channel motion](#channel-motion), [ocean crests](#ocean-crests) and [cloud motion](#cloud-motion) have fixed-step checks. Blind comparisons remain open.

## V2a · Clouds and shadows

[Cloud motion](#cloud-motion) passed frozen, moving and rewind controls. [Reflections](#sky-reflections) follow the clouds. [Cloud shadows](#cloud-shadows) reach the canopy and ground. [Foreground clipping](#foreground-clipping) passed across four presets. [Horizon sampling](#horizon-sampling) improved at grazing angles. [Peak edges](#mountain-edges) have paired opacity and rotation checks.

## V2b · Water appearance

[Reed bank checks](#reed-bank-checks) show a shallow bed and an edge that follows the pixel footprint. [Sky reflections](#sky-reflections), [distant glint](#distant-glint), [bend deposits](#bend-deposits) and the sediment plume have measured controls. The [lake margin](#lake-margin) now keeps a narrow reflection under grazing light. Nine [depth sections](#depth-sections) compare overhead and grazing views of the same margin.

## V2c · Water motion

[Channel motion](#channel-motion), [river rocks](#river-rocks), lake shelter, [ocean crests](#ocean-crests) and [shoal foam](#shoal-foam) have fixed-step checks. Independent identification of the three [unlabeled clips](V3-landscape.md#blind-review) remains open.

## Depth sections

The [water sections](../../tooling/water-section-smoke.mjs) cover a coastal shoal, Reed riverbed and Vale lake shore on Aster, Voyager and Night. Each of the 18 views projects 145 stations at 25 cm intervals. High 1920 × 1080 on Apple M5, Chrome 159, matched the 2,480 model wet and dry classifications more than 1 cm vertically from the shoreline. Each view crossed the boundary once, within one station of the model. Maximum mesh waterline error was 2.06 cm. The pixel readout differed from the interpolated mesh by at most 1.76 cm, including pixel location and quantization.

With waves disabled, mean Fresnel weight on wet stations rose from 6/255 overhead to 151–167/255 at grazing incidence. Green transmission to the bed fell in all nine pairs. The channel mask distinguished the three rivers. The narrow solar disc intersected each sea and lake section but missed the sloping river sections. The section measurements of depth, reflection, sediment, glint and optical transmission matched `372cb36`.

The wet bank previously reflected a constant blue tint beside warm low sunlight. Excluding the central glint, mean red minus blue on the wet bank was −19.6 to −3.0 display levels. Sampling the same sky as the water brought it to +22.8 to +50.7, closer to the adjacent water in all nine cases. The first version made gravel almost as bright as calm lake water. Lowering its reflected intensity with roughness preserved a visible margin in self-review. On Night's coast the wet gravel still averaged 21.5 green levels brighter than the adjacent water. With wind, waves and Partly cloudy on Aster, each of the three 96-frame lateral moves reproduced all 48 return frames exactly.

## Lake margin

At sunset on `8a4a641` an orange streak crossed almost still water right up to shore. The [lake check](../../tooling/lake-light-smoke.mjs) found 48,483 and 46,312 bright warm pixels in the two shallow foreground patches with no wind. The waves responded to shelter but their reflected highlight kept the open-water width.

Matching highlight spread to the same shelter estimate kept the reflected disc by the horizon. No foreground pixels met the warm threshold in the calm and shallow controls. With wind at 2×, open water retained 35,504 bright warm pixels on Aster Vale and 31,075 on Night Vale. In 0.6 seconds the RGB change at the shallow sites was 1.62 and 1.23 levels RMS against 31.11 and 25.14 on open water. Resetting the wind and clock restored all six patches exactly.

The 2 m views used Chrome 159 on Apple M5, High 1920 × 1080, Clear and a sun elevation of 2.58°. Three 96-frame Aster clips cover the bank, shallow margin and lake centre. In self-review the sheltered reflection now breaks into small moving highlights. Wind shelter still uses water depth as a proxy for fetch. Distant sea glint, reflections, channel flow, shoal foam, Reed banks, eight rim hovers and the grazing fork checks passed again.

## Distant glint

On `61c2998`, the [sunrise check](../../tooling/glint-smoke.mjs) showed a 22–29 px separation between the two highlights at 4.2–10 km. Only the orbital reflection survived at 12,999, 13,000 and 15,500 m. With the shared solar term, all 5,468,115 sampled pixels agreed across seven altitudes and three wave settings in Clear at High 1920 × 1080 on Chrome 159 and Apple M5. This isolates reflected sunlight before scattering and exposure.

In the full-color descent the reflection now extends from the horizon toward the viewer. At normal waves its vertical spread was 1.16–1.49 times the horizontal spread in the measured window, up from 0.48–0.57. All 48 frames repeated exactly on the return at fixed time. The separate 2 m sunset check retained 33 red levels of local contrast at +2.6° and at most two at −2.1° and −5.1°. Both checks cover open sea.

## Sky reflections

The [calm sea check](../../tooling/reflection-smoke.mjs) matched eight High 1920 × 1080 poses against `aa2977d` on the M5 in Chrome. The correlation of reflected motion with the sky at grazing angles changed from −0.181, 0.058 and −0.234 to 0.974, 0.907 and 0.937 facing south, east and west. The fitted gain ranged from 0.758 to 0.835 at grazing angles and 0.495 to 0.576 in the steeper band. Clear stayed unchanged and every image repeated on rewind.

At −2.1° the narrow glint in the [twilight check](V1-lighting.md#twilight) fell from 73 to 2 red bytes of local contrast. At +2.6° it remained visible at 33. The 96-frame sunset with waves also returned to the starting image. Some softness remains in the reflected clouds. Each view added one triangle in one draw and the renderer retains a 409,600-byte texture. Median draw and readback time for the Clear morning rose from 6.8 to 7.0 ms. The south-facing Partly cloudy view measured 15.4 and 14.8 ms respectively over seven draws per build. The frozen Low reframe difference stayed below 1.6% of the wave signal and the dry control stayed zero.

One [stability cycle](../../tooling/stability-soak.mjs) with the new texture returned to the original live GL counts and byte totals after landing, walking, weather and quality changes, ascent and reseeding. The peak tracked texture allocation was 9,034,360 bytes. All 11 framebuffer checks passed.

## Fading weather

The [cloud fade check](../../tooling/cloud-fade-smoke.mjs) found visible jumps in two Aster tour shots when cloud amount crossed 0.015. At 26.963 s the largest RGB change across the threshold on `1ad5ee5` was 55 levels, with 784,004 pixels changing by at least four levels in a channel. At 50.922 s the maximum was 40 across 1,076,693 affected pixels. Rendering clouds down to zero density and scaling the sample cutoff with weather reduced those maxima to one and zero. Five fixed views also stayed within one level at the old threshold and at zero. Clear and Partly cloudy controls matched the earlier images byte for byte.

The High 1920 × 1080 run in Chrome 159 on Apple M5 completed all twelve shots in 116.04 s with all three sites ready and no safety holds. The longest callback interval was 159.6 ms during cloud passage at 46.46 s. The extra cloud work below 0.015 can affect timing. This recording ran with concurrent browser tests. In the coastal approach the camera still crossed several strips of land at high speed.

## Foreground clipping

The [weather comparison](../../tooling/weather-smoke.mjs) found cloud opacity in front of 314 tree pixels across three High Storm views on `338cd3a`. Some reached 255/255. The full-resolution depth check reduced the count to zero. All nine Clear frames and the six other Storm frames, including a ridge and a peak inside the layer, stayed byte-identical. At 3,450 m above the sea the dense core still covered all 2,073,600 pixels. Cloud shadows and reflections continue to change surface color below the clouds.

On a moving Aster forest edge, 24 Storm poses per preset gave 1,797 affected samples on Low, 1,981 on Medium, 1,748 on High and 1,185 on Ultra. The revised path gave zero across 125,549,633 tested foreground samples. All 48 High return frames reproduced their outbound counterparts. The check applies to rays entirely below the layer. It cannot rule out halos where the camera or the surface enters a cloud.

Chrome 159 on Apple M5, 1920 × 1080 at DPR 1, also ran six alternating rounds of nine High Storm draws per build after two warm draws per round. Median draw plus readback changed from 46.3 to 45.5 ms at the forest edge, 53.5 to 54.1 ms in the mixed stand and 59.7 to 58.4 ms at the peak. Concurrent browser flights make these small differences inconclusive.

## Cloud shadows

The direct sun on vegetation and stones previously ignored cloud cover. The [receiver comparison](../../tooling/cloud-shadow-smoke.mjs) used High 1920 × 1080 in Chrome 159 on Apple M5. At the mountain, the first lookup could differ from direct sampling by 25 levels out of 255 at the lower cloud boundary. Tapering each layer near the receiver reduced that maximum to one. Across eight views and 4,147,200 terrain pixels the largest error was three levels and the highest per-view RMS was 0.58. Rotation by 90 degrees preserved the shadow pattern. Rewinding reproduced the initial samples exactly.

The 198,183 tropical prop pixels in Storm averaged 254 out of 255 cloud attenuation before applying the 53% limit on direct light. Clear and night controls stayed at zero. In overcast temperate forest the mean absolute difference between objects and the ground beneath them was 0.27 levels. In the full-color High tropical Storm view, 753,040 pixels darkened by more than two green levels relative to `f4896bf`. The [depth views](../../tooling/prop-batch-views.mjs) retained the same Clear surf and night buffers.

The maps share the existing reflection draw and texture. Median draw plus readback changed from 30.80 to 26.80 ms on the High Storm coast and 17.95 to 16.95 ms in tropical Storm. At 4,200 m over the mountain the median rose from 25.15 to 28.30 ms. The device was shared. These twelve-draw measurements do not establish presentation rate.

## Mountain edges

The [peak comparison](../../tooling/peak-smoke.mjs) used six seeds in Clear, Partly cloudy, Overcast and Storm in Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. Clear had zero cloud opacity throughout the sampled area. Rotating the camera 180° reverses the sampling pattern over the same terrain. This reveals where the reconstructed opacity depends on a single ray. In the 18 cloudy views, the following results compare matching depth samples on opposite sides of a range discontinuity. A large change is at least eight levels out of 255.

| Position | Paired rays | RMS on `00854ab` | RMS with wider support | Large changes before → after | Largest before → after |
|---|---:|---:|---:|---:|---:|
| Near side | 41,394 | 1.354 | 1.043 | 306 → 152 | 62 → 59 |
| Far side | 41,409 | 3.550 | 2.384 | 1,454 → 792 | 85 → 58 |

A stricter depth cutoff alone barely helped. Eight additional equally weighted offsets increased large changes on the far side to 1,544. Completing the wider filter with weights that fade towards its boundary reduced variation in all three cloudy regimes. In the separate comparison with nearby points on each face, 29,740 pairs met the stability conditions per build. The near-side RMS difference fell from 1.256 to 1.116 and far-side from 2.798 to 2.296. Local cloud structure can also contribute to those differences. Residuals remain at steep edges.

Both normal 96-frame moves over seed 123 in Partly cloudy returned through 48 identical pairs. The upper median time for the last redraw and synchronized readback, including pending work from two previous draws, increased from 80.3 to 81.2 ms. In a separate [14-view comparison](../../tooling/prop-batch-views.mjs) with `PLANET_DEPTH=1`, changes in per-view upper medians of 12 warmed draws with readback ranged from −0.8 to +0.8 ms. The largest full-frame RMS color difference was 0.72 RGB levels in the Low tropical forest. Individual channels changed by up to 90 levels in small gaps at the stormy coast. Repeating the moving forest check found zero cloud leaks in 125,576,902 foreground samples over all four presets.

Four further views compared the same ridges in Clear and Overcast on Aster, Night and both survey seeds. At exposure 1 the mean luma difference between distant and nearby terrain ranged from 12.83 to 36.78 in Clear. The sampled surfaces also differ in slope and material. In self-review the distant Aster ridge was distinct in Clear and disappeared into Overcast, while the near slope stayed visible. The two survey views showed separate layers of rock and haze.

## Horizon sampling

The [horizon comparison](../../tooling/cloud-horizon-smoke.mjs) used Chrome 159 on Apple M5, High 1920 × 1080 at DPR 1. In 18 cloudy views of Aster over the sea and mountains, the mean RMS difference after a quarter turn fell from 0.819 on `08da061` to 0.638 RGB levels. The worst RMS fell from 1.777 to 1.388 inside Overcast. The largest single-channel difference fell from 23 to 15. All six Clear controls stayed below 0.02 RMS. The average horizontal difference at 16 pixels fell from 1.176 to 1.056 RMS, including the reduction in grain. Green range lost at most four levels in any patch.

A uniform interleaved pattern left diagonal stripes above the storm. Varying the phase gradually and capping the centre weight reduced them. In frames 0–47 of the turn from 8.6 km to 7.2 km, some grain remained near the left horizon. All 48 return PNGs matched exactly. The thickest clouds obscured the mountain outline, limiting the peak comparison. Separate wind, clipping, reflection, shadow and twilight checks still passed.

## Cloud motion

The [motion probe](../../tooling/cloud-motion-smoke.mjs) used Chrome on the M5, High 1920 × 1080. All 12 land, water and sky cases reproduced the original patch exactly on rewind. Advancing 60 s with no wind or doubling speed and halving elapsed time also matched exactly. With wind, Clear stayed unchanged. Across the three cloudy presets, the 60 s change exceeded the frozen roll residual in every case. The water measurement includes both shadows and reflections.

| Receiver | Maximum roll RMS | Partly cloudy | Overcast | Storm |
|---|---:|---:|---:|---:|
| Land | 0.033 | 2.384 | 0.454 | 0.332 |
| Water | 0.017 | 1.360 | 0.496 | 0.191 |
| Sky | 0.352 | 3.416 | 1.502 | 0.482 |

Values are RGB byte RMS differences. Compared with `c3f742a`, all 384 camera samples matched on the four 8,200–702 m return passages. Every Clear frame matched byte for byte. All four passages returned to their starting pixels. Self-review of sampled frames found more distinct cloud tops and shaded gaps above Storm. Some grazing views still show grain and the dense interior can be featureless.

All 15 [structure views](../../tooling/cloud-structure.mjs) matched poses. In the 10 km Storm view the horizontal and vertical luma differences at 16 px separation rose from 0.72 and 2.27 to 4.40 and 5.50 RMS in the central 720 × 360 patch. Noise also contributes. The median of seven draws with one-pixel readback increased from 16.6 to 18.6 ms there and from 19.7 to 23.2 ms in the 9.5 km Overcast view. Display pacing remains unmeasured.

## River rocks

On Aster Reed the [wake probe](../../tooling/wake-smoke.mjs) found two emergent boulders within 15 m. On High 1920 × 1080 in Chrome 159 on Apple M5, the downstream strips gained 7.20 and 10.63 red levels on average, with zero gain upstream. Both patterns moved **14 px downstream in 0.25 s**, about 1.14 m/s, with normalized dot products of 0.985 and 0.984. The signal vanished at zero density. The crops and the 96-frame joint view returned exactly after rewind. Twelve draws per setting including a 640 × 1080 readback took 16.3 ms at the upper median with objects off and 16.7–17.0 ms with objects on. These timings include all nearby objects.

The [worker check](../../tooling/ground-worker-smoke.mjs) matched Low mesh and instance data at all six sites, including this reach. The [placement tests](../../test/surface-props.test.js) check identity, bed depth and positions through an origin change. All eight lake rim hovers still held 2 m clearance. The wakes approximate local foam transport. Rocks have no separate collision surface.

## Shoal foam

The [Voyager Reed comparison](../../tooling/shoal-smoke.mjs) used High 1920 × 1080 in Chrome on the M5, Clear, with matching views and settings on `abf0d37` and the revised shader. The grid of repeated bright patches seen from 1 km broke up. Across ten nadir samples, peak correlation at offsets of 26–130 m fell from 0.755–0.778 to 0.175–0.282. Mean positive red difference from still water went from 39.3–40.5 to 40.2–42.6 bytes. The half-second motion difference was 26.21 and 26.28 bytes RMS. All four poses and both 96-frame sequences repeated on rewind.

Median draw and readback time over seven draws per view rose from 12.1–13.0 to 12.7–13.6 ms. The swell, channel motion and origin change checks still passed. This check covers one shoal and measures repetition, leaving wave realism for the unlabeled review.

## Ocean crests

The [swell probe](../../tooling/swell-smoke.mjs) used Chrome 159 on Apple M5, Aster, High 1920 × 1080, Clear, with vegetation disabled. At 2 m over deep ocean the largest crest rose 96 px above the still skyline at 42 s with waves set to 3. The 12 moving samples had no sky gaps below the water silhouette. At a 15 m view over the Reed shoal, all 1,036,855 wet pixels and the dry pixels kept their classifications. The camera and clearance stayed fixed. Two 60-frame local sequences show the passing crest and changing white water along the shoal.

Deep sea added one draw and 41,472 triangles. The shoal added none. Rendering and reading the complete buffer took 8.3–10.3 ms over the ocean and 14.4–15.7 ms at the shoal for those moving samples under shared load. This includes synchronization and readback. The Low [reframe check](../../tooling/water-rebase.mjs) measured at most 1.53% of the wave signal and zero dry signal. The [tour sea pass](../../tooling/tour-water-smoke.mjs) covered all 25 samples. [Sun restoration](../../tooling/water-smoke.mjs) reproduced the HUD-hidden ocean image byte for byte. The full-HUD comparison stalled while formatting an image difference and was stopped. The new comparison isolates the scene.

## Wave continuity across origin changes

On `0d393d6`, the [frozen ripple check](../testing/water.md) moved the terrain origin by (120, 180) m and (3,100, −900) m with the eye 7 m above the surface. The ocean runs compared waves at 3 against waves off in Clear morning and noon light. The dry control used noon. On Apple M5, headless Chrome 159, both changes preserved lighting, time and exposure. Maximum eye drift was below 0.001 mm.

At fixed 1920 × 1080 the largest change in the wave-only signal, relative to its RMS amplitude, was 2.45% on Low and 2.27% on each other preset, rounded up. All 16 ocean comparisons passed the 35% limit. All eight dry controls had zero wave signal. The separate default Low run at 307 × 192 stayed below 1.58%. These measurements isolate the origin change at a fixed instant. They do not establish continuous foam motion or independent recognition of water types.

## Bend deposits

The [matched test](../../tooling/deposition-smoke.mjs) used Voyager Reed, Chrome 159 on Apple M5, High 1920 × 1080, Clear, 3.5 local solar hours after noon with vegetation disabled. The inner bank was west at −23 km and east at −43 km in basin coordinates. In the first revision the dry west contrast was only 6.69 bytes. A warmer sand fraction on inside bends brought it to 16.23. The table gives mean red minus blue on the inner side less the same measure on the outer side. Each strip used 61 samples. The mouth rows give red minus blue directly over 51 samples centred on the channel. The metric checks the location of the tint.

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

## River foam repetition

On `582fed2`, two overlapping flow patterns exchanged places every four seconds. The [foam diagnostic](../testing/water.md) found an exact eight-second repeat at the Aster Reed bend, fork, pool, lake outlet and mouth. The four-second differences were below 0.004 byte levels RMS. A short downstream motion test alone could not detect this loop.

Each track now uses a fresh deterministic noise field when its blend weight reaches zero. On Apple M5, headless Chrome 159, High, Clear, 800 × 450, the same five foam patches changed by 21.3–45.1 levels RMS across the four- and eight-second intervals. Neither sampled reset showed a spike above the diagnostic threshold. Rewinding restored each patch exactly. The normal-color checks still showed downstream motion in all five reaches, with a faster bend than pool, and the exposed lake moved more than sheltered or calm water.

At 1920 × 1080 both boulder wakes moved 14 px downstream in 0.25 s. Their downstream strips changed by 10.46–12.88 levels RMS after four and eight seconds. Disabling object density removed the signal. These checks cover sampled times and two obstacles, not independent recognition of water types or continuous tracking of a single bubble.

## Channel motion

The [motion probe](../../tooling/flow-smoke.mjs) used High 800 × 450 Clear in Chrome 159 on Apple M5, looking down from 12 m. On the `c09bc33` shaders, the best image shifts over 0.25 s at the bend, fork and lake outlet were −3, −4 and 0 px along the downstream axis. With advection enabled the shifts were +28 px at the bend and fork, +8 px in the pool and outlet and +25 px at the mouth. These correspond to about 2.35, 0.67 and 2.10 m/s respectively. The measurement follows rendered detail and includes reflection changes.

The exposed lake patch changed by 10.01 RGB levels RMS against 1.30 at the sheltered margin and 1.09 in calm conditions. Restoring the clock reproduced all eight patches byte for byte. Two render-and-read calls per pose averaged 2.5–3.3 ms per call across poses under shared load. This includes synchronization and cannot measure display FPS. The Low ripple check stayed below 3.6% relative RMS through both origin changes. The bend, mouth, exposed lake and sheltered lake each have 60 fixed-step frames at 24 Hz locally. See the later river rock and foam checks above. Long journeys and blind identification remain open.

## Reed bank checks

The [bank probe](../../tooling/bank-smoke.mjs) captured six High 1920 × 1080 views on Aster, 6.5 km upstream of the Reed mouth. Self-review against `025cae2` found a clearer sand and pebble boundary in Clear. The old 3 m vertical blend tinted a broad strip of gently sloping dry ground. The new edge follows the pixel footprint. The submerged view resolves stones through shallow water. Pebbles affect shading only, so they have no silhouette or parallax.

Switching terrain detail from zero to one preserved the eye and basis exactly in each pair and kept clearance within 1 cm of 2 m. RGB RMS changes in the foreground were 25.0 on gravel, 14.5 on damp ground, 13.4 by the edge, 10.4 there in Overcast, 11.9 at grazing incidence and 31.2 over the bed on a 0–255 scale. This measures how much the pixels changed. The nine shoreline comparisons still measured at most 2 px. The terrain detail, prop shadow and ripple checks also passed. Motion and independent review remain open.

### River and marine foam at the Reed mouth

On `087786b` (Apple M5, headless Chrome via Metal, High 1920 × 1080, Clear), the [waterline test](../testing/water.md#river-mouth-at-the-waterline) sampled 25 views per seed. Seven Aster and 20 Voyager crops contained both land and water above the coverage threshold. Removing river foam changed wet RGB by a minimum of 1.589 levels RMS across those 27 views; removing marine foam changed it by a minimum of 4.256. Neither changed classified dry pixels in any of the 50 views. All 192 reverse comparisons matched exactly across the four passes. This checks that each source affects the final image somewhere in the same crop, not necessarily at the same pixel. It does not establish believable motion or displayed frame rate.
