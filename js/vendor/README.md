# Vendored hls.js

- Library: hls.js
- Version: 1.7.5
- Source: https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.min.js
- License: Apache-2.0 (see hls.LICENSE.txt)

`hls.min.js` is loaded on demand by `js/services/browser-player.js` only when
AVPlay is unavailable (desktop browser testing). The Samsung TV build keeps
using AVPlay and never downloads or parses this bundle.
