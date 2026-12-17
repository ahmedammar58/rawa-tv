/* ==========================================================================
   RAWA TV — services/browser-player.js
   Desktop-browser playback fallback.

   The TV build uses AVPlay from services/player.js. That API does not exist
   in a normal desktop browser, so this module provides the same RAWA.player
   contract on top of an HTML5 <video> element and hls.js:

     * HLS (.m3u8) -> native HLS when the browser supports it (Safari), else
       hls.js loaded on demand from js/vendor/hls.min.js (Chrome, Edge,
       Firefox).
     * Everything else -> <video src> directly.

   AVPlay always wins when it is available. This file checks for
   webapis.avplay while it loads and does nothing on a Samsung TV, so the
   native path is not touched. It is only loaded by index.html after
   services/player.js.

   The state machine, retry/backoff budget, events and display-area rules
   intentionally mirror player.js so screens and the overlay do not need to
   know which engine is playing.

   ES5 syntax is kept for the same Tizen 4.0 reason as the rest of the app.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var events = RAWA.events;

  function getAvplay() {
    try {
      if (global.webapis && global.webapis.avplay &&
          typeof global.webapis.avplay.open === 'function' &&
          typeof global.webapis.avplay.prepareAsync === 'function') {
        return global.webapis.avplay;
      }
    } catch (error) {
      /* A browser can throw when webapis is a cross-origin stub. */
    }
    return null;
  }

  /* On Tizen (or in tests that mock AVPlay) keep services/player.js. The
     tizen/webapis globals stay defined even if AVPlay itself is broken, so
     they are a safety net for the TV build. */
  if (getAvplay() ||
      global.tizen ||
      (global.webapis && typeof global.webapis === 'object')) {
    return;
  }

  if (!global.document || typeof global.document.createElement !== 'function') {
    return;
  }

  var probe = global.document.createElement('video');
  if (!probe || typeof probe.play !== 'function') {
    return;
  }

  var BASE_WIDTH = 1920;
  var BASE_HEIGHT = 1080;
  var PREPARE_TIMEOUT = 20000;
  var RETRY_BASE_DELAY = 1000;
  var RETRY_MAX_DELAY = 8000;
  var STABLE_PLAY_DELAY = 8000;
  var HLS_SCRIPT_SRC = 'js/vendor/hls.min.js';

  var container = null;
  var stageEl = null;
  var videoEl = null;
  var objectEl = null;
  var previewFrame = null;
  var initialized = false;

  var status = 'idle';
  var displayMode = 'preview';
  var currentChannel = null;
  var currentUrl = null;
  var session = 0;
  var mediaOpen = false;
  var prepared = false;
  var playStarted = false;
  var autoplayMuted = false;
  var retryCount = 0;
  var lastError = null;
  var hls = null;
  var hlsScriptPromise = null;

  var prepareDeferred = null;
  var prepareTimer = null;
  var retryTimer = null;
  var stableTimer = null;
  var resizeTimer = null;
  var unsubscribers = [];
  var networkOffline = false;
  var offlineDuringPlayback = false;

  /* ---- small helpers ---------------------------------------------------- */

  function log(level, message) {
    var logger = RAWA.logger;
    if (logger && typeof logger[level] === 'function') {
      logger[level](message);
    }
  }

  function hasClass(element, name) {
    if (!element) {
      return false;
    }
    if (element.classList) {
      return element.classList.contains(name);
    }
    return (' ' + element.className + ' ').indexOf(' ' + name + ' ') !== -1;
  }

  function addClass(element, name) {
    if (!element || hasClass(element, name)) {
      return;
    }
    element.className = element.className ? element.className + ' ' + name : name;
  }

  function removeClass(element, name) {
    if (!element || !hasClass(element, name)) {
      return;
    }
    if (element.classList) {
      element.classList.remove(name);
      return;
    }
    element.className = (' ' + element.className + ' ')
      .replace(' ' + name + ' ', ' ')
      .replace(/^\s+|\s+$/g, '');
  }

  function makeError(code, messageKey, retryable, network, extra) {
    var error = new Error(messageKey);
    var key;
    error.code = code;
    error.messageKey = messageKey;
    error.retryable = retryable === true;
    error.network = network === true;
    if (extra) {
      for (key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) {
          error[key] = extra[key];
        }
      }
    }
    return error;
  }

  function isActiveStatus(value) {
    return value === 'opening' || value === 'preparing' || value === 'buffering' ||
      value === 'playing' || value === 'paused' || value === 'reconnecting';
  }

  function isFailureStatus(value) {
    return value === 'error' || value === 'ended';
  }

  function isHttpUrl(url) {
    return typeof url === 'string' && /^https?:\/\/[^\s]+$/i.test(url);
  }

  function isHlsUrl(url) {
    return typeof url === 'string' && /\.m3u8/i.test(url);
  }

  function videoCanPlayNativeHls() {
    if (!videoEl || typeof videoEl.canPlayType !== 'function') {
      return false;
    }
    try {
      return !!(videoEl.canPlayType('application/vnd.apple.mpegurl') ||
        videoEl.canPlayType('application/x-mpegURL'));
    } catch (error) {
      return false;
    }
  }

  function playbackSupported() {
    if (!global.document || typeof global.document.createElement !== 'function') {
      return false;
    }
    var test = global.document.createElement('video');
    return !!(test && typeof test.play === 'function');
  }

  function getMaxAttempts() {
    var value = 3;
    if (RAWA.state && typeof RAWA.state.getSetting === 'function') {
      value = Number(RAWA.state.getSetting('reconnectAttempts'));
    }
    if (isNaN(value) || value < 0) {
      return 3;
    }
    if (value > 10) {
      return 10;
    }
    return Math.floor(value);
  }

  function retryDelay(attempt) {
    var delay = RETRY_BASE_DELAY * Math.pow(2, Math.max(0, attempt - 1));
    return Math.min(RETRY_MAX_DELAY, delay);
  }

  /* ---- hls.js loader ---------------------------------------------------- */

  /**
   * Load js/vendor/hls.min.js the first time an HLS stream needs it. It is
   * deliberately not a static <script> in index.html: the Tizen engine uses
   * AVPlay and must never parse a bundle written for modern browsers.
   */
  function loadHls() {
    if (global.Hls && typeof global.Hls === 'function') {
      return Promise.resolve(global.Hls);
    }
    if (hlsScriptPromise) {
      return hlsScriptPromise;
    }
    hlsScriptPromise = new Promise(function (resolve, reject) {
      var script = global.document.createElement('script');
      var settled = false;

      function finish(error) {
        if (settled) {
          return;
        }
        settled = true;
        script.onload = null;
        script.onerror = null;
        if (error) {
          hlsScriptPromise = null;
          reject(error);
          return;
        }
        if (global.Hls && typeof global.Hls === 'function') {
          resolve(global.Hls);
        } else {
          hlsScriptPromise = null;
          reject(makeError('hls-script-invalid', 'errors.playerUnavailable',
            false, false));
        }
      }

      script.onload = function () {
        finish(null);
      };
      script.onerror = function () {
        finish(makeError('hls-script', 'errors.playerUnavailable', false, false));
      };
      script.src = HLS_SCRIPT_SRC;
      script.async = true;
      try {
        (global.document.head || global.document.documentElement).appendChild(script);
      } catch (error) {
        finish(makeError('hls-script', 'errors.playerUnavailable', false, false));
      }
    });
    return hlsScriptPromise;
  }

  /* ---- DOM / display area ---------------------------------------------- */

  function ensureDom() {
    if (!global.document) {
      return false;
    }
    if (!container || !global.document.documentElement.contains(container)) {
      container = global.document.getElementById('player-container');
      stageEl = global.document.getElementById('player-video');
      objectEl = global.document.getElementById('av-player');
    }
    if (!container || !stageEl) {
      return false;
    }
    if (!videoEl || !stageEl.contains(videoEl)) {
      videoEl = global.document.createElement('video');
      videoEl.id = 'browser-player-video';
      videoEl.className = 'browser-player';
      videoEl.setAttribute('playsinline', '');
      videoEl.setAttribute('webkit-playsinline', '');
      videoEl.setAttribute('preload', 'auto');
      videoEl.setAttribute('tabindex', '-1');
      stageEl.appendChild(videoEl);
    }
    if (objectEl) {
      /* The AVPlay <object> is inert in a browser; keep it out of the way. */
      objectEl.style.display = 'none';
    }
    return true;
  }

  function updateModeClasses() {
    if (!container) {
      return;
    }
    if (displayMode === 'fullscreen') {
      addClass(container, 'fullscreen');
      removeClass(container, 'is-preview');
    } else {
      removeClass(container, 'fullscreen');
      /* Do NOT use the bare class "preview": screens.css uses .preview for
         the Live TV preview panel, and its padding/border would offset the
         video surface. */
      addClass(container, 'is-preview');
    }
  }

  function updateContainerVisibility() {
    if (!container) {
      return;
    }
    var show = isActiveStatus(status) ||
      (displayMode === 'fullscreen' && isFailureStatus(status));
    container.hidden = !show;
  }

  function setContainerVisible(visible) {
    if (!container) {
      return;
    }
    container.hidden = !visible;
  }

  function viewportWidth() {
    if (global.document && global.document.documentElement) {
      return global.document.documentElement.clientWidth ||
        global.innerWidth || BASE_WIDTH;
    }
    return BASE_WIDTH;
  }

  function viewportHeight() {
    if (global.document && global.document.documentElement) {
      return global.document.documentElement.clientHeight ||
        global.innerHeight || BASE_HEIGHT;
    }
    return BASE_HEIGHT;
  }

  function previewRect() {
    var frame = previewFrame;
    if (!frame || !global.document.documentElement.contains(frame)) {
      frame = global.document.querySelector('.preview__frame');
      if (frame) {
        previewFrame = frame;
      }
    }
    if (!frame) {
      return null;
    }
    var rect = frame.getBoundingClientRect();
    var left = rect.left + (frame.clientLeft || 0);
    var top = rect.top + (frame.clientTop || 0);
    var width = frame.clientWidth || (rect.width - (frame.clientLeft || 0) * 2);
    var height = frame.clientHeight || (rect.height - (frame.clientTop || 0) * 2);
    if (width < 1 || height < 1) {
      return null;
    }
    return { left: left, top: top, width: width, height: height };
  }

  function applyDisplayRect() {
    if (!ensureDom()) {
      return;
    }
    if (displayMode === 'fullscreen') {
      videoEl.style.left = '0px';
      videoEl.style.top = '0px';
      videoEl.style.width = '100%';
      videoEl.style.height = '100%';
      return;
    }

    var rect = previewRect();
    if (!rect) {
      /* No preview surface yet: keep the video hidden instead of covering
         the whole application. */
      videoEl.style.left = '0px';
      videoEl.style.top = '0px';
      videoEl.style.width = '0px';
      videoEl.style.height = '0px';
      return;
    }
    videoEl.style.left = Math.round(rect.left) + 'px';
    videoEl.style.top = Math.round(rect.top) + 'px';
    videoEl.style.width = Math.round(rect.width) + 'px';
    videoEl.style.height = Math.round(rect.height) + 'px';
  }

  function onResize() {
    if (!initialized || !mediaOpen) {
      return;
    }
    if (resizeTimer) {
      global.clearTimeout(resizeTimer);
    }
    resizeTimer = global.setTimeout(function () {
      resizeTimer = null;
      applyDisplayRect();
    }, 100);
  }

  /* ---- status / timers -------------------------------------------------- */

  function statusPayload(next, extra) {
    var payload = {
      status: next,
      channel: currentChannel,
      mode: displayMode,
      attempt: retryCount,
      maxAttempts: getMaxAttempts()
    };
    var key;
    if (extra) {
      for (key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) {
          payload[key] = extra[key];
        }
      }
    }
    return payload;
  }

  function setStatus(next, extra) {
    status = next;
    updateModeClasses();
    updateContainerVisibility();
    var payload = statusPayload(next, extra);
    if (events) {
      events.emit('player:status', payload);
    }
    return payload;
  }

  function clearPrepareTimer() {
    if (prepareTimer) {
      global.clearTimeout(prepareTimer);
      prepareTimer = null;
    }
  }

  function clearRetryTimer() {
    if (retryTimer) {
      global.clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  function clearStableTimer() {
    if (stableTimer) {
      global.clearTimeout(stableTimer);
      stableTimer = null;
    }
  }

  function clearAllTimers() {
    clearPrepareTimer();
    clearRetryTimer();
    clearStableTimer();
    if (resizeTimer) {
      global.clearTimeout(resizeTimer);
      resizeTimer = null;
    }
  }

  function startStableTimer() {
    clearStableTimer();
    var token = session;
    stableTimer = global.setTimeout(function () {
      stableTimer = null;
      if (token !== session) {
        return;
      }
      if (status === 'playing') {
        retryCount = 0;
        lastError = null;
      }
    }, STABLE_PLAY_DELAY);
  }

  /* ---- failure handling ------------------------------------------------- */

  function settlePrepare(token, error) {
    if (!prepareDeferred || prepareDeferred.token !== token) {
      return;
    }
    var deferred = prepareDeferred;
    prepareDeferred = null;
    if (error) {
      deferred.reject(error);
    } else {
      deferred.resolve('prepared');
    }
  }

  function cancelPendingPrepare() {
    if (!prepareDeferred) {
      return;
    }
    var deferred = prepareDeferred;
    prepareDeferred = null;
    deferred.reject(makeError('cancelled', 'errors.playerFailed', false, false, {
      cancelled: true
    }));
  }

  function emitMuteState() {
    if (events) {
      events.emit('player:muted', {
        muted: !!(videoEl && videoEl.muted),
        autoplay: autoplayMuted
      });
    }
  }

  function setMuted(muted) {
    if (!videoEl) {
      return false;
    }
    videoEl.muted = muted === true;
    if (!videoEl.muted) {
      autoplayMuted = false;
    }
    emitMuteState();
    return videoEl.muted;
  }

  function isMuted() {
    return !!(videoEl && videoEl.muted);
  }

  function detachMediaHandlers() {
    if (!videoEl) {
      return;
    }
    videoEl.onloadedmetadata = null;
    videoEl.oncanplay = null;
    videoEl.onplaying = null;
    videoEl.onwaiting = null;
    videoEl.onended = null;
    videoEl.onerror = null;
  }

  /**
   * Destroy the hls.js instance and unload the media element. Every call
   * increments the session so late callbacks from the old source are ignored.
   */
  function releaseCurrent() {
    clearPrepareTimer();
    clearStableTimer();
    cancelPendingPrepare();
    session++;
    mediaOpen = false;
    prepared = false;
    playStarted = false;
    autoplayMuted = false;

    if (hls) {
      var instance = hls;
      hls = null;
      try {
        instance.destroy();
      } catch (destroyError) {
        log('warn', 'hls.js destroy failed: ' +
          (destroyError && destroyError.message ? destroyError.message : String(destroyError)));
      }
    }

    if (videoEl) {
      detachMediaHandlers();
      videoEl.muted = false;
      emitMuteState();
      try {
        videoEl.pause();
      } catch (pauseError) {
        /* pause() can throw when no source was ever attached. */
      }
      try {
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch (loadError) {
        log('warn', 'video reset failed: ' +
          (loadError && loadError.message ? loadError.message : String(loadError)));
      }
    }
    return session;
  }

  function classifyMediaError(mediaError) {
    var code = mediaError ? mediaError.code : 0;
    if (code === 2) {
      return makeError('media-network',
        networkOffline ? 'errors.networkLost' : 'errors.channelUnavailable',
        true, true);
    }
    if (code === 3) {
      return makeError('media-decode', 'errors.unsupportedStream', false, false);
    }
    if (code === 4) {
      return makeError('media-source', 'errors.unsupportedStream', false, false);
    }
    return makeError('media-error', 'errors.playerFailed', false, false);
  }

  function classifyPlayError(error) {
    var name = error && error.name ? String(error.name) : '';
    if (name === 'NotSupportedError') {
      return makeError('play:' + name, 'errors.unsupportedStream', false, false);
    }
    if (name === 'NotAllowedError') {
      return makeError('play:autoplay-blocked', 'errors.playerFailed', false, false);
    }
    return makeError('play:' + (name || 'Error'), 'errors.playerFailed', false, false);
  }

  function classifyHlsError(data) {
    var details = String(data && data.details ? data.details : 'hls-error');
    var type = String(data && data.type ? data.type : '');
    var response = data ? data.response : null;
    var httpStatus = response && typeof response.code === 'number' ? response.code : 0;
    var lower = details.toLowerCase();

    if (httpStatus === 401 || httpStatus === 403 || httpStatus === 404 ||
        httpStatus === 410) {
      return makeError(details, 'errors.channelUnavailable', false, true);
    }
    if (httpStatus >= 400 && httpStatus < 500) {
      return makeError(details, 'errors.channelUnavailable', false, true);
    }
    if (type === 'networkError') {
      return makeError(details,
        networkOffline ? 'errors.networkLost' : 'errors.channelUnavailable',
        true, true);
    }
    if (lower.indexOf('parsing') !== -1) {
      return makeError(details, 'errors.unsupportedStream', false, false);
    }
    if (type === 'mediaError' || type === 'keySystemError') {
      return makeError(details, 'errors.unsupportedStream', false, false);
    }
    return makeError(details, 'errors.playerFailed', false, false);
  }

  function finalizeFailure(error) {
    var messageKey = error && error.messageKey ? error.messageKey : 'errors.playerFailed';
    if (error && error.network && networkOffline) {
      messageKey = 'errors.networkLost';
      error.messageKey = messageKey;
    }
    lastError = error;
    var maxAttempts = getMaxAttempts();
    setStatus('error', {
      messageKey: messageKey,
      errorCode: error ? error.code : 'unknown',
      network: !!(error && error.network),
      retryable: !!(error && error.retryable),
      attempt: retryCount,
      maxAttempts: maxAttempts
    });
    if (events) {
      events.emit('player:error', {
        channel: currentChannel,
        code: error ? error.code : 'unknown',
        messageKey: messageKey,
        network: !!(error && error.network),
        retryable: !!(error && error.retryable),
        attempt: retryCount,
        maxAttempts: maxAttempts
      });
    }
  }

  function finishFailure(token, error) {
    if (token !== session) {
      return;
    }
    clearPrepareTimer();
    clearStableTimer();
    settlePrepare(token, error);
    lastError = error;

    var maxAttempts = getMaxAttempts();
    var canRetry = !!(error && error.retryable) && retryCount < maxAttempts;
    var network = !!(error && error.network);

    releaseCurrent();

    if (canRetry) {
      retryCount++;
      var delay = retryDelay(retryCount);
      var retryKey = (network && networkOffline) ? 'errors.networkLost' : 'player.reconnect';
      log('warn', 'browser playback failed (' + (error.code || 'error') + '), retry ' +
        retryCount + '/' + maxAttempts + ' in ' + delay + 'ms');
      clearRetryTimer();
      retryTimer = global.setTimeout(function () {
        retryTimer = null;
        if (!currentChannel || !currentUrl) {
          return;
        }
        if (session !== token + 1 || status !== 'reconnecting') {
          return;
        }
        startAttempt();
      }, delay);
      setStatus('reconnecting', {
        messageKey: retryKey,
        errorCode: error ? error.code : 'unknown',
        network: network,
        attempt: retryCount,
        maxAttempts: maxAttempts,
        retryDelay: delay
      });
    } else {
      finalizeFailure(error);
    }
  }

  function failImmediately(error) {
    clearRetryTimer();
    clearPrepareTimer();
    clearStableTimer();
    releaseCurrent();
    finalizeFailure(error);
  }

  /* ---- media source setup ----------------------------------------------- */

  function markPrepared(token) {
    if (token !== session || prepared) {
      return;
    }
    clearPrepareTimer();
    prepared = true;
    settlePrepare(token, null);
  }

  function bindMediaHandlers(token) {
    videoEl.onloadedmetadata = function () {
      if (token !== session) {
        return;
      }
      markPrepared(token);
    };

    videoEl.oncanplay = function () {
      if (token !== session) {
        return;
      }
      if (!prepared) {
        markPrepared(token);
      } else if (playStarted && status === 'buffering' && !videoEl.paused) {
        setStatus('playing');
      }
    };

    videoEl.onplaying = function () {
      if (token !== session) {
        return;
      }
      playStarted = true;
      if (status !== 'paused' && status !== 'reconnecting' &&
          status !== 'ended' && status !== 'error' && status !== 'stopped') {
        if (status !== 'playing') {
          setStatus('playing');
        }
        startStableTimer();
      }
    };

    videoEl.onwaiting = function () {
      if (token !== session) {
        return;
      }
      if (playStarted && status === 'playing') {
        setStatus('buffering');
        if (events) {
          events.emit('player:buffering', {
            channel: currentChannel,
            percent: 0
          });
        }
      }
    };

    videoEl.onended = function () {
      if (token !== session) {
        return;
      }
      clearPrepareTimer();
      clearStableTimer();
      clearRetryTimer();
      retryCount = 0;
      releaseCurrent();
      setStatus('ended', { messageKey: 'player.ended' });
      if (events) {
        events.emit('player:ended', { channel: currentChannel });
      }
    };

    videoEl.onerror = function () {
      if (token !== session) {
        return;
      }
      finishFailure(token, classifyMediaError(videoEl.error));
    };
  }

  function setDirectSource(token, url) {
    if (token !== session || !videoEl) {
      return;
    }
    try {
      videoEl.src = url;
      videoEl.load();
    } catch (error) {
      finishFailure(token, makeError('media-src', 'errors.playerFailed',
        false, false));
    }
  }

  function startHlsSource(token, HlsCtor, url) {
    if (token !== session || !videoEl) {
      return;
    }
    try {
      var instance = new HlsCtor({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 30,
        maxBufferLength: 30
      });
      hls = instance;

      instance.on(HlsCtor.Events.ERROR, function (eventName, data) {
        if (token !== session) {
          return;
        }
        if (!data || !data.fatal) {
          return;
        }
        finishFailure(token, classifyHlsError(data));
      });

      instance.on(HlsCtor.Events.MANIFEST_PARSED, function () {
        if (token !== session) {
          return;
        }
        markPrepared(token);
      });

      instance.attachMedia(videoEl);
      instance.loadSource(url);
    } catch (error) {
      finishFailure(token, makeError('hls-init', 'errors.playerFailed',
        false, false));
    }
  }

  function startSource(token) {
    var url = currentUrl;
    if (!videoEl || !url) {
      return;
    }

    if (isHlsUrl(url)) {
      /* Prefer hls.js whenever the browser supports it, so Chrome/Edge/
         Firefox use one consistent HLS implementation. Native HLS is the
         fallback for browsers without MediaSource support (or if the vendor
         bundle cannot be loaded). */
      loadHls().then(function (HlsCtor) {
        if (token !== session) {
          return;
        }
        if (HlsCtor && typeof HlsCtor.isSupported === 'function' &&
            HlsCtor.isSupported()) {
          startHlsSource(token, HlsCtor, url);
          return;
        }
        if (videoCanPlayNativeHls()) {
          setDirectSource(token, url);
          return;
        }
        finishFailure(token, makeError('hls-unsupported',
          'errors.unsupportedStream', false, false));
      }, function () {
        if (token !== session) {
          return;
        }
        if (videoCanPlayNativeHls()) {
          setDirectSource(token, url);
          return;
        }
        finishFailure(token, makeError('hls-unavailable',
          'errors.playerUnavailable', false, false));
      });
      return;
    }

    setDirectSource(token, url);
  }

  /* ---- playback sequence ------------------------------------------------ */

  function open(url, options) {
    var opts = options || {};
    return new Promise(function (resolve, reject) {
      if (!playbackSupported()) {
        var unavailable = makeError('html5-unavailable', 'errors.playerUnavailable',
          false, false);
        clearRetryTimer();
        releaseCurrent();
        currentUrl = url || currentUrl;
        if (opts.channel) {
          currentChannel = opts.channel;
        }
        finalizeFailure(unavailable);
        reject(unavailable);
        return;
      }

      clearRetryTimer();
      clearPrepareTimer();
      clearStableTimer();
      ensureDom();
      if (opts.channel) {
        currentChannel = opts.channel;
      }
      if (opts.mode === 'preview' || opts.mode === 'fullscreen') {
        displayMode = opts.mode;
      }
      currentUrl = url;
      updateModeClasses();
      setContainerVisible(true);

      var token = releaseCurrent();
      bindMediaHandlers(token);
      mediaOpen = true;
      applyDisplayRect();
      setStatus('opening');
      resolve({ status: 'opened' });
    });
  }

  function prepare() {
    return new Promise(function (resolve, reject) {
      var token = session;

      if (!mediaOpen || !videoEl || !currentUrl) {
        var invalid = !playbackSupported()
          ? makeError('html5-unavailable', 'errors.playerUnavailable', false, false)
          : makeError('not-open', 'errors.playerFailed', false, false);
        if (token === session) {
          finishFailure(token, invalid);
        }
        reject(invalid);
        return;
      }
      if (prepared) {
        resolve('prepared');
        return;
      }

      prepareDeferred = {
        token: token,
        resolve: resolve,
        reject: reject
      };
      clearPrepareTimer();
      prepareTimer = global.setTimeout(function () {
        prepareTimer = null;
        if (token !== session) {
          return;
        }
        finishFailure(token, makeError('timeout',
          networkOffline ? 'errors.networkLost' : 'errors.timeout',
          true, networkOffline));
      }, PREPARE_TIMEOUT);

      setStatus('preparing');
      startSource(token);
    });
  }

  function play() {
    if (!mediaOpen || !videoEl || !prepared) {
      return false;
    }
    if (status === 'playing') {
      return true;
    }

    var result;
    try {
      result = videoEl.play();
    } catch (error) {
      finishFailure(session, classifyPlayError(error));
      return false;
    }

    playStarted = true;
    setStatus('playing');

    if (result && typeof result.then === 'function') {
      var token = session;
      result.then(null, function (error) {
        if (token !== session) {
          return;
        }
        if (error && error.name === 'AbortError') {
          return;
        }
        if (status === 'stopped' || status === 'error' || status === 'ended' ||
            status === 'reconnecting') {
          return;
        }
        if (!videoEl || !videoEl.paused) {
          return;
        }
        /* Desktop browsers block unmuted autoplay unless the user has
           interacted with the page. This matters on launch, where the app
           opens a channel by itself, and for slow channel switches whose
           user gesture has expired. Retry muted so the channel still opens;
           the browser controls offer an Unmute button afterwards. */
        if (error && error.name === 'NotAllowedError' && !videoEl.muted) {
          videoEl.muted = true;
          autoplayMuted = true;
          emitMuteState();
          log('info', 'browser autoplay blocked; retrying muted');
          var retryResult;
          try {
            retryResult = videoEl.play();
          } catch (retryError) {
            finishFailure(token, classifyPlayError(retryError));
            return;
          }
          if (retryResult && typeof retryResult.then === 'function') {
            retryResult.then(null, function (retryError) {
              if (token !== session) {
                return;
              }
              if (retryError && retryError.name === 'AbortError') {
                return;
              }
              if (videoEl && videoEl.paused) {
                finishFailure(token, classifyPlayError(retryError));
              }
            });
          }
          return;
        }
        finishFailure(token, classifyPlayError(error));
      });
    }
    return true;
  }

  function pause() {
    if (!mediaOpen || !videoEl) {
      return false;
    }
    if (status === 'paused') {
      return true;
    }
    if (status !== 'playing' && status !== 'buffering') {
      return false;
    }
    try {
      videoEl.pause();
    } catch (error) {
      finishFailure(session, makeError('pause', 'errors.playerFailed',
        false, false));
      return false;
    }
    setStatus('paused');
    return true;
  }

  function resume() {
    if (status === 'paused') {
      return play();
    }
    return false;
  }

  function togglePlayPause() {
    if (status === 'playing') {
      return pause();
    }
    if (status === 'paused') {
      return resume();
    }
    return false;
  }

  function stop() {
    var previousMode = displayMode;
    clearAllTimers();
    releaseCurrent();
    retryCount = 0;
    lastError = null;
    offlineDuringPlayback = false;
    displayMode = 'preview';
    updateModeClasses();
    setStatus('stopped');
    if (previousMode === 'fullscreen' && events) {
      events.emit('player:modeChanged', {
        mode: 'preview',
        channel: currentChannel,
        changed: true
      });
    }
    return true;
  }

  function startAttempt() {
    if (!currentChannel || !currentUrl) {
      return Promise.resolve(false);
    }
    var channel = currentChannel;
    var mode = displayMode;
    return open(currentUrl, { channel: channel, mode: mode })
      .then(function () {
        return prepare();
      })
      .then(function () {
        return play();
      })
      .then(function (started) {
        return started !== false;
      }, function (error) {
        if (error && error.cancelled) {
          log('info', 'playback attempt cancelled by a newer request');
        }
        return false;
      });
  }

  function playChannel(channel, options) {
    var opts = options || {};
    if (opts.frame) {
      previewFrame = opts.frame;
    }
    if (opts.mode === 'preview' || opts.mode === 'fullscreen') {
      displayMode = opts.mode;
    }
    clearRetryTimer();
    retryCount = 0;
    lastError = null;

    if (!channel || typeof channel !== 'object' || !channel.url) {
      currentChannel = channel || null;
      currentUrl = channel && channel.url ? channel.url : null;
      failImmediately(makeError('invalid-channel', 'errors.channelUnavailable',
        false, false));
      return Promise.resolve(false);
    }

    currentChannel = channel;
    currentUrl = channel.url;

    if (!isHttpUrl(channel.url)) {
      failImmediately(makeError('unsupported-url', 'errors.unsupportedStream',
        false, false));
      return Promise.resolve(false);
    }
    if (!playbackSupported()) {
      failImmediately(makeError('html5-unavailable', 'errors.playerUnavailable',
        false, false));
      return Promise.resolve(false);
    }
    return startAttempt();
  }

  function reconnect() {
    if (!currentChannel || !currentUrl) {
      return false;
    }
    clearRetryTimer();
    clearPrepareTimer();
    clearStableTimer();
    retryCount = 0;
    lastError = null;
    startAttempt();
    return true;
  }

  function setDisplayArea(mode, frame) {
    if (mode === 'mini') {
      mode = 'preview';
    }
    if (mode !== 'preview' && mode !== 'fullscreen') {
      return false;
    }
    if (frame) {
      previewFrame = frame;
    }
    var changed = displayMode !== mode;
    displayMode = mode;
    ensureDom();
    updateModeClasses();
    applyDisplayRect();
    updateContainerVisibility();
    if (events) {
      events.emit('player:modeChanged', {
        mode: displayMode,
        channel: currentChannel,
        changed: changed
      });
    }
    return true;
  }

  function enterFullscreen(frame) {
    return setDisplayArea('fullscreen', frame);
  }

  function exitFullscreen() {
    return setDisplayArea('preview', previewFrame);
  }

  function setPreviewFrame(frame) {
    previewFrame = frame || null;
    if (displayMode === 'preview' && mediaOpen) {
      applyDisplayRect();
    }
  }

  /* ---- remote play/pause/stop ------------------------------------------ */

  function handleCommand(action) {
    switch (action) {
      case 'PLAY':
        if (status === 'paused') {
          return resume();
        }
        if (status === 'playing') {
          return true;
        }
        if (isFailureStatus(status)) {
          return reconnect();
        }
        return false;
      case 'PAUSE':
        if (status === 'paused') {
          return true;
        }
        return pause();
      case 'PLAY_PAUSE':
        if (status === 'playing') {
          return pause();
        }
        if (status === 'paused') {
          return resume();
        }
        if (isFailureStatus(status)) {
          return reconnect();
        }
        return false;
      case 'STOP':
        if (status === 'idle') {
          return false;
        }
        return stop();
      default:
        return false;
    }
  }

  /* ---- network / init --------------------------------------------------- */

  function onNetworkStatus(payload) {
    if (!payload) {
      return;
    }
    if (payload.online === false) {
      networkOffline = true;
      if (currentChannel && currentUrl && isActiveStatus(status) && status !== 'paused') {
        offlineDuringPlayback = true;
      }
      return;
    }
    if (payload.online === true) {
      var needsReconnect = offlineDuringPlayback;
      networkOffline = false;
      offlineDuringPlayback = false;
      if (currentChannel && currentUrl &&
          (status === 'reconnecting' || status === 'error') &&
          lastError && (lastError.network || lastError.retryable)) {
        clearRetryTimer();
        retryCount = 0;
        log('info', 'network restored; reconnecting current channel');
        startAttempt();
      } else if (needsReconnect && currentChannel && currentUrl &&
          isActiveStatus(status) && status !== 'paused') {
        /* hls.js retries internally, but reopening gives the same recovery
           guarantee as the AVPlay path after an outage. */
        clearRetryTimer();
        retryCount = 0;
        log('info', 'network restored; reopening current channel');
        startAttempt();
      }
    }
  }

  function init() {
    if (initialized) {
      return;
    }
    ensureDom();
    if (container) {
      displayMode = 'preview';
      updateModeClasses();
      setContainerVisible(false);
    }
    if (global.addEventListener) {
      global.addEventListener('resize', onResize, false);
    }
    if (events) {
      unsubscribers.push(events.on('network:status', onNetworkStatus));
      unsubscribers.push(events.on('state:channelChanged', function (payload) {
        if (payload && !payload.channel && currentChannel) {
          stop();
        }
      }));
    }
    if (RAWA.network && typeof RAWA.network.isOnline === 'function') {
      networkOffline = !RAWA.network.isOnline();
    }
    initialized = true;
  }

  function dispose() {
    clearAllTimers();
    if (initialized && global.removeEventListener) {
      global.removeEventListener('resize', onResize, false);
    }
    var index;
    for (index = 0; index < unsubscribers.length; index++) {
      unsubscribers[index]();
    }
    unsubscribers = [];
    releaseCurrent();
    displayMode = 'preview';
    if (container) {
      updateModeClasses();
      setContainerVisible(false);
    }
    retryCount = 0;
    lastError = null;
    status = 'idle';
    initialized = false;
  }

  /* ---- read-only state helpers ----------------------------------------- */

  function isActive() {
    return isActiveStatus(status);
  }

  function isActiveForChannel(channelId) {
    return !!(isActiveStatus(status) && currentChannel &&
      currentChannel.id === channelId);
  }

  function isFullscreen() {
    return displayMode === 'fullscreen' && !!container && !container.hidden;
  }

  function isFailed() {
    return isFailureStatus(status);
  }

  function isPlaying() {
    return status === 'playing';
  }

  function isPaused() {
    return status === 'paused';
  }

  RAWA.player = {
    init: init,
    dispose: dispose,
    isAvailable: playbackSupported,
    isBrowserFallback: true,

    /* Core lifecycle (also usable independently of the UI). */
    open: open,
    prepare: prepare,
    play: play,
    pause: pause,
    resume: resume,
    stop: stop,
    close: stop,

    /* High-level playback used by the screens. */
    playChannel: playChannel,
    loadChannel: playChannel,
    reconnect: reconnect,

    /* Display area and remote commands. */
    setDisplayArea: setDisplayArea,
    setDisplayMode: setDisplayArea,
    enterFullscreen: enterFullscreen,
    exitFullscreen: exitFullscreen,
    setPreviewFrame: setPreviewFrame,
    handleCommand: handleCommand,

    /* Read-only state for the UI and diagnostics. */
    getStatus: function () {
      return status;
    },
    getMode: function () {
      return displayMode;
    },
    getCurrentChannel: function () {
      return currentChannel;
    },
    getCurrentUrl: function () {
      return currentUrl;
    },
    getLastError: function () {
      return lastError;
    },
    getAttempt: function () {
      return retryCount;
    },
    getMaxAttempts: getMaxAttempts,
    isActive: isActive,
    isActiveForChannel: isActiveForChannel,
    isFullscreen: isFullscreen,
    isFailed: isFailed,
    isPlaying: isPlaying,
    isPaused: isPaused,
    isMuted: isMuted,
    setMuted: setMuted,
    isNetworkOffline: function () {
      return networkOffline;
    },
    STATUSES: {
      IDLE: 'idle',
      OPENING: 'opening',
      PREPARING: 'preparing',
      BUFFERING: 'buffering',
      PLAYING: 'playing',
      PAUSED: 'paused',
      RECONNECTING: 'reconnecting',
      ERROR: 'error',
      ENDED: 'ended',
      STOPPED: 'stopped'
    }
  };
}(window));
