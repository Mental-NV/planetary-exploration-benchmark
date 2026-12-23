# V1 · The first frame, sky and light

[Scorecard](../acceptance.md) · [Requirement](../benchmark.md#v1--the-first-frame-sky-and-light) · [Method](../testing/lighting.md) · [Architecture](../architecture/atmosphere.md)

## Findings and next checks

HDR and shadows run in Chrome. [Landscape lighting](../acceptance.md#landscape-checks) needs review in shade and backlight.

## V1a · Sky and exposure

[Startup framing](#startup-framing), HDR composition, fallback, [exposure in flight](#exposure-in-flight), [twilight](#twilight) and glow run in Chrome. [Local light tests](../../test/target-controller.test.js) and Chrome checks cover polar day, polar night and short days. Two [night flights](#night-flights) covered automatic exposure in Clear and Storm. The [terminator crossing](C1-control.md#terminator-crossing) measured both sunrise and sunset in flight.

## V1b · Landscape lighting

[Contact shadows](#contact-shadows) include roots, grass and moving foliage. [Ridge shadows](#ridge-shadows) reach objects under low sun. [Forest haze](#night-forest) follows the sun. [Moving sunlight](#moving-sunlight) has 90× and 900× checks. [Bank walks](#canopy-shade) compare gravel reflections in sun and canopy shade. [Ridge views](V2-water-clouds.md#mountain-edges) cover Clear and Overcast at fixed exposure.

## Night forest

The [night comparison](../../tooling/night-smoke.mjs) used High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. At Aster's temperate forest edge, 17,943 distant tree pixels had the same mean blue haze reading of 95.77 at noon and at night on `34bc614`. With shared scattering the diagnostic mean was 107.31 at noon and zero at night in Clear and Overcast. At dusk 14,493 samples averaged 17.91, down from 91.23. In self-review the blue row of distant crowns disappeared at night. Nearby trunks, grass and fallen wood remained visible at 2 m. All 48 return frames exactly matched the outbound walk.

Computing the haze per pixel raised tropical forest draw plus readback time from 27.6 to 32.0 ms. Vertex sampling differed from that version by at most one RGB level across nine views. In six alternating rounds per build with two warm draws then nine timed draws per round, the vertex version measured 28.0 ms against 28.1 ms for the original tropical forest. The Clear night edge regressed from 25.2 to 27.8 ms and Storm tropical forest from 35.7 to 36.9 ms. These medians include synchronized readback under concurrent browser load. Display cadence remains unmeasured here.

## Startup framing

The [orbital comparison](../../tooling/orbit-light-smoke.mjs) used Aster, High 1920 × 1080 at DPR 1 in Chrome 159 on Apple M5. At startup the globe had a radius of 276 px. The right edge of the title and controls stayed at least 231 px left of the globe. In self-review the default view showed a clearer southeast continent, polar ice, the day/night boundary, clouds and ocean reflection. The Moon remains small at this scale. The revised stars have round profiles and a faint band crosses the sky.

At 35 s the distance between median RGB values for 1,842 land and 4,096 deep ocean samples increased from 23.5 on `aff23a5` to 41.1 in Partly cloudy, and from 22.0 to 35.0 in Clear. Overcast and Storm still obscured much of the land. The Partly cloudy median draw plus synchronized readback took 3.6 and 3.5 ms respectively across seven warm draws. This sample excludes startup latency and display pacing.

The first adjustment faded with camera altitude. It introduced a 37-level blue shift over the same Clear ocean patch from 140 to 18 km, up from four levels. Weighting by angle instead reduced the range to one level in each channel over 62 poses. In a separate Partly cloudy descent from 50,000 to 19 km the 48 return frames exactly repeated the descent. These fixed-time views do not measure changing weather.

## Ridge shadows

With `aster-3.13`, the original Aster edge check at 13.10 solar hours failed on both the pinned `08da061` and the moving sunlight build. Both measured mean shadow attenuation of 240.68 on objects and 224.32 on terrain. The comparison retains that darker view and adds the edge three solar minutes later, at 187.05 and 206.30 respectively. Both builds passed the five-view check. The new full-color traversal returned through 48 identical pairs.

The [light comparison](../../tooling/ridge-light-smoke.mjs) used High 1920 × 1080 in Chrome 159 on Apple M5. Previously only the terrain pass read the ridge map. In deep shade all 32,828 Voyager and 75,140 Night object pixels in the central crop received full ridge attenuation, matching the ground. Under direct sun the same Night objects averaged 0.043 levels out of 255 and none exceeded half attenuation. At the Aster shadow edge the mean was 179 on objects and 151 on ground. The two sets cover different areas and heights. Turning shadows off yielded zero throughout. Moving the map away and back reproduced every crop.

In the full-color views the mean green level in the shaded Night crop fell from 37.34 on `1f99886` to 36.26. The direct sun control remained 58.51. The 96-frame Aster traversal returned through 48 identical frame pairs on each build. With other tests running, the median of twelve draws with one-pixel readback rose from 8.50 to 8.80 ms at the edge and from 9.60 to 12.60 ms in the shaded Night view. These are diagnostic timings.

## Canopy shade

On `e379be2`, trees cast a diffuse shadow on the gravel but left direct solar reflections at full strength. In the [canopy check](../../tooling/canopy-walk-smoke.mjs), 2,610,529 fully shaded ground samples had measurable direct highlights with shadows disabled. Enabling shadows previously left the same highlights. With the new shading, the isolated direct contribution rounded to zero at all those samples. The shader preserves sky reflections and ambient light.

At 676,672 partially covered samples with measurable, unsaturated highlights, mean absolute error against the unobstructed reflection multiplied by the visible fraction of the sun fell from 9.48 to 0.27 diagnostic levels on Aster and 4.65 to 0.28 on Voyager. Among 4,458,517 samples classified as open, the largest difference from disabling shadows was one level. The diagnostic amplifies direct highlights by 16 before quantization to eight bits. It measures the response to shadow coverage, not the physical accuracy of that coverage.

Chrome 159 on Apple M5 ran High at 1920 × 1080 in Clear. Both builds repeated each of the 22 fixed views exactly after cycling shadows. In two 144-frame walks, exposure stayed at 1, all paired camera and environment samples matched and the eye stayed 2 m above the mesh over 27.81 m of travel. In self-review the change was subtle at normal exposure. Individual pebbles remained visible under trees. The young firs and reed heads still had angular outlines. These six-second sequences use a stepped clock.

## Moving sunlight

The [solar sweep](../../tooling/shadow-time-smoke.mjs) tested Aster at High 1920 × 1080 in Chrome 159 on Apple M5. At 90× the previous temperate forest refreshed its light maps on only three of 144 ticks. The close tile now follows each light change, with filtered depth comparisons for thin blades. The table counts the largest number of pixels with an eight-level change in the shadow contribution between adjacent ticks. Each crop has 518,400 pixels.

| Morning scene | 90× on `3e586c3` | 90× revised | 900× on `3e586c3` | 900× revised |
|---|---:|---:|---:|---:|
| Temperate roots | 11,787 | 2,790 | 17,585 | 4,976 |
| Grassland | 4,150 | 39 | 4,521 | 40 |
| Tropical roots | 0 | 0 | 3,046 | 2,824 |

All 576 changed poses drew shadow casters. All six static repeats reused the maps, and the 48 full-color return frames matched exactly. The 900× temperate clip showed a steadier progression across the ground, though thin shadows still changed abruptly in places. In tropical shade at 900× peak RMS **increased** from 1.105 to 1.150 levels. Updating both tiles continuously cost 9.4 ms median in the 90× tropical view. With the wide tile cached, medians across the six views were 7.7–8.7 ms compared with 7.4–8.0 ms before, including readback. A repeat with clip capture and other checks running ranged from 8.2 to 9.3 ms. Early shader warmup produced GL error 1282 until the shadow sampler was assigned its own texture unit for the startup draws.

## Contact shadows

The [contact probe](../../tooling/contact-smoke.mjs) compared five matched Aster views against `00a6cc9` on Chrome 159, Apple M5, High 1920 × 1080. With wind off, enabling shadows darkened **105,222** pixels by four or more green levels in the 960 × 960 grass crop, up from zero. The rock shadow changed from a broad blur to a tighter patch extending away from the sun. The average green change rose from 2.57 to 4.33 levels around the roots and from 0.38 to 6.22 in the crown. The backlit tree now shows shaded forks and brighter exposed leaves. Thin blade tips can still cast broken shadows.

At wind 3, 12,486 grass pixels changed by at least four levels across 0.5 s while the corresponding unshadowed values stayed constant. The 96-frame sequence rewound exactly. All five views repeated the green channel after a 5 m east and 4 m north detour. The wind pass used 4–8 draws and 4,029–37,799 triangles. With still air and a fixed pose, the second frame reused both depth tiles. Per-view upper medians of eight 960 × 960 readbacks including rendering ranged from 8.2 to 16.2 ms, previously 7.1 to 16.2 ms.

All twelve staged versus fresh placement checks matched pixel for pixel. The forest replay returned to the original High view after quality changes. One stability cycle restored the initial tracked allocation counts including the extra buffer. A longer run on this resource layout remains open.

## Twilight

The [daylight probe](../../tooling/daylight-views.mjs) matched 13 views and 97 sunset samples including the repeated endpoint against `abd5a6f` in Chrome on the M5 at High 1920 × 1080. The 96-frame sequence returned to the starting image exactly. On self-review, the green cast receded from the sea horizon and the sky above the ridge. At +1.5° the lower sky patch averaged 178/134/97 RGB. At −5.1° it averaged 56/58/80, previously 70/63/36. The largest per-channel step there increased from 10.85 to 13.92 bytes per 3 solar minutes. A glint still showed below the horizon on water. The 2 m dusk draw with one-pixel readback increased from 5.4 to 7.3 ms and the 12 km dusk view from 7.4 to 8.6 ms, medians of seven draws each. The two shells approximate absorption with tuned RGB coefficients.

## Exposure in flight

The [exposure probe](../../tooling/exposure-smoke.mjs) used High 1920 × 1080 in Chrome. From the equator at local dawn, it flew south at 50 km with Shift and speed scale 6, Clear and a fixed sun. All 500 camera poses matched `abd5a6f`. At the last pose the sun was 28° below the local horizon. Automatic exposure reached 1.741, up from 1.478 when the controller used the departure coordinates. The largest change per virtual 50 ms tick was 0.0192. Pause held exposure fixed and manual lock returned exactly 1.25.

## Night flights

During a midnight flight over Aster on `bf3c849`, Storm left the entire cloud deck bright blue. With the new grassland on `dcbfcc6` the [cloud probe](../../tooling/night-cloud-smoke.mjs) reproduced a mean of 43/55/72 RGB in the central 128 × 128 pixels under, inside and above the deck. The 2 m view had about half the green brightness of noon at the same manual exposure.

With diffuse illumination for clouds in planetary shadow, the means rounded to 16/19/24 at 2 m, 15/19/24 at 3.2 km, 18/22/28 at 12 km and 16/20/26 at 400 km. All four HDR noon images stayed byte-identical across builds. The largest difference between the nighttime HDR and 8-bit channel means was 1.0 level. Centre opacity stayed the same between noon and midnight in both paths. These are regression checks on a dense storm, not a calibration of night luminance.

Two [automatic flights](../../tooling/continuous-flight.mjs) with the revised lighting ran for 81.6 s each in Chrome 159 on Apple M5, High 1920 × 1080. The sun stayed more than 10° below the horizon at the eye. Clear and Storm reached 2.10 and 2.32 exposure on the ground, then returned to within 0.001 of unity at orbit. The largest changes between samples were 0.0113 and 0.0131 or less. Both runs covered all eight height bands each way, walked over 120 m through three swaps, lifted to 15 m and landed again. In self-review the foreground grass and soil remained visible against a much darker sky. The recordings contained 2,425 and 2,448 decoded frames. Maximum timestamp gaps were 233 and 142 ms during concurrent testing.
