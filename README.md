# HeronitePlugins

Native JavaScript ports of the two independent [Playnite plugins](https://github.com/VViktorr/PlaynitePlugins) by Viktor by chatgpt. First development version: **0.1.0**. Original Playnite sources are unchanged.

## Components and installation

| Add-on | Component | Installation |
|---|---|---|
| GryOnlinePL | `metadata/gryonlinepl` | Settings → Metadata → Install from a file → source.toml or ZIP |
| SteamGridDB Gallery | `metadata/steamgriddb-gallery` | Same; automatic artwork provider |
| SteamGridDB Gallery | `extensions/steamgriddb-gallery` | Add-ons → Extensions → Install from file → .heronite-ext |

The gallery and automatic source are separate packages because Heronite's metadata sandbox has no custom UI. Install both for the closest equivalent to the Playnite add-on, using your own SteamGridDB key in each component's settings. No API key is stored in this repository.

### GryOnlinePL

Searches GRYOnline's encyclopedia, returns exact and uncertain candidates to Heronite's native match/review screen. Extracts JSON-LD and page sections; allows selection of summary, introduction, story, gameplay, modes, open world, RPG, combat, playable characters, engine, and attribution. Polish release dates, developers, publishers, genres, platforms, series, critic scores and original title aliases, plus optional SteamGridDB artwork. Heronite limits source descriptions to 2,000 plain-text characters. A card URL can be entered in manual source search. The source does not change library records directly.

### SteamGridDB Gallery

Set the API key. Select a game, open the SteamGridDB Gallery command from the command palette. Search manually or choose an exact match, select one of five native artwork slots and independent filters (dimensions, style, language, file format, sorting, animation, tags). Browse pages and choose an image. Save filters for future gallery sessions. The automatic provider uses the same filtering logic; its own independent per-slot profiles use semicolon-separated settings, e.g.:

```
dimensions=600x900;style=Official;language=pl;format=PNG;sort=Most Likes;type=Static;tags=Untagged
```

Set a profile to `Off` to skip that slot. Defaults are permissive for supported non-sensitive images. For manual application, **Save and apply** downloads the selected image through Heronite, asks where to save it, and asks the user to select that saved file so Heronite can import it via `games.setArt`. Existing user-chosen artwork is protected by Heronite; the UI reports any skipped change. Use Copy URL if you prefer the native Covers dialog.

### Compatibility / remaining work

This is an initial implementation, not complete feature parity. Local Node tests use synthetic fixtures and mocked Heronite API calls; real Heronite QuickJS and network integration need verification. Targeted upstream API 1 as documented on Heronite main on 2026-12-29. There is no verified minimum Heronite release yet.

* Native metadata source has no separate title-write or community-score field; it returns its source title for matching. No guarantee of automatic renaming. Per-platform release dates and original Playnite links/Steam ID matching have not yet been ported.
* Native art slots are tall, square, wide, background and logo; there is no equivalent independent ICO icon slot. ICO conversion, WebM previews and tag options for explicit/epilepsy artwork are not ported. Supported PNG/JPEG/WebP/GIF are filtered for public CDN URLs and sensitive tags are excluded.
* Native metadata providers cannot access custom UI or share settings with the general extension; filters and API keys must be configured separately. The automatic source scans the first page per asset type, not all six pages. Manual gallery pages use public search with official API fallback; likes/score values and ordering depend on returned data (no per-asset likes fallback yet).
* The general extension cannot write remote artwork directly: Heronite requires a granted file, hence the explicit save-and-pick step. It cannot replace manually chosen images. The current gallery supports one game and one slot per application. Interface localization beyond basic English/Polish labels is outstanding.
* Live GRYOnline/SteamGridDB changes may break parsing; follow their usage terms and respect attribution.

## Developers

`npm test` runs offline unit/mock tests. `python3 scripts/package.py` validates manifests and builds the three packages under `dist/`. CI runs both and uploads the packages as artifacts. Heronite itself provides `heronite-rs ext check extensions/steamgriddb-gallery` for native validation and its metadata runner for real-network integration; those checks have not been performed yet.

Upstream references: [metadata source API](https://github.com/RafaelGoulartB/Heronite/blob/main/docs/extension/metadata.md), [general extension API](https://github.com/RafaelGoulartB/Heronite/blob/main/docs/extension/extensions.md).
