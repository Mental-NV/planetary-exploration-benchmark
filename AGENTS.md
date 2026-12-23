# Working on Aster

Start with the [priority queue](docs/roadmap.md) and [scorecard](docs/acceptance.md). Choose a criterion and follow its row to the requirement, design, test and findings. The [benchmark](docs/benchmark.md) defines acceptance. The results describe particular builds.

## Make a focused change

- Use `npm run tools -- C1` or `npm run tools -- water` to find procedures and scripts. Search for a symbol with `rg -n 'orbitalPick' src test tooling`. The [tool catalog](tooling/README.md) lists helpers too.
- Keep `npm start` offline and dependency-free. The browser generates the world. Keep optional test dependencies out of the runtime.
- Preserve seeded determinism, camera continuity and normal quality settings. Follow the [comparison protocol](docs/testing/index.md#freeze-inputs-before-comparing) when measuring a change. Several browser probes instrument exact shader or controller text. Check affected hooks with `rg` before moving it.
- Run a focused test such as `node --test test/navigation.test.js`, then `npm test`. For rendering or controls, follow the relevant [browser checks](docs/testing/browser.md) on a running demo. Record which checks ran.
- Store raw traces, recordings and screenshots under ignored `evidence/` in separate directories. Preserve existing trials. Check `npm run evidence:stats` after large batches and follow the [storage guide](docs/testing/evidence.md) for the 15 GiB budget. Read the [checkpoint procedure](docs/testing/performance.md#resuming-forest-and-surf-trials) before resuming a native measurement.

## Record the outcome

Update the matching file under [results](docs/acceptance.md) with the revision, environment, measured evidence and remaining gap. Apply the [grading rules](docs/benchmark.md#how-to-judge-a-build) to [criteria.json](docs/criteria.json). Scope passes to the tested build. Keep human judgments and displayed FPS unverified until the required evidence exists.

Update the [queue](docs/roadmap.md) when priorities change. Document new tools in the relevant procedure. Run `npm run docs` to rebuild the scorecard and catalog, then `npm run docs:check` to check links and generated content. Commit the sources and generated pages together.
