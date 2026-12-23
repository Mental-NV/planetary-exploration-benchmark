# V3 · Landscape comparisons

[Test method](index.md) · [Scorecard](../acceptance.md)

## Landscape routes

The [landscape flights](../../tooling/landscape-route.mjs) set local noon at the selected site and start at 400 km. The controller receives key, wheel and drag events to follow the same checkpoints at each quality. The probe reads the actual camera, terrain and packed instances. The real-time feedback loop can produce different inputs on the two runs. Keep the two input logs and both videos. Use a fresh directory per run.

```sh
export PLANET_CLIPS=1 PLANET_REVISION="$(git rev-parse HEAD)"
for route in cold dry tropical alpine
do
  for quality in high low
  do
    PLANET_ROUTE="$route" PLANET_QUALITY="$quality" PLANET_EVIDENCE="evidence/$route-$quality" node tooling/landscape-route.mjs
  done
  node tooling/compare-landscape.mjs "evidence/$route-high/route.json" "evidence/$route-low/route.json"
done
```

The default `cold` route starts on Voyager Reed's glacier 3,300 m above the reference station. The `dry` route uses Aster's plateau south of the dune field. The `tropical` route starts on the Night cape northwest of the bay. The `alpine` route crosses the snowy headwall and lake of Reed on 123. Inspect both directions and compare the radial height of the rendered triangles and the wet/dry state at fixed water probes. At the forest, apron, grove and western shore respectively, compare IDs, kinds, sizes, variation and root positions within 60 m. The probe allows 25 m steering error at intermediate flight checkpoints. Keep the stricter 5 m limit for the initial and return landings. Review the uncut canvas video separately from native performance.

Run `PLANET_CLIPS=1 node tooling/headwater-smoke.mjs` to sample six Reed views each on Voyager, 123 and Aster. The Voyager clips move upstream from the valley and downstream from the ice at 8 m per frame for 96 frames at 1 km clearance. Use `PLANET_PORT` and `PLANET_EXPECT_VERSION` for a pinned comparison server. Compare exact eye positions before using each pair, especially when the underlying terrain has changed. Check both walls, the floor and the source profile separately with `node --test test/headwaters.test.js`.

Run `PLANET_CLIPS=1 node tooling/glacier-smoke.mjs` for two cold basins, including the margin, downhill view, snowfield and ice surface. The 96-frame fixed-time walk must move and return to the same image at 2 m clearance. The probe checks telemetry and reads instances within 45 m of the two ice sites. With `PLANET_EXPECT_VERSION` set it captures the historical build without assuming the same ice extent.

Run `node --test test/dry-landforms.test.js` for the four 8 km dry sections. Run `PLANET_CLIPS=1 node tooling/dry-smoke.mjs` for eight Aster morning views and two 96-frame sequences. Repeat with `PLANET_QUALITY=low` and a separate output directory. The first three views specify height above mean radius, while the remaining views follow the surface. Compare actual world poses before judging images. For the gorge, fly 390 m east and back at constant clearance. For the sand, walk 4 m north and return. Verify motion, clearance, the first and last image and the recorded instance counts on the apron and sand.

Cover all four routes across the reference set. Freeze a seed, coordinates, approach, named landmarks, light and input trace for each route before comparing renderers. Apply the same site-selection rules to the two blind seeds and record which routes are available. Log missing features and destinations. A different climate on a blind seed is valid. Changing a seed or splicing unrelated sites to complete a route invalidates that comparison.

| Route | Continuous path | What to recognize on return |
|---|---|---|
| Cold coastal watershed | Follow the snowy headwaters through the lake outlet, pine slopes, mixed valley and confluence to a pebble beach. Walk upstream from the bank. | The spillway, forest opening, last bend and breaker line over the shoal |
| Tropical coast | Round a headland, skim a shallow bay and walk from the wet margin through palms into broadleaf shade. | The shoal, canopy gap, wet sand and vegetation boundary |
| Alpine lake and glacier | Cross a cirque rim and snowline, follow exposed ice through a U-shaped valley and round the lake from its sheltered cove to the exposed shore. | The rock face, snow patches, ice margin and spillway or closed rim |
| Dry canyon and dunes | Fly from a plateau down a canyon, cross a scree apron and walk over a dune into the basin. | The cliff strata, rockfall, dune crest and sparse scrub |

For each route capture low orbit, 1 km, 100 m and 2 m above the local surface. Save matched stills and uncut motion in both directions across terrain replacements and detail transitions. Repeat the same approach on a lower preset and compare landmark positions, forest boundaries and persistent tree IDs. Keep the original landmark journey and its distance checks.
