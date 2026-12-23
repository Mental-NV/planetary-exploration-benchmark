# W2 · Geography and drainage

[Test method](index.md) · [Scorecard](../acceptance.md)

Run `PLANET_CLIPS=1 node tooling/deposition-smoke.mjs` with different `PLANET_EVIDENCE` directories and server ports (`PLANET_PORT`) for each build. Set `PLANET_COMPARE` to the earlier `sections.json` on the second run. The test compares the camera, environment, generator, bank colours and plume. Bend strips span ±300 m along the basin axis. The side is inferred from the second difference of the channel centre. The two motion sequences each travel downstream for two seconds and then rewind. Review the glint separately from the bank colours.

## Watershed cross-sections

**W2a · Drainage.** Trace both catchments per reference seed and repeat on the blind seeds. Check confluence IDs, cycles, continuous wet beds, lake levels and spill elevations. Sample the main stem every 100 m and tributaries every 50 m, including junctions and tile edges. Refine around suspected gaps. Report the largest downstream rise against the 5 cm tolerance.

Run `PLANET_TIERS=low,medium,high,ultra node tooling/river-transect.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. Trace from 50 m below each spring or ice terminus to 12 km past the mouth and along each fork from the −24 km station to its confluence. Join points separated by up to 50 m along the basin axis. Build rings in alternating order around consecutive 2 km sections. Clip the chords against indexed triangles in each local frame. Both ends of every span must have negative signed waterline. Allow at most 10 µm of numerical gap. Include any interior minimum in radial distance when measuring the largest downstream rise from the preceding low point. Require at most 5 cm of rise, height difference at a ring join or change of level when changing frames.

**W2b · Geographic plausibility.** Plot longitudinal bed and mean-water profiles from the headwaters through the actual coastline. Compare them with the surrounding relief. Inspect the lake rim for unintended lower exits and compare snow and planting on opposite sides of a ridge. Record width, gradient and the location of each change in channel shape.

- Cut transverse profiles through the lake, spillway, confluence, last bend, named landing, mouth and offshore continuation. Include both banks and enough terrain to reach the valley sides or open sea. Save bed height, water level, wet/dry state and the original terrain before river shaping where available.
- For Reed and Vale, use the basin axes in metres. From 20 km upstream to 12 km seaward of the nominal mouth, step 100 m along the basin axis. At each station sample every 25 m across ±4.5 km from the channel center. Include the exact bank edges and extend the section where necessary. Keep the 6.5 km upstream landing section as a separate regression check.
- Flag an elevated channel with sea on both flanks. Trace adjacent sections and inspect an oblique view to distinguish a real headland or delta from a narrow artificial embankment. Reject sustained river fill over open sea or banks extending offshore beyond the outlet. A single flank sample cannot establish the shape of a valley.

Run `node tooling/watershed-profile.mjs` to write the eight outlet grids, eight upstream files and a summary to `evidence/watershed/`. To repeat the six-seed survey use `node tooling/watershed-profile.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. Missing sites appear in the summary. Each upstream file includes the main stem from the last 100 m station below the source to 12 km offshore, the fork and transverse cuts at the lake, spillway and junction. Grade is the water drop divided by plan distance from the preceding station on the same reach. Width is the nominal channel half-width, omitted inside the lake interval.

The `-sides.csv` files record the visible surface at ±3.5 channel half-widths from the stem and tributary every 100 m. Use the higher of water and bed at each flank. Compare the water level at the centre to the higher flank and flag excesses greater than one nominal channel depth (24 m) for review. This additional regression check concerns inland fill. Keep the offshore checks separate. Set `PLANET_SOURCE` to a previous checkout to compare profiles. Run `node tooling/valley-smoke.mjs` on each build with separate output directories and `PLANET_PORT` set to the corresponding server. Inspect both Night fork paths and the Voyager, 123 and second survey spillways from 3 km above mean radius.

With the demo running, set `PLANET_CHROMIUM` to a local Chrome executable and run `node tooling/watershed-smoke.mjs` for High 1080p oblique views of both Aster outlets, landing sites and former bank stations. Set `PLANET_EVIDENCE` to a different directory per build. Compare the old station at the same basin coordinates separately from the relocated landing.

<details>
<summary>Reproduce the river profile table with Node from the repository root</summary>

This probe samples the center and endpoints of every section. It prints the landing values and longest flagged interval in the [scorecard](../results/W2-geography.md#river-profiles). Passing `null` to `relief` disables the basin carve in `aster-3`. Use the full transverse profiles and rendered views for the geographic review.

```sh
node --input-type=module <<'NODE'
import {seedFromText} from './src/world.js';
import {relief} from './src/landing.js';
import {basinForSeed, riverCenter, watershedDirection, localWaterLevel,
        waterlineFor} from './src/inland-water.js';

for (const name of ['Aster', 'Voyager', 'Night', '123']) {
  const seed = seedFromText(name), primary = basinForSeed(seed);
  for (const b of [primary, primary.secondary]) {
    const sea = d => {
      const bed = relief(d, seed);
      return bed < 0 && localWaterLevel(d, primary) === 0 &&
             waterlineFor(d, primary, bed) < 0;
    };
    let landing, run = 0, longest = 0, interval = 'none';
    for (let s = -12000; s <= 20000; s += 100) {
      const y = b.mouth + s, x = riverCenter(b, y);
      const d = watershedDirection(b, x, y);
      const left = sea(watershedDirection(b, x - 4500, y));
      const right = sea(watershedDirection(b, x + 4500, y));
      const base = relief(d, seed, null), bed = relief(d, seed);
      const water = localWaterLevel(d, primary);
      if (s === 6500) {
        landing = [base.toFixed(1), bed.toFixed(1), water.toFixed(1), left, right];
      }
      const wet = water > bed && waterlineFor(d, primary, bed) < 0;
      run = left && right && base < 0 && bed > 0 && wet ? run + 1 : 0;
      if (run > longest) {
        longest = run;
        interval = [(s - 100 * (run - 1)) / 1000, s / 1000].join('–');
      }
    }
    console.log(name, b.id, ...landing, interval);
  }
}
NODE
```

</details>

**W2c · Water continuity.** Generate neighboring tiles in opposite orders and after eviction. At the mouth, junction, lake and tile edges, compare each fixed probe on both rendered meshes against the 5 cm replacement limit. Check both sides of each shore against the wet/dry mask, telemetry, plant roots and picks. Repeat with waves enabled and verify that the same pick and 2 m hover use the mean level. Keep the W1 fixed-pose image check separate.

Run `PLANET_TIERS=low,medium,high,ultra node tooling/water-replacements.mjs Aster Voyager Night 123 Survey-f82229cb90 Survey-c56a77f85c`. Build the required rings in opposite orders in two independent frames centred at offsets (−512, 0) and (1,536, 37) metres in the basin. Sample seven transverse cuts from −64 to 64 m around each of 14 stations. Cross both banks at 50%, 90% and 112% of nominal half-width, plus the centre. Use a fixed 1,024 m half-width inside the lake. Omit probes within 5 cm of zero signed waterline. Require the correct wet/dry sign, and at wet points check both the change across meshes and the absolute error from mean water level.

Run `node tooling/water-replacement-smoke.mjs` with Chrome and the demo running. At 900 m altitude check the visible mask and the mesh independently. Compare two origins per bank, 280 m apart, at Low and High with waves off and at maximum. Project a 41 × 21 grid at 10 m spacing onto each drawn mesh. A 3 × 3 stencil at 2 m spacing must stay on the same side of the waterline with over 5 cm of margin for a probe to count. Read the corresponding mask pixels and compare all wet heights, including the generated mean level.

Run `node tooling/bank-swap-smoke.mjs` to freeze the first accepted worker replacement in each case. Read the wet-side boundary at the same camera pose immediately before commit and on the first blended draw. Cover east and west approaches at 12, 100 and 1,000 m on Low and High. Use the same four river reaches as the live test, with the two outlet views 500 m upstream. Require a complete frame without sky, no more than 2 px nearest-edge displacement in either direction and identical edges at zero and maximum waves. Set `PLANET_OUTLETS=1` for both banks of every catchment at 1 km. Set `PLANET_INLET=1` for 27 heights from 8 m to 1.8 km on the negative cross-channel side of the Reed outlet on seed `123`. Use a separate evidence directory for each run. `PLANET_RECORD=1` keeps out-of-tolerance controls.

For the same inlet run `PLANET_CLIPS=1 node tooling/inlet-smoke.mjs`. Look straight down over the channel edge and compare the mask with CPU ray picks on a 16 px lattice. Exclude samples within 5 cm of zero signed waterline and those without the same margin and sign two pixels away along each axis. Count horizontal wet/dry changes in the full mask as a check for fragmentation. In the color run time nine draws with a one-pixel readback per height. Inspect the 8–158 m ascent and return at 24 Hz, including the thin bar between the river and sea. Require all 48 return frames to repeat the outbound images with the same wave clock. For an optimization set `PLANET_COMPARE` to the earlier `results.json` from the same probe. This requires identical poses and matching SHA-256 digests of the full RGBA color and mask buffers at all eleven heights.

Run `node --test test/inland-water.test.js` to bisect the shoreline along 1,440 rays per lake in normalized basin coordinates. Sample at 0.0001, 0.01 and 0.05 normalized radii inside the rim and 0.0001 outside. Count contiguous wet arcs on the upstream and downstream sides. Run `node tooling/lake-rim-smoke.mjs` to revisit the largest former bed protrusion at the 0.01 inset on each lake, rounded to the nearest metre. Compare the drawn terrain, eye altitude, telemetry and instance buffers with waves disabled and at maximum.

For live replacements run `node tooling/water-stream.mjs` with the local demo. The test flies at 100 m across Voyager Vale's last steep reach, the Aster Reed confluence and one estuary on each survey seed. Each flight starts 1,360 m west of the bank and reverses after at least 2,720 m of eastward travel. Low and High use maximum waves at fixed 1080p. Sample fixed directions at five stream stations with offsets from 5 to 200 m on both sides of the bank. Compare each water height with the reference and earlier observations on each swap, each animation callback during the blend and every twelfth callback otherwise. Record camera jumps, clearance, wet/dry changes, refused swaps and the return coordinate. Use `PLANET_PORT` for a pinned build.

For each crossing, double-click two dry and two wet rays from 400 km at both wave extremes. Project the selected positions back into the drawing buffer. Add those directions to the mesh probes. Compare the eye's wet/dry telemetry against the supporting triangle outside a 5 cm band around the edge. Read the uploaded instance buffers within 70 m on swaps, every twelfth callback and every sixth during blending. Include the old-height term in the root position. Require dry support and less than 1 cm error from the intended 3 cm embedment. Revisit one wet selection per route at 2 m in a separate fixed pose. Changing waves must preserve the eye height exactly. Buffer readbacks affect timing.
