# Evidence storage

[Test methods](index.md) · [Checkpoint procedure](performance.md#resuming-forest-and-surf-trials) · [Tool catalog](../../tooling/README.md)

Keep each run in a fresh directory under the ignored `evidence/` tree. Store results and the conditions needed to interpret them in the [criterion findings](../acceptance.md). Check storage after large captures and before starting another batch.

```sh
npm run evidence:stats
npm run evidence:cleanup -- --dry-run
npm run evidence:cleanup -- --apply
```

All commands run from the project root. Operations default to a preview. The **15 GiB budget** triggers a warning. The [inventory](../../tooling/evidence/inventory.mjs) counts allocated file blocks once per inode. Filesystem snapshots, compression and copy-on-write clones can affect actual free space.

## Keep important runs intact

- Finish the capture before processing its directory. Run one maintenance operation at a time. Use `--run NAME` with cleanup or archive to select one immediate child of `evidence/`.
- Add an empty `.keep` or `.active` file to exclude a directory and its descendants. Mark any failed or pending run with a custom name this way.
- The [utility](../../tooling/evidence.mjs) skips symlinks, hidden paths, review kits, results directories, named failures, active directories, checkpoints, the paused `trials.6z6jOY` run and directories containing landscape trial records. Reports, manifests, logs and recordings stay in place.
- Use `PLANET_CLIPS=1` when the test needs individual frames. Check the recording, frame count and verdict before archiving. Keep source frames for pixel comparisons. A compressed video cannot recover their exact bytes.

## Lossless local cleanup

The [cleanup command](../../tooling/evidence/cleanup.mjs) matches PNGs by size and SHA-256 on the same filesystem. It replaces duplicate paths atomically with hard links to one read-only file. Each path still opens normally. Linked copies share permissions and modification time. Never enable writes on a shared inode. For edits, copy the file to a new path and make only that copy writable.

The [gzip writer](../../tooling/evidence/files.mjs) streams Chrome flight and walk traces and raw RGBA buffers, verifies the decompressed bytes against the original SHA-256 digest and publishes the new file before removing the old one. If both versions already exist, cleanup reports the conflict and leaves both intact. New captures use gzip automatically. [Performance tools](performance.md) accept both formats.

## Archive and restore numbered frames

Use an existing directory on separate storage. Set `ARCHIVE` to its path and `RUN` to the name of a verified run. No destination is configured by default.

```sh
npm run evidence:archive -- --run "$RUN"
npm run evidence:archive -- --run "$RUN" --to "$ARCHIVE" --apply
```

The [archiver](../../tooling/evidence/archive.mjs) selects numbered PNGs such as `flight/0.png` when a nonempty `flight.mp4` exists alongside the directory. This is a naming check. Verify the video separately. Add `--all-frames` to include numbered frames without a companion video. Local savings exclude links still referenced by retained files.

The archive stores each distinct image under its SHA-256 name. It verifies all copies and writes the path manifest to both the destination and `evidence/.archives/` before removing selected local frames. Keep the manifest with the images. If interrupted after manifest creation, use the same receipt to restore missing paths. Leave the external originals in place.

Set `ID` to the UUID printed by the archive command, also found in `aster-ID.json`. Check the archive and restore with the following commands.

```sh
npm run evidence:restore -- --from "$ARCHIVE" --id "$ID"
npm run evidence:restore -- --from "$ARCHIVE" --id "$ID" --apply
```

Restore checks hashes and refuses conflicting local files. Run cleanup again after restoration to share identical PNGs.
