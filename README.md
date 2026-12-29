# HeronitePlugins

Native JavaScript ports of the two independent [Playnite plugins](https://github.com/VViktorr/PlaynitePlugins) by Viktor by chatgpt. GryOnlinePL **0.3.1**, SteamGridDB Gallery **0.3.0**. Both use the original Playnite plug-in icons. Original Playnite sources are unchanged.

## Components and installation

| Add-on | Component | Installation |
|---|---|---|
| GryOnlinePL | `metadata/gryonlinepl` | Settings → Metadata → Install from a file → source.toml or ZIP |
| GryOnlinePL – pełny opis | `extensions/gryonlinepl-description` | Add-ons → Extensions → Install from file → .heronite-ext |
| SteamGridDB Gallery | `metadata/steamgriddb-gallery` | Same; automatic artwork provider |
| SteamGridDB Gallery | `extensions/steamgriddb-gallery` | Add-ons → Extensions → Install from file → .heronite-ext |

The gallery and automatic source are separate packages because Heronite's metadata sandbox has no custom UI. Install both for the closest equivalent to the Playnite add-on, using your own SteamGridDB key in each component's settings. No API key is stored in this repository.

### GryOnlinePL

Searches GRYOnline's encyclopedia, returns exact and uncertain candidates to Heronite's native match/review screen. Extracts JSON-LD and page sections; allows selection of summary, introduction, story, gameplay, modes, open world, RPG, combat, playable characters, engine, and attribution. Polish release dates, developers, publishers, genres, platforms, series, critic scores and original title aliases, plus optional SteamGridDB artwork. Heronite limits automatic source descriptions to 2,000 plain-text characters, strips HTML and collapses paragraph breaks. The automatic provider now preserves inline word boundaries and clips at a sentence or word boundary, retaining attribution. A card URL can be entered in manual source search. The source does not change library records directly.

#### Full formatted descriptions (0.3.0)

To import the full description as in the Playnite add-on, also install `gryonlinepl-description-0.3.1.heronite-ext`. Select one game and choose **GryOnlinePL – pobierz pełny opis** from the Heronite command palette. The command pre-fills the existing GRYOnline card URL if present, or the game's title. Search or paste the card URL, review the matched game and preview, then confirm **Zastąp opis gry**. The extension writes only the description using `games.applyBatch` with metadata permission (undo is available in Heronite). It includes all article sections, paragraphs, headings, bold, italics, and author without the automatic provider’s 2,000-character cap; the preview can be shortened for very long articles but the saved description is not. Unrealistically large articles exceeding the extension’s safe state limit are refused instead of truncated. Safe GRYOnline glossary links are retained in the stored HTML, although the current native renderer does not make inline HTML links clickable. External links, scripts, images, and source attributes are not imported. The manual importer uses all sections regardless of the automatic provider's settings.

The full description is a user-confirmed metadata edit, not a fully automatic metadata fetch. Native runtime support for general extension metadata writes is required. Existing truncated descriptions must be re-imported; installing alone does not change the library.

### SteamGridDB Gallery

Set the API key. Select a game, open the SteamGridDB Gallery command from the command palette. Search manually or choose an exact match, select one of five native artwork slots and independent filters (dimensions, style, language, file format, sorting, animation, tags). Browse pages and choose an image. Save filters for future gallery sessions. The automatic provider uses the same filtering logic. In 0.3.0 each slot has separate Polish **rozdzielczość** and **animacja** dropdowns plus an optional advanced profile. Selecting **Z profilu** preserves the old saved profile (or uses unrestricted defaults). Choose **Wyłącz** to skip a slot. The optional profile accepts both Polish and original English keys and values, e.g.:

```
rozdzielczość=600x900;styl=Oficjalne;język=pl;format=PNG;sortowanie=Najwięcej polubień;animacja=Statyczne;tagi=Bez tagów
```

Set a profile to `Off` or `Wyłącz` to skip that slot. Explicit dropdown choices take precedence over the advanced profile for resolution and motion. Defaults are permissive for supported non-sensitive images. For manual application, **Zapisz i zastosuj** downloads the selected image through Heronite, asks where to save it, and asks the user to select that saved file so Heronite can import it via `games.setArt`. Existing user-chosen artwork is protected by Heronite; the UI reports any skipped change. Use Copy URL if you prefer the native Covers dialog.

### Animated artwork and wallpapers (0.2.0)

Both add-ons now request animated and static SteamGridDB results. The gallery labels animation and file format, provides PNG/JPEG/WebP/GIF/APNG/WebM/MP4 filters, and saves the original bytes instead of converting an animation to a still frame.

| Native artwork slot | Automatic metadata sources | Manual gallery |
|---|---|---|
| Tall, square and wide covers | Animated WebP, GIF, APNG/PNG image candidates | Same, plus native video handoff when a video is supplied |
| Background / wallpaper (hero) | GIF and APNG/PNG image candidates | GIF, APNG/PNG, WebM and MP4 through native Covers |
| Logo | Static images only | Static images only |

Set `type=Animated` or `type=Prefer Animated` in the automatic SteamGridDB profile. `Prefer Animated` selects motion first among equally eligible sizes, falling back to still artwork. In GryOnlinePL choose for example `Animated: Any` or `Prefer Animated: 1920x620` in the existing cover/background size settings. Existing size-only settings retain their behavior. The native application controls animation playback globally; enable its animated covers and backgrounds options.

Heronite's metadata API currently accepts image URLs, not video files, and its general extension `games.setArt` rejects video. For a WebM/MP4 result use **Zapisz wideo i otwórz okładki**, then choose the downloaded file in the corresponding native artwork slot. The gallery shows an available image preview (not inline video playback). If the extension HTTP response exceeds the host's 2 MiB limit, use **Kopiuj adres URL**, download the file in a browser and select it through **Otwórz okładki Heronite**. Animated WebP is supported for covers but is not a playable background in the current native renderer; the gallery chooses a WebM alternative when available. Automatic animated image playback depends on successful local caching by Heronite and its native format detection; neither live playback nor large-file import has been verified outside mocked tests.

### Compatibility / remaining work

This is an initial implementation, not complete feature parity. Local Node tests use synthetic fixtures and mocked Heronite API calls; real Heronite QuickJS, formatted description rendering and network integration need verification. Targeted upstream API 1 as documented on Heronite main on 2026-12-29. There is no verified minimum Heronite release yet.

* Native metadata source has no separate title-write or community-score field; it returns its source title for matching. No guarantee of automatic renaming. Per-platform release dates and original Playnite links/Steam ID matching have not yet been ported.
* Native art slots are tall, square, wide, background and logo; there is no equivalent independent ICO icon slot. ICO conversion, inline WebM playback and tag options for explicit/epilepsy artwork are not ported. Supported media are filtered for SteamGridDB CDN URLs and sensitive tags are excluded.
* Native metadata providers cannot access custom UI or share settings with the general extension; filters and API keys must be configured separately. The automatic source scans the first page per asset type, not all six pages. Manual gallery pages use public search with official API fallback; likes/score values and ordering depend on returned data (no per-asset likes fallback yet).
* The general extension cannot write remote artwork directly: Heronite requires a granted file, hence the explicit save-and-pick step for images and the native Covers handoff for video. It cannot replace manually chosen images. The current gallery supports one game and one slot per application. The main settings and manual gallery UI are Polish; native host and provider error details come from Heronite itself.
* Live GRYOnline/SteamGridDB changes may break parsing; follow their usage terms and respect attribution.

## Developers

`npm test` runs offline unit/mock tests. `python3 scripts/package.py` validates manifests and builds the four packages under `dist/`. Run `python3 scripts/sync-gryonline.py` after modifying the GryOnline source; a test checks that the manual extension and automatic source share exactly the same implementation. CI runs both and uploads the packages as artifacts. Heronite itself provides `heronite-rs ext check extensions/steamgriddb-gallery` for native validation and its metadata runner for real-network integration; those checks have not been performed yet.

Upstream references: [metadata source API](https://github.com/RafaelGoulartB/Heronite/blob/main/docs/extension/metadata.md), [general extension API](https://github.com/RafaelGoulartB/Heronite/blob/main/docs/extension/extensions.md).
