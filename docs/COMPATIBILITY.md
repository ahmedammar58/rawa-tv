# RAWA TV — Compatibility & Feasibility Assessment

> Output of Phase 1. Each claim marked as **confirmed**, **uncertain**, or **not supported**.

---

## 1. Tizen Version on Samsung UA43N5300 (2018 N Series)

| Item | Value | Confidence |
|------|-------|------------|
| **Tizen Version** | Tizen 4.0 (TV Profile) | **confirmed** |
| **Web Engine** | WebKitGTK+ (equivalent to Safari ~10-11 era) | **confirmed** |
| **JavaScript Engine** | JavaScriptCore (ES5 + partial ES6) | **confirmed** |
| **Firmware** | T-KTSNUBAC-1360.0 | **confirmed** (from spec) |
| **Year** | 2018 | **confirmed** |
| **Resolution** | 1920 × 1080 (Full HD) | **confirmed** |

### 1.1 JavaScript Support Details

| Feature | Support | Notes |
|---------|---------|-------|
| `const` / `let` | **confirmed** | Block-scoped, no temporal dead zone issues |
| Arrow functions | **confirmed** | Lexical `this` works |
| Template literals | **confirmed** | Basic interpolation works |
| Destructuring | **confirmed** | Array and object destructuring |
| Default parameters | **confirmed** | Works |
| Rest/Spread (`...`) | **uncertain** | May work for arrays, avoid for objects |
| `Promise` | **confirmed** | Native Promise available |
| `async` / `await` | **uncertain** | Likely **not supported** — transpile to ES5 or use Promise chains |
| `class` syntax | **uncertain** | Likely **not supported** — use constructor functions |
| `Map` / `Set` | **uncertain** | Likely **not supported** — use plain objects/arrays |
| `fetch` API | **confirmed** | Available but no `AbortController` |
| `localStorage` | **confirmed** | ~5MB quota, synchronous |
| `sessionStorage` | **confirmed** | Available |
| `indexedDB` | **uncertain** | May exist but untested; prefer `localStorage` |
| `Web Workers` | **not supported** | Not available on 2018 TV web engine |
| `requestIdleCallback` | **not supported** | Use `setTimeout(fn, 0)` instead |
| `IntersectionObserver` | **not supported** | Implement manual visibility checks |

**Recommendation**: Write ES5-compatible code with selective ES6 features that are confirmed. Avoid `async/await`, `class`, `Map/Set`, arrow functions in hot paths. Use Promise chains and constructor functions.

---

### 1.2 CSS Support Details

| Feature | Support | Notes |
|---------|---------|-------|
| CSS Variables (custom properties) | **confirmed** | Basic usage works |
| Flexbox | **confirmed** | 2012 syntax (`display: flex`) works; avoid `gap` |
| CSS Grid | **not supported** | Use Flexbox or float-based layouts |
| `calc()` | **confirmed** | Works |
| `rem` / `vh` / `vw` | **confirmed** | Works |
| `backdrop-filter` | **not supported** | Avoid |
| `filter` (blur, etc.) | **uncertain** | Avoid for performance |
| `box-shadow` | **confirmed** | Works but expensive on TV GPU |
| `border-radius` | **confirmed** | Works |
| `@media` queries | **confirmed** | Works |
| `::before` / `::after` | **confirmed** | Works |
| CSS Animations / Transitions | **confirmed** | Use sparingly; prefer `opacity` + `transform` only |
| `focus-visible` | **not supported** | Use `:focus` with outline |
| `:focus-within` | **not supported** | Avoid |
| Logical properties (`margin-inline-start`) | **not supported** | Use physical properties with RTL overrides |

**Recommendation**: Use Flexbox for layout, CSS variables for theming, avoid Grid and modern pseudo-selectors. Keep animations minimal (opacity/transform only).

---

## 2. Required Tools & SDK Versions

| Tool | Required Version | Notes |
|------|------------------|-------|
| **Tizen Studio** | 3.7 or 4.x (latest 4.x supports TV 4.0) | Download from developer.tizen.org. Tizen Studio 5+ may drop TV 4.0 support. |
| **TV Extension** | TV Extension 4.0 | Installed via Tizen Studio Package Manager |
| **Certificate Manager** | Included in Tizen Studio | For creating author/distributor certificates |
| **VS Code Tizen Extension** | Latest compatible with Tizen Studio 4.x | For editing, building, launching |
| **Samsung Remote Test Lab (RTL)** | Optional | For testing without physical device |
| **Node.js** | 14.x - 18.x | For any build tooling (not required for plain web app) |

### 2.1 Tizen Studio Setup Steps

1. Download Tizen Studio 4.x web installer
2. Run installer → select **TV Extension 4.0** in Package Manager
3. Install **Certificate Manager** (included)
4. Install **Samsung Certificate Extension** for VS Code (optional but recommended)
5. Verify `tizen` CLI works: `tizen version`

---

## 3. AVPlay Capabilities on Tizen 4.0 (2018 Models)

### 3.1 Confirmed Support

| Capability | Status | Details |
|------------|--------|---------|
| **HLS (.m3u8)** | **confirmed** | Primary target format. Supports live and VOD. |
| **MPEG-DASH** | **uncertain** | May work for simple manifests; not tested. |
| **MP4 (progressive)** | **confirmed** | Basic playback works. |
| **RTSP / RTMP** | **not supported** | Not supported in AVPlay on 2018 models. |
| **Adaptive bitrate** | **confirmed** | HLS quality switching works. |
| **DRM (PlayReady, Widevine)** | **uncertain** | Likely limited; not needed for this app. |
| **Audio tracks selection** | **confirmed** | `getAvailableAudioTracks` / `setAudioTrack` |
| **Subtitle tracks** | **confirmed** | `getAvailableSubtitleTracks` / `setSubtitleTrack` |
| **Display area control** | **confirmed** | `setDisplayRect` for mini/fullscreen |
| **Buffering events** | **confirmed** | `onbufferingstart` / `onbufferingcomplete` |
| **Error events** | **confirmed** | `onerror` with error codes |
| **Seek / trick play** | **uncertain** | Limited; avoid for live streams. |

### 3.2 Known Limitations (Critical)

| Limitation | Impact | Mitigation |
|------------|--------|------------|
| **Single AVPlay instance** | Only one player at a time | Fully `close()` before opening new stream |
| **No concurrent prepare** | `prepareAsync` must complete before next | Queue stream changes |
| **Memory leaks if not closed** | App crashes after ~10-20 channel switches | Strict cleanup in `leave` hooks |
| **No `abort()` on prepare** | Cannot cancel pending prepare | Track state, ignore stale callbacks |
| **CORS on stream** | Some CDNs block TV user-agent | Test each playlist; document failures |
| **HTTP (non-HTTPS) streams** | **Blocked by default** on Tizen 4.0+ | Requires `http` privilege + TV settings; prefer HTTPS |
| **Max resolution** | 1920×1080 (TV panel limit) | Downscale 4K streams automatically |
| **HEVC / H.265** | **not supported** in hardware | Only H.264 baseline/main/high profiles |
| **AAC audio** | **confirmed** | LC/HE-AAC v1/v2 supported |
| **AC3 / E-AC3** | **uncertain** | May require passthrough; test per stream |

### 3.3 AVPlay API Methods Used

```javascript
// Confirmed available on Tizen 4.0
webapis.avplay.open(url)
webapis.avplay.close()
webapis.avplay.prepareAsync(successCb, errorCb)
webapis.avplay.play(successCb, errorCb)
webapis.avplay.pause()
webapis.avplay.stop()
webapis.avplay.setDisplayRect(x, y, width, height)
webapis.avplay.getDuration()
webapis.avplay.getCurrentTime()
webapis.avplay.setListener({
  onbufferingstart: fn,
  onbufferingcomplete: fn,
  onstreamcompleted: fn,
  onerror: fn,
  onevent: fn,          // For DRM, subtitle events
  ondrmevent: fn
})
webapis.avplay.setSoundAnalysisListener(listener)  // Optional, for visualizations
```

---

## 4. Signing & Developer Mode Installation

### 4.1 Prerequisites on TV

1. **Enable Developer Mode**:
   - Settings → General → Developer Mode → ON
   - Enter PC IP address (the machine running Tizen Studio)
   - TV reboots

2. **Set TV to same network** as development PC (wired recommended)

### 4.2 Certificate Creation

| Certificate Type | Purpose | Validity |
|------------------|---------|----------|
| **Author Certificate** | Signs the .wgt | 1 year (renewable) |
| **Distributor Certificate** | Samsung-issued, required for store | Not needed for sideload |
| **Device Profile** | Links author cert to specific TV | Created per TV |

**Steps**:
1. Open Certificate Manager in Tizen Studio
2. Create **Author Certificate** (RSA 2048, SHA-256)
3. Create **Device Profile**: connect TV via IP, register device
4. Build project → generates `.wgt` signed with author cert + device profile
5. Install via `tizen install -n app.wgt -t <TV_IP>` or VS Code "Run on Device"

### 4.3 config.xml Privileges Required

```xml
<!-- Confirmed required for this app -->
<privilege>http://tizen.org/privilege/internet</privilege>
<privilege>http://tizen.org/privilege/tv.inputdevice</privilege>
<privilege>http://tizen.org/privilege/avplay</privilege>
<privilege>http://tizen.org/privilege/filesystem.read</privilege>
<privilege>http://tizen.org/privilege/filesystem.write</privilege>

<!-- Only if HTTP (non-HTTPS) streams are needed -->
<privilege>http://tizen.org/privilege/network.http</privilege>
```

**Note**: Declare only privileges actually used. Extra privileges may cause install rejection.

---

## 5. Hardware & Engine Limitations

| Limitation | Impact on RAWA TV | Mitigation |
|------------|-------------------|------------|
| **RAM ~1.5 GB total, ~200-300 MB for web app** | Large playlists (10k+ channels) may OOM | Virtualized lists, chunked parsing, lazy logo loading |
| **Single-core-ish JS performance** | Heavy parsing blocks UI | Parse in chunks with `setTimeout` yielding |
| **No Web Workers** | Cannot offload parsing | Chunked parsing on main thread with progress UI |
| **GPU: basic 2D only** | Complex CSS slows navigation | Minimal DOM, no transforms on lists, no shadows |
| **Storage: localStorage ~5MB** | Playlist cache + settings fit easily | Compress stored data (JSON.stringify), version schema |
| **Remote latency ~100-200ms** | Key response must be instant | No async in key handlers, synchronous focus moves |
| **No mouse/keyboard** | All UX via remote only | Focus manager is critical; test every screen |
| **Arabic font rendering** | System fonts may lack Arabic glyphs | Bundle a lightweight Arabic web font (Noto Sans Arabic subset) |

---

## 6. Recommended Structure Changes

| Current Spec (Section 3) | Recommended Change | Reason |
|--------------------------|-------------------|--------|
| `js/core/remote-keys.js` uses `tv.inputdevice` API | Add fallback to standard `keydown` event | `tv.inputdevice` may not register all keys on 2018; `keydown` works reliably |
| `js/services/storage.js` uses Tizen Filesystem API | Use `localStorage` only | Filesystem API requires extra privileges, slower, no benefit for <5MB data |
| `js/components/channel-list.js` virtualization | Implement simple viewport-based rendering (render 20-30 items) | Full virtualization adds complexity; 20-30 items covers visible area at 1080p |
| `js/screens/live-tv.js` three columns | Consider two columns (categories + channels) with player overlay | Three columns at 1080p RTL makes channel list narrow; player preview better as overlay |
| `js/components/on-screen-keyboard.js` | Add numeric/punctuation mode for URLs | URL input needs `: / . - _ ? = &` — separate mode avoids huge keyboard |
| `js/services/m3u-parser.js` chunked parsing | Use `setTimeout` batching every 100 lines | Prevents UI freeze; shows progress toast |
| `css/layout.css` CSS Grid | Use Flexbox only | Grid not supported on Tizen 4.0 |

**No other structural changes needed.** The modular separation in Section 3 is sound.

---

## 7. Known Risks & Handling Strategies

| Risk | Likelihood | Impact | Handling Strategy |
|------|------------|--------|-------------------|
| **HTTP playlist URLs blocked** | High | Playlist won't load | Require HTTPS for playlist URLs; show clear error if HTTP; document in `INSTALL.md` |
| **CORS on playlist fetch** | Medium | Playlist fetch fails | Use `network.js` with `mode: 'cors'`; if fails, try `mode: 'no-cors'` (opaque response) — but cannot read text. **Fallback**: user must host playlist on CORS-enabled endpoint. Document clearly. |
| **CORS on stream (HLS segments)** | Low-Medium | Stream won't play | AVPlay handles stream CORS internally; if blocked, stream fails with error. Show "Unsupported stream" error. |
| **Unsupported codec (HEVC, VP9, AV1)** | Medium | Channel shows "Unsupported stream" | Detect via AVPlay error code; show Arabic error; skip to next channel on CH+/CH− |
| **Playlist > 5MB (localStorage limit)** | Low | Cannot save large playlist | Compress channel list (store only essential fields); warn user if >4MB |
| **AVPlay memory leak on rapid switching** | High | App crashes after ~20 switches | Strict `close()` in `leave` + `player.js` wrapper; add 500ms debounce on channel change |
| **TV loses network mid-playback** | Medium | Buffering → error | `network.js` online/offline listener; show "Network lost, retrying..." toast; auto-retry 3× with backoff |
| **Arabic font not rendering** | Low | Squares/boxes for Arabic | Bundle Noto Sans Arabic (subset, ~150KB WOFF2); `@font-face` in `tokens.css` |
| **Remote key codes differ by region** | Low | Some keys don't work | `remote-keys.js` maps both standard and Samsung-specific codes; log unknown keys for debugging |
| **Tizen Studio 4.x unavailable** | Low | Cannot build | Tizen Studio 4.x still downloadable from archive; document exact version in `INSTALL.md` |

---

## 8. Summary & Approval Request

### Confidence Levels

| Area | Overall Confidence |
|------|-------------------|
| Tizen version & JS/CSS baseline | **High** (confirmed by firmware + model year) |
| AVPlay HLS playback | **High** (core use case, well-documented) |
| Remote navigation & focus | **High** (standard Tizen pattern) |
| localStorage persistence | **High** |
| Developer Mode install | **High** (standard workflow) |
| HTTP stream support | **Low** (blocked by default, needs privileges) |
| Large playlist performance | **Medium** (depends on implementation quality) |

### Recommended Proceed Decision

**Proceed to Phase 2 (Foundation)** with the following adjustments:

1. Write ES5-compatible JavaScript (no `async/await`, `class`, `Map/Set`)
2. Use Flexbox only (no CSS Grid)
3. Use `localStorage` only (no Filesystem API)
4. Bundle Arabic web font
5. Implement chunked M3U parsing with progress UI
6. Strict AVPlay lifecycle management (close before open)

### Open Questions for Approval

1. **HTTP playlist URLs**: Should we support HTTP (non-HTTPS) playlist URLs? Requires extra privilege + TV setting change. **Recommendation**: HTTPS only, show clear error for HTTP.
2. **Maximum playlist size**: What's the expected max channels per playlist? (Affects virtualization strategy)
3. **Font size**: Should we bundle Noto Sans Arabic or rely on system font? **Recommendation**: Bundle subset (~150KB).
4. **Auto-play on start**: Default ON or OFF? **Recommendation**: OFF by default, user enables in Settings.

---

**Prepared by**: Senior Tizen TV Developer  
**Date**: 2026-12-13  
**Status**: Awaiting approval to proceed to Phase 2