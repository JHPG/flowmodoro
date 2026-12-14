# Publishing

## GitHub

1. Rename the repository to `JHPG/flowmodoro` (`gh repo rename flowmodoro`) and push `main`.
   The metainfo, `Cargo.toml` and the READMEs already point there.
2. Keep the Store screenshots in `cosmic/data/` up to date (`screenshot.png`,
   `screenshot-edit.png`, `screenshot-break.png`); the metainfo links to them on `main`.
3. Tag each version on its own cycle, then create a GitHub release:
   - COSMIC applet: `git tag cosmic-v0.2.1`
   - DMS plugin: `git tag dms-v0.1.0`

## COSMIC Store

Panel applets are not accepted on Flathub. They are distributed through the
[COSMIC Flatpak repository](https://github.com/pop-os/cosmic-flatpak), which the COSMIC Store
reads. The `<provides><id>com.system76.CosmicApplet</id></provides>` entry in the metainfo
places the app in the Store's *Applets* section.

1. Bump `version` in `cosmic/Cargo.toml`, add a `<release>` entry in
   `cosmic/data/io.github.jhpg.cosmic-ext-applet-flowmodoro.metainfo.xml` and commit.
2. From `cosmic/`, run `just validate`, then `just flatpak-sources` if `Cargo.lock` changed.
3. Fork `pop-os/cosmic-flatpak` and add `app/io.github.jhpg.cosmic-ext-applet-flowmodoro/` with:
   - `cargo-sources.json` (from `cosmic/flatpak/`)
   - the manifest from `cosmic/flatpak/`, with the `dir` source replaced by the pinned commit.
     Keep `"subdir": "cosmic"`: the source is the whole repository.
     ```json
     { "type": "git", "url": "https://github.com/JHPG/flowmodoro.git", "commit": "<sha>" }
     ```
4. Test with `just build io.github.jhpg.cosmic-ext-applet-flowmodoro` in that repository and open
   a pull request. The reviewers may ask about `--filesystem=xdg-run/flowmodoro:create` and
   `--filesystem=xdg-data/flowmodoro:create`: they share the timer and the stats with other
   desktops (`docs/file-format.md`), and grant nothing outside those two folders.

## DMS plugin

1. Bump `version` in `dms/plugin.json` and commit.
2. Check how the DMS plugin registry lists plugins (a repository of its own or a folder of
   one) before submitting it.
