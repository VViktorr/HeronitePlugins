# HeronitePlugins

Port of two independent Playnite plugins from [VViktorr/PlaynitePlugins](https://github.com/VViktorr/PlaynitePlugins) to [Heronite](https://github.com/RafaelGoulartB/Heronite).

## Planned add-ons

- **GryOnlinePL** — Polish game details from GRYOnline.pl, including titles, descriptions, developers, publishers, genres, platforms, release dates, series and scores. The original also offers optional SteamGridDB artwork.
- **SteamGridDB Gallery** — artwork browsing with separate covers, backgrounds and icons, advanced filters, manual selection and automated batch fetching.

These are two **separate** add-ons. The original Playnite plugins remain in their repository unchanged.

## Heronite API mapping (verified against upstream documentation)

Heronite has two distinct add-on interfaces:

1. **Metadata sources**: `source.toml` + `source.js` expose `find(game, ctx)` and `fetch(id, ctx)`. Suitable for GryOnlinePL and a basic SteamGridDB artwork provider.
2. **General extensions**: `extension.toml` + `main.js` permit commands, dialogs, UI and library artwork updates. Required to investigate for the SteamGridDB Gallery's interactive selection and custom filtering.

Reference documentation:
- [Metadata sources](https://github.com/RafaelGoulartB/Heronite/blob/main/docs/extension/metadata.md)
- [General extensions](https://github.com/RafaelGoulartB/Heronite/blob/main/docs/extension/extensions.md)

## Feature parity requirements

**GryOnlinePL**: preserve ambiguity review, Polish text composition, source attribution, manual source link matching if API permits, per-platform release dates and optional artwork.

**SteamGridDB Gallery**: preserve independent cover/background/icon galleries, dimensions/style/language/file-type/type/tag filters, sorting, likes, selection and batch mode. Verify how Heronite maps Playnite `Icon` and `Background` to its supported art slots before implementing.

## Current status

Architecture documented. **No functional plugin code has been ported or tested yet.** Do not install this repository as an add-on.

Next: inspect full Playnite plugin implementations, compare upstream manifest/UI/art APIs, implement GryOnlinePL source, then SteamGridDB artwork source and interactive gallery, and add tests.
