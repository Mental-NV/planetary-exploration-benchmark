# V1–V3 · Independent review

[Test method](index.md) · [Scorecard](../acceptance.md)

## Visual comparison

Repeat the [14 named views](../../tooling/scenic-gallery.mjs) with the HUD hidden. Capture the actual startup view separately with the HUD on. Include motion through a ridge, a forest edge, a shoreline and a cloud bank. For each pair, hide the build labels, randomize left/right placement and keep framing and exposure settings identical. Review at playback speed first, then inspect individual frames. Record the reviewer and distinguish self-review from independent review.

To prepare a blind review, serve the control and candidate on separate ports, set `PLANET_CHROMIUM` to an installed Chrome executable and put FFmpeg on the path. Set `CONTROL` and `CANDIDATE` to the two revisions. Use a fresh directory for each capture and kit.

```sh
export PLANET_IDENTIFY=1
PLANET_REVISION=$CONTROL PLANET_PORT=4174 PLANET_EVIDENCE=evidence/control node tooling/scenic-gallery.mjs
PLANET_REVISION=$CANDIDATE PLANET_PORT=4173 PLANET_EVIDENCE=evidence/candidate node tooling/scenic-gallery.mjs
PLANET_REVISION=$CONTROL PLANET_PORT=4174 PLANET_EVIDENCE=evidence/control node tooling/motion-review.mjs
PLANET_REVISION=$CANDIDATE PLANET_PORT=4173 PLANET_EVIDENCE=evidence/candidate node tooling/motion-review.mjs
PLANET_REVISION=$CANDIDATE PLANET_PORT=4173 PLANET_EVIDENCE=evidence/water node tooling/water-review.mjs
node tooling/review-kit.mjs evidence/control evidence/candidate evidence/water evidence/kit
node tooling/review-smoke.mjs evidence/kit
```

Give the reviewer only `evidence/kit/review/`. Open its `index.html` locally. Keep `key.json` private until observations are complete. The form presents three shuffled water clips, eight shuffled 100 m biome views four synchronized flyovers and fourteen still pairs with randomized sides. Reviewers record their name, role and visible cues before downloading their answers. Score the returned file with `node tooling/review-kit.mjs score evidence/kit/key.json aster-review.json`. Keep uncertain answers and disagreements. The smoke check uses synthetic answers and discards the download. Inspect startup and the other biome altitudes separately.

Each [motion capture](../../tooling/motion-review.mjs) advances in 1/24 s steps, with 96 frames on each path. Cross the Aster forest at 18 m, pass its coastline at 120 m, descend from 8.5 to 1.1 km over the sea through Partly cloudy weather and move laterally across the Voyager ridge at 1 km. Keep the original PNGs under each gallery until the kit is complete. Compare both builds' world versions, route seeds, views, light, clock and exposure for every pair. FFmpeg stacks the original 1920 × 1080 frames horizontally with randomized sides. Require 96 output frames with FFprobe. Use normal playback before stepping through the synchronized pair and record the time range of each observation. These are fixed-step visual samples. Use the separate continuous flights for real-time pacing. Galleries without either motion manifest retain the earlier 25-item form.

| Criterion | Required evidence |
|---|---|
| V1a · Sky and exposure | Capture deep space, orbit, atmosphere, sunrise, sunset and night. Identify the terminator, shadow direction, retained highlights and a navigable dark foreground. Check for a brightness jump as cloud coverage crosses zero and as the sun drops below the horizon. |
| V1b · Landscape lighting | Lock exposure. Walk from sunlit gravel into canopy shade. Inspect ground contact at roots and stones, detail in shadow and backlit foliage. Compare the same near and far ridges in Clear and overcast light. |
| V2a · Clouds and shadows | Fly above, inside and below each cloud regime with Clear as control. Freeze time and rotate, then advance wind over land and water. Check shadow attachment, reflection motion, bands, peak halos and trails after turns. |
| V2b · Water appearance | At fixed time view the same shoal, riverbed and lake margin from above and at grazing angles. Compare depth, sediment, glint, reflections and bank contact against the measured cross-section. |
| V2c · Water motion | Randomize unlabeled ocean, river and lake clips. Record the viewer's identification and visible cues. Track foam past two fixed rocks and through a bend. Compare pools with rapids, sheltered with exposed lake water, and passing crests with breakers over a fixed shoal. Inspect the near silhouette against the sky. Cross a terrain swap, reverse and run the [ripple check](../../tooling/water-rebase.mjs). Reject phase resets, sliding sources, stripes and tiled foam. |
| V3a · Landforms | Record unlabeled biome identifications. Compare silhouettes and slope breaks under two sun angles. Follow strata, rockfall, snowline and vegetation limits from the ridge to the ground. |
| V3b · Surfaces | Move sideways past wet and dry pebbles under fixed light. Compare highlights and fine relief. Repeat across litter, sand, scree, snow and ice on their respective routes. Check for texture repetition, shimmer or sliding through a terrain swap. |
| V3c · Vegetation | Track the same forest edge, clearing and individual crowns on approach and retreat. Compare seeded positions, heights and crown shapes where resolved. Walk among trunks to inspect branches, roots, wind, deadfall and understory. Reject floating roots, repeated cones and simultaneous appearance of entire bands. |

For every scene record **better**, **unchanged**, **worse** or **inconclusive**, with a frame or time range and the visible reason. A relative win alone does not satisfy a requirement. Mark a visual ID as passed only after its required cues and motion checks are present. Disclose regressions and unresolved reviewer disagreements.
