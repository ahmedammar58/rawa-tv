# ابو عمر — Abu Omar

A fully Arabic, remote-first IPTV app for the **Samsung UA43N5300** (2018, Tizen 4.0
TV profile). Built as a Tizen TV web application (`.wgt`), not a website or a phone app.
The app is branded **ابو عمر**; the logo and startup intro display **ابو عمر** in
Aref Ruqaa (`assets/fonts/aref-ruqaa-*.woff2`, SIL OFL). Internal code still uses the
historical `RAWA` namespace.

`index.html` shows the Abu Omar intro (`#splash`) immediately; `app.js` fades it out
after 1.6 seconds while the tuned channel starts underneath. The sidebar logo is the
same Ruqaa wordmark (`icon.png`), and the sidebar name/footer use **ابو عمر**.

The single source of truth for requirements and build order is
[RAWA-TV.md](RAWA-TV.md).

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Technical feasibility (`docs/COMPATIBILITY.md`) | Done |
| 2 | Foundation: manifest, shell, CSS system, core modules, focus navigation | Done |
| 3 | Arabic UI: all seven screens and all components, with sample data | Done |
| 4 | IPTV engine: storage, network, M3U parser, playlists, categories, favourites, recent, search | Done |
| 5 | Samsung integration: AVPlay, remote key registration, fullscreen, reconnect | Done |
| 6 | On-TV testing checklist | Not started |
| 7 | Packaging: certificate, signed `.wgt`, `docs/INSTALL.md`, `docs/TROUBLESHOOTING.md` | Not started |

The Phase 3 sample-data file is gone. The app now boots from `localStorage` and every
screen reads real playlist data.

* **A fresh install is not empty.** `js/data/builtin-playlist.js` carries a parsed
  snapshot of the IPTV-master playlist filtered to Arabic and Iraqi channels, plus the
  **beIN Sports** group: **126 channels in 9 categories** (Iraq, Saudi Arabia, United
  Arab Emirates, Egypt, Qatar, Lebanon, News (AR), Documentaries (AR), beIN Sports).
  The beIN group has 15 HLS channels and mirrors the standalone
  [`playlists/bein-sports.m3u`](playlists/bein-sports.m3u) file. The first time this
  build starts without it, the app adds it as the playlist "IPTV Master" (existing
  playlists are kept) and loads its channels locally — no download and no network
  needed. When the bundled revision changes, the stored IPTV Master playlist is
  refreshed automatically. Refresh re-applies the bundled snapshot. If every playlist
  is deleted, the next start seeds it again; deleting it while other playlists remain
  keeps it deleted.
* **beIN Sports is included.** The **beIN Sports** category lists beIN Sports 1–9,
  beIN Sports, beIN Sports News, beIN Sports English 1, beIN Sports 1 France and
  beIN Sports Xtra 1–2. The streams are third-party links from the public IPTV-org
  index; they may move, change or be geo-restricted, so make sure you have the right to
  watch them in your region.

* **Playback uses Samsung AVPlay on the TV and hls.js in a desktop browser.** On Tizen,
  `js/services/player.js` opens, prepares and plays the selected stream through AVPlay;
  in a normal browser, `js/services/browser-player.js` provides the same playback
  contract using an HTML5 `<video>` element and hls.js. Selecting a channel opens it
  directly in fullscreen. While watching, OK (or the browser's **قائمة القنوات** button)
  opens a satellite-style channel list on the left side of the video without stopping the
  stream; picking another channel switches straight to it. CH+/CH− and ▲/▼ switch
  channels, Play/Pause/Stop work, Back exits fullscreen to the main list, and connection
  failures reconnect with limited retries and backoff.
  Actual AVPlay rendering and codec behaviour will be confirmed on the real TV in Phase 6;
  the Phase 5 automated checks use a mocked AVPlay in headless Chromium.
* **Playlists are real.** Adding a playlist stores it, downloads its M3U/M3U8 over the
  network, parses it in chunks and reports loading / ready / failed with an Arabic
  reason. Refresh, rename and delete all work and persist. On a desktop browser the
  Playlists screen also has **استيراد ملف M3U**, which parses a local `.m3u`/`.m3u8` file
  directly without HTTP or CORS.
* **All data is local.** Nothing is sent anywhere except the playlist download itself;
  there are no accounts, ads, analytics or tracking.

## What exists now

**Screens** (`js/screens/`): Home, Live TV, Favourites, Recent, Playlists, Search,
Settings. Each has `enter` / `leave` / `focus` hooks and cleans up its listeners,
timers and sub-components when the router leaves it.

**Services** (`js/services/`):

| File | Responsibility |
|---|---|
| `logger.js` | Switchable debug logging that masks URLs and credentials before output |
| `storage.js` | The only module touching `localStorage`; versioned keys, validation, quota handling |
| `network.js` | Timed fetch (fetch or XHR fallback), online/offline detection, classified errors |
| `m3u-parser.js` | Chunked M3U / M3U8 parsing with attributes, malformed-entry and duplicate counts |
| `playlist-service.js` | Add / rename / refresh / delete, serial queue, progress, crash recovery |
| `player.js` | Samsung AVPlay lifecycle, preview/fullscreen display area, fullscreen controls, event handling, reconnect with backoff |
| `browser-player.js` | Desktop-browser fallback with the same `RAWA.player` contract: HTML5 video + hls.js, loaded only when AVPlay is absent |

`index.html` loads Samsung's `$WEBAPIS/webapis/webapis.js` (resolved by Tizen at runtime)
and contains the `<object type="application/avplayer">` surface that AVPlay renders into.
It also loads `js/vendor/hls.min.js` on demand when the browser fallback needs HLS.

**Components** (`js/components/`): `sidebar`, `channel-list` (virtualised),
`category-list`, `player-overlay`, `channel-browser`, `dialog`, `toast`, `loader`,
`on-screen-keyboard`.

**Interaction highlights**

* Live TV is a satellite-style list — categories and a full channel list, with no preview
  panel. OK on a category moves focus straight into the filtered list; OK on a channel
  sets it as current, records it in Recent and tunes it immediately in fullscreen.
  CH+/CH− walk the visible list and switch the stream. Leaving fullscreen stops playback
  and returns to the list.
* While a channel is playing fullscreen, OK opens the in-player channel browser on the
  left. The video keeps playing behind it. ▲/▼ move inside the visible list, ▶/◀ move
  between categories and channels, OK tunes the highlighted channel and closes the
  panel, and Back closes the panel without interrupting playback.
* Search opens the on-screen keyboard, filters live while typing, and moves focus into
  the results on "تم". Back closes the keyboard before it leaves the screen.
* Adding a playlist asks for a name, then a URL, validates the URL and reopens the
  keyboard with the previous text on error, so nothing typed is lost. The card then shows
  "جاري التحميل…" until the download and parse finish.
* Settings rows cycle their value with OK; the font-size level applies immediately to
  the whole interface through `data-font-level` on `<html>` and is persisted.

## Data, playlists and storage (Phase 4)

**Storage layout** — `services/storage.js` owns these versioned keys:

```
rawa.tv.v1.settings
rawa.tv.v1.playlists
rawa.tv.v1.channels
rawa.tv.v1.favorites
rawa.tv.v1.recent
```

Each value is a JSON envelope `{ "v": 1, "data": ... }`. Reads never throw: corrupt JSON,
an invalid shape, an unsupported schema version or a failed migration falls back to
empty defaults, logs a warning and shows a toast instead of crashing. Unreadable values
are ignored section by section, so one bad key does not take the others down.

Writes are reported on the event bus (`storage:error`), which `app.js` turns into a
visible Arabic error toast. If the channels section hits the `localStorage` quota, the
service retries once without the optional per-channel attributes; if that still fails
the save is reported, not swallowed.

**Boot order** (`js/app.js`): load storage → apply settings → wire persistence and
error reporting → start network listeners → recover interrupted playlists → offer the
built-in playlist (first run, or when nothing is stored) → register remote keys → init focus
manager → init sidebar/router → tune the last watched channel (or the first channel on a
fresh install) straight into fullscreen; Home is only the fallback when there are no
channels at all and remains reachable from the sidebar. Every state mutation (favourites,
recent, settings, playlist changes, channel refresh) is persisted by event listeners in
`app.js`; screens still read only from `js/core/state.js`.

**Playlist pipeline**:

1. `playlist-service.js` calls `network.fetchText()` with a 20-second timeout. Offline,
   timeout, HTTP, blocked (401/403/451), invalid-URL and network failures are classified
   and mapped to Arabic messages.
2. `m3u-parser.js` parses the text in batches (at most 400 lines / 12 ms per tick,
   yielding with `setTimeout(0)` — no Web Workers on this TV). The loader shows the
   determinate progress bar while parsing.
3. Parsed channels get stable ids derived from `playlistId + stream URL`, so favourites
   and recent entries survive a playlist refresh. Duplicate stream URLs inside one
   playlist are kept once and counted separately; malformed entries are skipped and
   counted.
   The bundled `builtin://iptv-master` playlist skips download/parse (its channels are
   already parsed in `js/data/builtin-playlist.js`). A desktop-imported file gets a
   `local://` URL and is parsed from the file text; its text is cached for Refresh only
   for the current session, so after a reload the channels stay but the file has to be
   imported again to refresh it.
4. State is updated in one call: channels, categories, playlist status/count/skipped,
   and any favourite/recent entries whose channel disappeared are pruned. The previous
   channels are kept when a refresh fails, so the viewer can still watch what worked.
5. Only one download/parse runs at a time; other refresh requests are queued. Deleting a
   playlist cancels its queued or in-flight job.

On boot, a playlist left in `loading`/`pending` status by a crash becomes `failed` with
"توقفت عملية تحميل قائمة التشغيل قبل اكتمالها" and its previously loaded channels are
kept. Channels are never deleted just because the playlists record is corrupt.

**Categories** are computed from channel `group-title` / `#EXTGRP` values in
`core/state.js`, with "الكل" and "المفضلة" added by the category list component. **Search**
folds Arabic diacritics and alef/hamza forms and ranks name prefix, name contains, then
category contains. **Favourites** and **recent** are persisted id lists; recent is capped
at 30 and cleared from its screen.

## Playback (Phase 5)

**AVPlay lifecycle** — `services/player.js` is the only code that talks to
`webapis.avplay`:

1. `open(url)` releases the previous instance first (`stop()` then `close()`), creates
   the new one, attaches a per-stream listener and sets the display rectangle. The
   `<object type="application/avplayer">` style and `setDisplayRect()` coordinates are
   updated together. AVPlay always receives 1920×1080 virtual coordinates, even when
   the viewport differs.
2. `prepareAsync()` runs with a 20-second timeout. Each request has a session token, so
   callbacks from a stream that was stopped, replaced or timed out are ignored even
   though AVPlay cannot cancel preparation.
3. `play()`, `pause()` and `resume()` map directly to the AVPlay state machine.
   `setDisplayRect` is called with the Live TV preview frame's content rectangle in
   preview mode and with `0, 0, 1920, 1080` in fullscreen; changing area during
   playback updates both the object geometry and AVPlay.
4. Buffering, progress, error, error-message, event (including HTTP error codes) and
   completion callbacks are handled. A completed stream shows "انتهى البث".

**Channel list and fullscreen**

* The Live TV screen is just categories plus the channel list. Selecting a channel
  starts it straight in fullscreen; there is no preview/mini-player stage.
* Fullscreen keys: OK toggles the in-player channel browser, Info toggles the info bar.
  With the browser closed, ▲/▼ and CH+/CH− switch channels; with it open, ▲/▼/◀/▶ move
  inside the list, OK tunes the highlighted item, and CH+/CH− switch channels and close
  the browser. Play/Pause toggles playback, Stop stops playback, and Back closes the
  browser if open or otherwise exits fullscreen, stops playback and reveals the main
  channel list. The info bar auto-hides after the Settings delay, except for
  reconnect/error messages, which stay until resolved.
* Channel switching stops and closes the old stream before opening the next one. The
  history of channel switches keeps the current display mode.
* Leaving Live TV stops playback and closes the AVPlay instance. A playlist refresh
  that removes the current channel also stops playback.

**Reconnect and errors**

* Retryable failures (connection failures and prepare timeouts) use the
  `reconnectAttempts` setting (1–5, default 3) with exponential backoff: 1 s, 2 s, 4 s,
  then at most 8 s. Every retry releases and closes the old instance before reopening.
  Eight seconds of uninterrupted playback resets the retry budget.
* While the browser reports offline, the player keeps the message
  "انقطع الاتصال بالإنترنت، جارٍ إعادة المحاولة…" visible and reconnects immediately when
  the online event arrives. The generic reconnect panel shows the attempt count.
* Unsupported files/formats, missing channels, invalid URIs, timeouts, connection
  failures and generic player errors map to the Arabic messages in Section 10. Preview
  failures also show a toast; fullscreen failures use a centred panel with the retry /
  channel-switch hint. In fullscreen, OK retries a failed channel and ▲/▼ switches
  away.
* An unsupported URL scheme (anything other than `http`/`https`) fails before AVPlay is
  called with "هذه القناة بصيغة غير مدعومة على هذا التلفاز".

**Startup**

Boot always behaves like a satellite receiver: it opens Live TV and tunes the last
watched channel immediately, or the first channel in the list on a fresh install. Only
when there is no channel at all does it fall back to Home. (The old "resume last channel"
setting was removed because this is now the only startup behaviour.)

**Samsung integration details**

* `$WEBAPIS/webapis/webapis.js` is loaded in `index.html`; on a desktop browser this
  path 404s harmlessly and `browser-player.js` takes over.
* Remote registration uses `tizen.tvinputdevice.registerKeyBatch()` when available
  (2016+ models) and falls back to one `registerKey()` per key. Registered keys:
  MediaPlay, MediaPause, MediaPlayPause, MediaStop, ChannelUp, ChannelDown, Info.
  Key mapping was corrected: 10233 is MediaTrackNext, not Info; Info is 457.
  The long-press Exit key is deliberately neither registered nor intercepted;
  Samsung requires the system to terminate the app on that gesture, while the normal
  Back key (10009) drives the app's Back sequence.
* `config.xml` already declares the internet, `tv.inputdevice` and `avplay` privileges;
  no extra privilege was needed for Phase 5.

**Not yet confirmed on hardware:** actual AVPlay video rendering, HLS and codec
support, and remote key registration on the target firmware are Phase 6 checks. The
wrapper follows the documented Samsung AVPlay state rules and was verified in Chromium
against a mock implementing the documented API.

## Screens

Rendered at the target 1920×1080 from the Phase 3/4 builds. Since these screenshots the
Playlists/Home status areas show real playlist state and the Live TV preview area is now
an AVPlay surface with a live player status instead of the Phase 3 placeholder notice.

| Screen | Screenshot |
|---|---|
| Home | [home.png](docs/screenshots/home.png) |
| Live TV | [live-tv.png](docs/screenshots/live-tv.png) |
| Favourites | [favorites.png](docs/screenshots/favorites.png) |
| Recent | [recent.png](docs/screenshots/recent.png) |
| Playlists | [playlists.png](docs/screenshots/playlists.png) |
| Playlist actions dialog | [dialog-actions.png](docs/screenshots/dialog-actions.png) |
| Search (keyboard open) | [search-keyboard.png](docs/screenshots/search-keyboard.png) |
| Settings | [settings.png](docs/screenshots/settings.png) |

## Run it during development

The app is plain HTML/CSS/JS, so any static server rooted at this folder works:

```powershell
# from this folder
npx serve .          # or: python -m http.server 8000
```

Then open `http://localhost:8000` in a desktop browser. Arrow keys, Enter (OK) and
Escape/Backspace (Back) emulate the TV remote; printable keys type into the on-screen
keyboard, which makes URL entry bearable while developing. On the Playlists screen the
**استيراد ملف M3U** button (desktop only) opens a normal file dialog, so a local playlist
can be tested without serving it over HTTP or dealing with CORS.

On a desktop browser `webapis.avplay` does not exist, so selecting a channel plays
through the browser fallback: HLS (`.m3u8`) uses hls.js when the browser supports
MediaSource (Chrome, Edge, Firefox, and modern Safari), with native HLS as the fallback
for browsers without it; other URLs use the `<video>` element directly.
hls.js 1.7.5 is included at `js/vendor/hls.min.js` and is loaded only on demand, so the
TV build still uses AVPlay and never parses the modern browser bundle. Stream servers
must allow CORS for hls.js, just as they must for any browser player. The Play/Pause/Stop
remote commands and channel switching also work in this mode, so the whole UI can be
tested on a computer.

In fullscreen the player now captures mouse/touch input instead of letting clicks pass
through to the Home/Live TV UI behind the video. Moving the mouse or clicking the video
reveals the information bar, which in the browser fallback also contains
**قائمة القنوات**, **إيقاف مؤقت / تشغيل**, **كتم الصوت / تشغيل الصوت** and
**الخروج من ملء الشاشة** buttons; the bar still auto-hides after the delay configured
in Settings. **قائمة القنوات** opens the same left-side channel browser used by OK on
the remote, with the video still running behind it.

Because the app now tunes a channel by itself on launch, Chrome's autoplay policy blocks
the first unmuted play. The browser fallback retries muted so the channel still opens,
shows a toast explaining why, and the control bar offers **تشغيل الصوت** to turn the
sound on with one click. On the TV, AVPlay has no such restriction.

To test a playlist download, add a URL served over HTTP/HTTPS. For a local fixture,
serve an `.m3u` file from the same static server. A cross-origin playlist server must
allow CORS; a request blocked by CORS is reported as a download failure, not a crash.
HTTPS is recommended on the TV; plain HTTP playlist URLs depend on the TV firmware
allowing cleartext requests.

The bundled snapshot is filtered from `IPTV-master/playlist.m3u8` to the Arabic and Iraqi
group-title values listed above, then the 15-channel beIN Sports group is added. The
same beIN entries are available as a normal M3U file at
`playlists/bein-sports.m3u` (playlist id `pl-builtin-iptv-master` when bundled). To
change the bundled set, regenerate `js/data/builtin-playlist.js` with
`services/m3u-parser.js`, keep the same playlist id (`pl-builtin-iptv-master`) so channel
ids and favourites stay stable, and bump its `revision` so installed apps refresh their
stored copy automatically.

## Install on the TV

Requires Tizen Studio with the TV extension, Developer Mode on the TV, and a Samsung
author certificate. The step-by-step build/install guide is written in Phase 7
(`docs/INSTALL.md`); the feasibility details and confirmation of the TV platform are
in [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).

## Layout

```
config.xml            Tizen widget manifest (id, version, privileges, icon)
index.html            Single entry point, dir=rtl, loads CSS + JS in order
icon.png              512×512 app icon
css/                  tokens -> base -> layout -> components -> screens
js/core/              events, dom, state, focus-manager, remote-keys, router
js/services/          logger, storage, network, m3u-parser, playlist-service, player
js/components/        sidebar, channel-list, category-list, player-overlay,
                      dialog, toast, loader, on-screen-keyboard
js/screens/           the seven screens, registered with the router
js/i18n/ar.js         every user-facing Arabic string + timestamp formatting
js/data/              bundled built-in playlist snapshot (IPTV Master)
playlists/            standalone playlists (bein-sports.m3u)
assets/fonts/         bundled Noto Sans Arabic (Arabic subset, 3 weights)
docs/                 compatibility notes
```

`js/core/dom.js` is the one structural addition to Section 3: a ~90-line helper for
creating elements, focusable buttons and rows, and the full-height screen switch. It
exists so seven screens do not each carry the same element plumbing and so every
focusable gets the same `data-focusable` / `tabindex` treatment.

`config.xml` declares only the privileges actually used (internet, TV input device,
AVPlay). Storage is `localStorage`, so no filesystem privilege is requested.

## Platform constraints that shaped the code

Confirmed against the device in Phase 1: Tizen 4.0 web engine, no CSS Grid, no flex
`gap`, no `:focus-visible`, no logical CSS properties, no Web Workers, one AVPlay
instance at a time. The code therefore uses Flexbox + margins, `data-focusable`
geometry-based navigation, ES5 JavaScript (no `class`, `Map`, `Set`, `async/await`,
arrow functions or template literals), and `localStorage` for persistence.
Details and confidence levels: [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).

Two consequences worth knowing:

* **Channel list virtualisation.** Only the rows around the viewport exist in the DOM,
  so a 10 000-channel playlist costs the same as a 10-channel one. The window
  re-centres as focus approaches its edge, which keeps every arrow press responsive.
* **Fixed row pitch.** `--channel-item-height` / `--channel-row-pitch` in
  `css/tokens.css` must match `DEFAULT_PITCH` in `js/components/channel-list.js`; the
  spacers that stand in for unrendered rows are computed from it.

## Remote keys

Arrows move focus (RTL-aware: Left moves forward), OK activates, Back closes the
keyboard, then a dialog, then leaves fullscreen, then returns to the previous screen,
and finally asks before exiting the app. In fullscreen, ▲/▼ switch channels, OK/Info
toggle the info bar, and Play/Pause toggles playback. CH+/CH− switch channels on Live
TV. Play/Pause/Stop/Info are mapped to the AVPlay player. Media and channel keys are
registered through `tizen.tvinputdevice`; arrow/OK/Back fall back to normal `keydown`
events.

## Checks performed

### Phase 5

* Static: every JavaScript file passes `node --check`. `$WEBAPIS/webapis/webapis.js` is a
  runtime path on Tizen and absent on desktop development machines by design;
  `js/vendor/hls.min.js` is loaded on demand only when the browser fallback needs HLS.
* An earlier Phase 5 headless-Chromium suite with a mock `webapis.avplay` (before the
  satellite-style list redesign) covered: remote key registration and key-code mapping,
  AVPlay open/prepare/play, fullscreen and preview display-rect geometry, pause/resume,
  reconnects with count/limit and backoff, network-offline recovery and unsupported-format
  errors. The redesigned flow always starts fullscreen, so those old preview-specific
  expectations no longer describe the current UI.
* The mocked AVPlay record verifies the call order: `stop` + `close` of the old stream
  before `open`, then listener, display rect, `prepareAsync`, and `play`.
* Desktop fallback smoke test in headless Chrome: fresh boot tunes the first channel
  straight into fullscreen; because unmuted autoplay is blocked, playback retries muted,
  the warning toast appears and the **تشغيل الصوت** button unmutes it. Leaving fullscreen
  stops playback and returns to the two-column channel list; clicking a channel row tunes
  it directly in fullscreen with no preview step. Pause/resume, mute/unmute, channel
  switching, the hls.js 1.7.5 path, and the click-capturing fullscreen layer were all
  exercised. Opening the in-player channel browser with OK and with the on-screen
  **قائمة القنوات** button was also checked: the 780px left panel shows categories and
  the virtualised channel list, the video keeps advancing behind it, arrow keys move
  inside the panel, OK on a row switches channels and closes the panel, and Escape
  closes the panel while the same channel keeps playing. A mocked `webapis.avplay` still
  keeps the native player selected.
* Phase 6 is where the same flows are repeated on the UA43N5300; actual rendering,
  codecs, HLS variants and firmware-specific remote behaviour cannot be verified in
  Chromium.

### Phase 4

* 75 Node assertions covering the M3U parser (attributes, names with commas, `#EXTGRP`,
  malformed entries, duplicates, stable ids, empty input, 6 000-channel chunked parse,
  progress, cancellation), storage (round-trip, corrupt JSON, newer schema, shape
  validation, quota retry, failure event, clear), logger masking, network
  classification (success, HTTP, blocked, timeout, network, invalid URL, offline) and
  the playlist service (add, ready/failed statuses, empty playlist, favourites/recent
  pruning, rename/delete, stale-download recovery).
* 65 headless-Chromium assertions against the real page: clean boot from empty storage,
  playlist add/download/parse through the real services, category and channel counts,
  Live TV rendering, Arabic search, favourites/recent/settings persistence across a
  reload, live `loading → ready` updates on the Playlists and Home status areas with
  focus preserved, rendered Arabic
  error text for a 404 and an empty playlist, an 8 000-channel playlist parsed and
  persisted without blocking the event loop, deletion, and boot recovery after corrupt
  playlist storage.
* Static audit: every local script referenced by `index.html` exists, every statically
  used `t()` key is defined, no `js/sample` reference remains, and all JavaScript files
  pass `node --check`.
