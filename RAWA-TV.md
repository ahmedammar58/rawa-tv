# RAWA TV — Project Specification & Build Instructions

> This file is the single source of truth for building RAWA TV.
> Read it in full before doing anything. Follow it section by section.
> It contains instructions only — no code. Write code only when a phase asks for it.

---

## 0. How to Use This File

1. Start with **Section 12 (First Task)**. Write no code until the feasibility report is approved.
2. Build strictly in the order of **Section 11 (Phases)**. One phase per response, then stop and wait.
3. When a rule here conflicts with "modern best practice", this file wins — the target TV is old.
4. If something here cannot be done on the target TV, say so explicitly and propose an alternative. Never silently drop or fake a feature.

---

## 1. Role

Act as a senior Samsung Tizen TV developer with strong experience in IPTV/media streaming and TV UX design.
The output is a **Tizen TV Web Application (.wgt)** — not a website, not a mobile app, not an Android APK.

---

## 2. Target Device (Top Priority)

| Item | Value |
|---|---|
| Model | Samsung UA43N5300 (5 Series) |
| Year | 2018 |
| Firmware | T-KTSNUBAC-1360.0 |
| Platform | Samsung Tizen (exact version to be confirmed in Phase 1) |
| Resolution | 1920 × 1080 |
| Input | Standard Samsung remote only (no mouse, no keyboard) |
| Install method | Tizen Developer Mode, signed .wgt |
| Dev tooling | Tizen extension for VS Code + Tizen Studio CLI / Certificate Manager |

**Compatibility rules**
- Never assume desktop Chrome features exist on this TV's web engine.
- Every Tizen API, JavaScript syntax feature and CSS property must be confirmed as supported on this Tizen version before use.
- If support cannot be confirmed, state the uncertainty. Do not invent compatibility claims.
- If in doubt about modern JS syntax, prefer conservative syntax that older engines support.

---

## 3. Project Structure

Below is the required folder layout and the responsibility of each file. Keep this structure unless Phase 1 finds a concrete reason to change it (and explain the reason).

```
rawa-tv/
├── config.xml
├── index.html
├── icon.png
├── README.md
├── docs/
│   ├── COMPATIBILITY.md
│   ├── INSTALL.md
│   └── TROUBLESHOOTING.md
├── assets/
│   ├── fonts/
│   ├── images/
│   └── icons/
├── css/
│   ├── tokens.css
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   └── screens.css
└── js/
    ├── app.js
    ├── core/
    │   ├── router.js
    │   ├── focus-manager.js
    │   ├── remote-keys.js
    │   ├── state.js
    │   └── events.js
    ├── services/
    │   ├── storage.js
    │   ├── playlist-service.js
    │   ├── m3u-parser.js
    │   ├── player.js
    │   ├── network.js
    │   └── logger.js
    ├── screens/
    │   ├── home.js
    │   ├── live-tv.js
    │   ├── favorites.js
    │   ├── recent.js
    │   ├── playlists.js
    │   ├── search.js
    │   └── settings.js
    ├── components/
    │   ├── sidebar.js
    │   ├── channel-list.js
    │   ├── category-list.js
    │   ├── player-overlay.js
    │   ├── dialog.js
    │   ├── toast.js
    │   ├── loader.js
    │   └── on-screen-keyboard.js
    └── i18n/
        └── ar.js
```

### 3.1 Root files

| File | Responsibility |
|---|---|
| `config.xml` | Tizen app manifest: app ID, package ID, name "RAWA TV", required version, TV profile, privileges (internet, AVPlay / tv.inputdevice as needed), access origins, icon. Only declare privileges actually used. |
| `index.html` | Single HTML entry point. Sets `dir="rtl"` and `lang="ar"`. Loads CSS and JS in correct order. Contains only the app shell (sidebar container, screen container, player container, overlay layer). |
| `icon.png` | App icon at the size required by Tizen TV. |
| `README.md` | Short overview: what the app is, how to build, how to install. Links to `docs/`. |

### 3.2 `docs/`

| File | Responsibility |
|---|---|
| `COMPATIBILITY.md` | Output of Phase 1: confirmed Tizen version, supported JS/CSS level, AVPlay capabilities and limits, known hardware limits. Each claim marked as *confirmed* or *uncertain*. |
| `INSTALL.md` | Step-by-step: enable Developer Mode on TV, set PC IP, create Samsung certificate, build .wgt, connect and install, run. |
| `TROUBLESHOOTING.md` | Common failures (install refused, certificate mismatch, black screen, stream won't play, playlist won't load) and their fixes. |

### 3.3 `css/`

| File | Responsibility |
|---|---|
| `tokens.css` | All design tokens as CSS variables: colors, font sizes, spacing scale, radius, focus ring. No other file hardcodes colors or sizes. |
| `base.css` | Font loading, RTL defaults, reset, body background, text rendering. |
| `layout.css` | App shell grid: sidebar, content area, player area, overlay layer. |
| `components.css` | Styles for list items, buttons, dialogs, toasts, loader, keyboard, focus state. |
| `screens.css` | Screen-specific adjustments only. |

### 3.4 `js/core/`

| File | Responsibility |
|---|---|
| `app.js` (in `js/`) | Entry point. Boot order: load storage → load settings → register remote keys → init focus manager → init router → open Home. Shows loader until ready. |
| `router.js` | Switches between screens. Keeps a history stack so Back always returns to the previous screen. Calls each screen's enter/leave hooks. |
| `focus-manager.js` | The heart of remote navigation. Tracks the focused element, moves focus on arrow keys inside defined focus zones (sidebar, category list, channel list, player controls, dialog). Defines how focus moves between zones. Guarantees focus is never lost or hidden. |
| `remote-keys.js` | Registers Samsung remote keys with the TV input device API and maps raw key codes to app actions (UP, DOWN, LEFT, RIGHT, OK, BACK, PLAY, PAUSE, PLAY_PAUSE, STOP, CH_UP, CH_DOWN). Remember RTL: visual left/right must feel natural in an RTL layout. |
| `state.js` | Central in-memory state: playlists, channels, categories, favorites, recent, current channel, settings. Screens read from here, never from storage directly. |
| `events.js` | Simple publish/subscribe so modules communicate without tight coupling (e.g. "playlist loaded", "channel changed", "network lost"). |

### 3.5 `js/services/`

| File | Responsibility |
|---|---|
| `storage.js` | Only module that touches persistent storage (localStorage or the Tizen-supported equivalent confirmed in Phase 1). Versioned keys, safe read with fallback if data is corrupted. |
| `playlist-service.js` | Add / rename / refresh / delete playlists. Downloads M3U via `network.js`, passes text to parser, stores results, reports status (loading / ready / failed + reason). |
| `m3u-parser.js` | Parses M3U/M3U8 text. Extracts per channel: name, stream URL, group-title, tvg-logo, tvg-id, other attributes. Skips malformed entries and counts them. Must parse large files in chunks so the UI never freezes. |
| `player.js` | Wraps Samsung AVPlay: open, prepare (async), play, pause, resume, stop, close, set display area (mini / fullscreen), listen to buffering/error/completion events, reconnect with limited retries and backoff. Must fully release the player before opening a new stream. |
| `network.js` | Fetch with timeout, online/offline detection, user-friendly error classification (timeout, unreachable, HTTP error, blocked). |
| `logger.js` | Debug logging that can be switched off. Must mask playlist URLs and any credentials before logging. |

### 3.6 `js/screens/`

Each screen module has: enter (build/refresh view), leave (cleanup), and a definition of its focus zones and initial focus.

| Screen | Arabic title | Content |
|---|---|---|
| `home.js` | الرئيسية | Logo + name, last watched channel (OK = resume), favorites row, recent row, categories, playlist status. |
| `live-tv.js` | البث المباشر | Three columns (RTL: rightmost first): categories → channel list → player preview. OK on a channel plays it in preview; OK again = fullscreen. |
| `favorites.js` | المفضلة | List of favorite channels, play or remove. |
| `recent.js` | آخر المشاهدات | Last N watched channels, newest first. |
| `playlists.js` | قوائم التشغيل | List of playlists with status; actions: add, rename, refresh, delete. Add uses the on-screen keyboard for name and URL. |
| `search.js` | البحث | On-screen keyboard (Arabic + English) + live results list. |
| `settings.js` | الإعدادات | App info/version, playlists shortcut, playback prefs, interface prefs, clear cache, reset to defaults (with confirmation). |

### 3.7 `js/components/`

| Component | Responsibility |
|---|---|
| `sidebar.js` | Main navigation, 7 items, always reachable from any screen. |
| `channel-list.js` | Virtualized list: renders only visible rows + small buffer so thousands of channels stay fast. Shows logo (lazy loaded, with fallback), name, category, favorite mark, playing mark. |
| `category-list.js` | Category list with channel counts; includes "الكل" and "المفضلة". |
| `player-overlay.js` | Fullscreen info bar: channel name, number, status. Auto-hides. CH+/CH− and up/down switch channels. |
| `dialog.js` | Confirmation/info dialogs that trap focus until closed. |
| `toast.js` | Short non-blocking messages. |
| `loader.js` | Loading indicator for app boot, playlist loading, stream buffering. |
| `on-screen-keyboard.js` | Remote-friendly keyboard with Arabic, English, numbers and URL symbols (`: / . - _ ? = &`). Needed because TV text input is unreliable. |

### 3.8 `js/i18n/ar.js`

All user-facing Arabic strings in one place (labels, buttons, errors, empty states, help). No Arabic text hardcoded inside screens or components.

---

## 4. Data Model (describe, don't hardcode)

**Playlist**: id, name, url, last updated time, status (loading / ready / failed), channel count, skipped-entry count, error reason.

**Channel**: id (stable, derived from playlist + URL), playlist id, name, stream URL, group/category, logo URL, extra attributes.

**Favorites**: list of channel ids.
**Recent**: list of channel ids with last-watched time, capped (e.g. 30).
**Settings**: last channel, auto-play last channel on start (on/off), overlay hide delay, font size level, reconnect attempts.

Storage must keep a schema version so future changes can migrate old data instead of breaking it.

---

## 5. Features & Behavior

- No accounts, no subscription, no ads, no analytics, no tracking.
- All data stored locally only. Playlist URLs are never sent anywhere except to fetch the playlist itself, and never logged in clear.
- Playback via AVPlay, mainly HLS (.m3u8). Do not claim every format/codec works — document what was actually verified.
- One broken channel or playlist must never crash or freeze the app.
- On app start: optionally resume last channel (setting).

---

## 6. Language & RTL

- Entire UI in Arabic, full RTL — including menus, errors, empty states, dialogs, loaders, help text.
- Code, variable names, file names and comments in English.
- Mixed Arabic/English channel names must render correctly (bidi).

---

## 7. UI/UX — Designed for Older Users on a Couch

**Principles**: clarity and speed over decoration. Understandable at a glance by someone with little smart-TV experience. Predictable and identical behavior across screens.

**Palette (starting values — change only with a clear usability reason)**

| Token | Value |
|---|---|
| Background | #101114 |
| Surface | #191B20 |
| Elevated surface | #22252B |
| Primary text | #F4F4F2 |
| Secondary text | #B8BBC2 |
| Accent (focus & key actions only) | #D5A84B |

**Typography**: clear Arabic font suitable for TV, large sizes readable from several meters, no thin or condensed weights. Never rely on color alone to convey meaning.

**Layout**: generous spacing, large targets, a modest number of items per screen, lists over card piles, text labels next to any unfamiliar icon.

**Strictly avoid**: gradients, neon, glow, glassmorphism, blur / backdrop-filter, heavy shadows, oversized headings, decorative shapes, continuous or unnecessary animation.

**Validation before finishing any screen**
1. Readable from several meters?
2. Focused item unmistakable?
3. Main task done in minimal presses?
4. Anything on screen that isn't needed?

---

## 8. Remote Navigation (Critical)

- Every interactive element reachable with arrows + OK.
- Focus always visible (strong accent outline/background, not color shift alone).
- Focus never hidden behind overlays; dialogs trap focus until closed.
- Back: closes dialog → exits fullscreen → returns to previous screen → on Home, asks before exiting the app.
- Fullscreen: Up/Down or CH+/CH− switch channels; OK shows overlay; Play/Pause works.
- Left/Right must feel natural in RTL (moving "forward" in reading direction).
- Key response must be immediate — no visible lag on press.

---

## 9. Performance

- Plain HTML5 / CSS3 / JavaScript + Tizen APIs + AVPlay. No React, Vue, Angular or heavy libraries.
- Fast startup, low memory, minimal DOM.
- Virtualized lists for channels; lazy-load logos.
- Chunked parsing of large playlists with progress shown.
- Clean up listeners, timers and the player when leaving screens — no leaks.

---

## 10. Error Messages (Arabic)

Every error is shown in Arabic, with a suggested action where possible. Required cases:

| Case | Example message |
|---|---|
| Invalid playlist URL | الرابط غير صالح، تأكد من كتابته بشكل صحيح |
| Playlist download failed | تعذّر تحميل قائمة التشغيل، تحقق من الرابط أو الاتصال |
| Empty playlist | قائمة التشغيل لا تحتوي على قنوات |
| Unsupported stream | هذه القناة بصيغة غير مدعومة على هذا التلفاز |
| Network lost | انقطع الاتصال بالإنترنت، جارٍ إعادة المحاولة… |
| Timeout | استغرق الاتصال وقتًا طويلًا، حاول مرة أخرى |
| Channel unavailable | القناة غير متاحة حاليًا |
| Player failed to start | تعذّر تشغيل القناة |

---

## 11. Phases

Do one phase per response, then stop and wait for approval.

| # | Phase | Deliverable |
|---|---|---|
| 1 | Technical feasibility | `docs/COMPATIBILITY.md` content (see Section 12) |
| 2 | Foundation | `config.xml`, `index.html`, CSS tokens/base/layout, `core/` modules, working focus navigation on placeholder screens |
| 3 | Arabic UI | All screens and components with realistic sample data |
| 4 | IPTV engine | Storage, network, parser, playlist service, categories, favorites, recent, search |
| 5 | Samsung integration | AVPlay player, remote key registration, fullscreen, channel switching, reconnect |
| 6 | Testing on real TV | Checklist below; I run it on the TV and report back results |
| 7 | Packaging | Certificate steps, .wgt build, `INSTALL.md`, `TROUBLESHOOTING.md` |

**Phase 6 test checklist**
- App boots and shows Home quickly
- Every screen fully navigable by remote, Back works everywhere
- Small and very large playlists load without freezing
- Malformed playlist doesn't crash
- HLS channels play; switching channels repeatedly doesn't leak or freeze
- Unplugging network → clear message → recovery when back
- Arabic and mixed text renders correctly
- Data persists after app restart

---

## 12. First Task

**Write no code yet.** Deliver a feasibility assessment containing:

1. The Tizen version on this TV and its capabilities — with a confidence level for each claim.
2. Required tools and SDK versions (VS Code Tizen extension, Tizen Studio components, certificates).
3. What AVPlay supports on this device and where it falls short.
4. Signing and Developer Mode installation requirements.
5. Main hardware/engine limitations (JS level, CSS support, memory).
6. Any changes you recommend to the structure in Section 3, with reasons.
7. Known risks (HTTP streams, CORS on playlist fetch, unsupported codecs) and how the app will handle them.

Then wait for approval before writing any files.

---

## 13. Strict Rules

1. Never output the whole app at once.
2. Never invent Tizen APIs or compatibility claims.
3. No placeholders or fake features in the final version.
4. Never swallow errors silently.
5. Don't modify working components without a stated reason.
6. Keep code modular, readable, and commented in English.
7. When something can't be done reliably on this TV: explain the limitation and propose an alternative.

---

**Final goal**: a stable, comfortable, fully Arabic IPTV app that installs on the Samsung UA43N5300 via Developer Mode and feels like a mature TV product — its quality coming from clarity, consistency and usability, not visual effects.
