# Aster priorities

[Scorecard](acceptance.md) · [Benchmark](benchmark.md#constraints-and-priorities) · [Methods](testing/index.md) · [Tool catalog](../tooling/README.md)

Work from the first actionable item. Record new evidence under the matching criterion. A finished diagnostic closes only the question it measured.

## 1. Continuous exploration

| Check | Next action | Completion evidence |
|---|---|---|
| [C1](results/C1-control.md) | Compare [default and edge-case flights](testing/continuity.md) on one pinned candidate. Include reentry and interruptions. | Time-aligned controller logs and full-rate playback with any visible discontinuity isolated to a frame. |
| [C2](results/C2-destination.md) | Review the [landmark journeys](testing/destinations.md) with labels hidden. | An independent observer recognizes the same destination on return. Record misses alongside the projection checks. |
| [W1](results/W1-terrain.md) | Inspect [ridge and coastal transitions](testing/terrain.md) under a moving camera across presets. | Pair the worst residual silhouettes and visible changes with the numerical limits in [W1](benchmark.md#w1--terrain-from-orbit-to-foot-level). |
| [W2](results/W2-geography.md) | Review remaining bank shapes and follow [water continuity](testing/watersheds.md) along full routes. | Record confluences, shores and any visible jumps. Preserve the existing drainage checks. |

## 2. Visual quality

Use the [blind review procedure](testing/visual.md) with an independent reviewer. Keep seed and build identities concealed until ratings are recorded.

- [V1](results/V1-lighting.md) needs judgments of startup, twilight, shade and backlight.
- [V2](results/V2-water-clouds.md) needs cloud and reflection comparisons plus unlabeled ocean, river and lake motion.
- [V3](results/V3-landscape.md) needs biome recognition on the [four routes](testing/landscape.md) and close inspection of surface brightness and forest transitions.

## 3. Interaction, performance and reliability

- [E1](results/E1-experience.md) requires [real-time tour and control checks](testing/tour.md) on the candidate, including interruptions and compact layouts.
- [P1](results/P1-performance.md) has a [paused comparison](approach-timing.md) with 60 of 96 passes. [Validate the checkpoint](testing/performance.md#resuming-forest-and-surf-trials) before collecting High Storm and Ultra Clear and Storm. Separately obtain distinct displayed-frame measurements on the [target devices](benchmark.md#p1--responsiveness-and-performance). Record unavailable tiers as unverified.
- [P2](results/P2-stability.md) passed on `c7ab5cc`. Repeat the [soak and recovery suite](testing/stability.md) on the release candidate before extending that result.
