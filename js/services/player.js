/* ==========================================================================
   RAWA TV — services/player.js
   Samsung AVPlay wrapper (Section 3.5 of RAWA-TV.md).

   AVPlay has one instance per application and a strict state machine:
   NONE -> IDLE (open) -> READY (prepareAsync) -> PLAYING (play), with
   PAUSED and stop() in between. close() destroys the instance. Every stream
   change therefore does a complete stop + close before opening the next URL,
   and a session token makes callbacks from an abandoned stream harmless
   even though AVPlay has no way to cancel prepareAsync.

   The wrapper owns the <object type="application/avplayer"> surface and its
   display rectangle. It emits:
     player:status       { status, channel, mode, attempt, maxAttempts, ... }
     player:error        { channel, code, messageKey, network, retryable }
     player:ended        { channel }
     player:modeChanged  { mode, channel, changed }

   Status vocabulary:
     idle -> opening -> preparing -> buffering -> playing <-> paused
     playing/preparing -> reconnecting -> opening ... (limited retries)
     any active state -> error | ended | stopped

   Only ES5 syntax is used on purpose; the TV engine is Tizen 4.0.

   When AVPlay is absent (desktop browser testing), services/browser-player.js
   replaces RAWA.player with an HTML5 video + hls.js implementation of the same
   API. This file remains the only AVPlay caller on the TV.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var events = RAWA.events;

  /* AVPlay coordinates are always expressed on a 1920 x 1080 virtual screen,
     even when the application viewport is a different size. */
  var BASE_WIDTH = 1920;
  var BASE_HEIGHT = 1080;
  var PREPARE_TIMEOUT = 20000;
  var RETRY_BASE_DELAY = 1000;
  var RETRY_MAX_DELAY = 8000;
  /* A stream that has played this long is considered healthy, so a later
     error starts a fresh retry budget instead of exhausting the old one. */
  var STABLE_PLAY_DELAY = 8000;

  var container = null;
  var videoEl = null;
  var objectEl = null;
  var previewFrame = null;
  var initialized = false;

  var status = 'idle';
  var displayMode = 'preview';
  var currentChannel = null;
  var currentUrl = null;
  var session = 0;
  var nativeOpen = false;
  var nativeApi = null;
  var prepared = false;
  var playStarted = false;
  var retryCount = 0;
  var lastError = null;
  var lastHttpStatus = 0;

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

  function getAvplay() {
    try {
      if (global.webapis && global.webapis.avplay &&
          typeof global.webapis.avplay.open === 'function' &&
          typeof global.webapis.avplay.prepareAsync === 'function') {
        return global.webapis.avplay;
      }
    } catch (error) {
      log('warn', 'AVPlay lookup failed: ' + (error && error.message ? error.message : String(error)));
    }
    return null;
  }

  function getActiveApi() {
    return nativeApi || getAvplay();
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

  /* ---- DOM / display area ---------------------------------------------- */

  function ensureDom() {
    if (!global.document) {
      return false;
    }
    if (!container || !global.document.documentElement.contains(container)) {
      container = global.document.getElementById('player-container');
      videoEl = global.document.getElementById('player-video');
      objectEl = global.document.getElementById('av-player');
    }
    if (!container || !videoEl) {
      return false;
    }
    if (!objectEl || !videoEl.contains(objectEl)) {
      objectEl = global.document.createElement('object');
      objectEl.id = 'av-player';
      objectEl.className = 'av-player';
      objectEl.setAttribute('type', 'application/avplayer');
      objectEl.setAttribute('tabindex', '-1');
      videoEl.appendChild(objectEl);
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
         native video surface. */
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
    var vw = viewportWidth();
    var vh = viewportHeight();
    var cssLeft;
    var cssTop;
    var cssWidth;
    var cssHeight;
    var virtualX;
    var virtualY;
    var virtualWidth;
    var virtualHeight;

    if (displayMode === 'fullscreen') {
      cssLeft = 0;
      cssTop = 0;
      cssWidth = vw;
      cssHeight = vh;
      virtualX = 0;
      virtualY = 0;
      virtualWidth = BASE_WIDTH;
      virtualHeight = BASE_HEIGHT;
      objectEl.style.left = '0px';
      objectEl.style.top = '0px';
      objectEl.style.width = '100%';
      objectEl.style.height = '100%';
    } else {
      var rect = previewRect();
      if (!rect) {
        /* There is no preview surface to cover. Keep the object hidden until
           a frame exists rather than painting over the whole app. */
        objectEl.style.left = '0px';
        objectEl.style.top = '0px';
        objectEl.style.width = '0px';
        objectEl.style.height = '0px';
        return;
      }
      cssLeft = rect.left;
      cssTop = rect.top;
      cssWidth = rect.width;
      cssHeight = rect.height;
      virtualX = cssLeft * (BASE_WIDTH / vw);
      virtualY = cssTop * (BASE_HEIGHT / vh);
      virtualWidth = cssWidth * (BASE_WIDTH / vw);
      virtualHeight = cssHeight * (BASE_HEIGHT / vh);
      objectEl.style.left = Math.round(cssLeft) + 'px';
      objectEl.style.top = Math.round(cssTop) + 'px';
      objectEl.style.width = Math.round(cssWidth) + 'px';
      objectEl.style.height = Math.round(cssHeight) + 'px';
    }

    if (nativeOpen) {
      var api = getActiveApi();
      if (api) {
        try {
          api.setDisplayRect(
            Math.round(virtualX),
            Math.round(virtualY),
            Math.round(virtualWidth),
            Math.round(virtualHeight)
          );
        } catch (error) {
          log('warn', 'AVPlay setDisplayRect failed: ' +
            (error && error.message ? error.message : String(error)));
        }
      }
    }
  }

  function onResize() {
    if (!initialized || !nativeOpen) {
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

  /**
   * Release the native AVPlay instance and invalidate all callbacks from the
   * previous stream. This is the only place that calls stop() and close().
   */
  function releaseCurrent() {
    clearPrepareTimer();
    clearStableTimer();
    cancelPendingPrepare();
    var api = getActiveApi();
    if (api && nativeOpen) {
      try {
        api.stop();
      } catch (stopError) {
        /* stop() throws when the instance is already NONE; harmless. */
      }
      try {
        api.close();
      } catch (closeError) {
        log('warn', 'AVPlay close failed: ' +
          (closeError && closeError.message ? closeError.message : String(closeError)));
      }
    }
    nativeApi = null;
    session++;
    nativeOpen = false;
    prepared = false;
    playStarted = false;
    return session;
  }

  function classifyAvPlayError(eventType) {
    var type = String(eventType === null || eventType === undefined ? '' : eventType);
    if (type.indexOf('NOT_SUPPORTED') !== -1) {
      return makeError(type || 'PLAYER_ERROR_NOT_SUPPORTED_FILE',
        'errors.unsupportedStream', false, false);
    }
    if (type === 'PLAYER_ERROR_NO_SUCH_FILE' || type === 'PLAYER_ERROR_INVALID_URI') {
      return makeError(type, 'errors.channelUnavailable', false, false);
    }
    if (type === 'PLAYER_ERROR_CONNECTION_FAILED') {
      if (lastHttpStatus === 404 || lastHttpStatus === 410 ||
          lastHttpStatus === 401 || lastHttpStatus === 403) {
        return makeError(type, 'errors.channelUnavailable', false, true);
      }
      return makeError(type,
        networkOffline ? 'errors.networkLost' : 'errors.channelUnavailable',
        true, true);
    }
    if (type === 'PLAYER_ERROR_NONE') {
      return makeError(type, 'errors.playerFailed', false, false);
    }
    return makeError(type || 'PLAYER_ERROR_GENEREIC',
      'errors.playerFailed', false, false);
  }

  function classifyPrepareError(errorType) {
    var type = String(errorType === null || errorType === undefined ? '' : errorType);
    if (type.indexOf('NotSupported') !== -1) {
      return makeError('prepare:' + type, 'errors.unsupportedStream', false, false);
    }
    if (type.indexOf('InvalidAccess') !== -1) {
      return makeError('prepare:' + type,
        networkOffline ? 'errors.networkLost' : 'errors.channelUnavailable',
        true, true);
    }
    if (type.indexOf('InvalidValues') !== -1) {
      return makeError('prepare:' + type, 'errors.channelUnavailable', false, false);
    }
    if (type.indexOf('InvalidState') !== -1) {
      return makeError('prepare:' + type, 'errors.playerFailed', false, false);
    }
    return makeError('prepare:' + (type || 'UnknownError'),
      'errors.playerFailed', false, false);
  }

  function classifyThrown(error) {
    var name = error && error.name ? String(error.name) : '';
    var message = error && error.message ? String(error.message) : '';
    var text = name + ' ' + message;
    if (text.indexOf('NotSupported') !== -1) {
      return makeError('exception:' + name, 'errors.unsupportedStream', false, false);
    }
    if (text.indexOf('InvalidValues') !== -1 || text.indexOf('InvalidUri') !== -1) {
      return makeError('exception:' + name, 'errors.channelUnavailable', false, false);
    }
    if (text.indexOf('InvalidAccess') !== -1) {
      return makeError('exception:' + name,
        networkOffline ? 'errors.networkLost' : 'errors.channelUnavailable',
        true, true);
    }
    return makeError('exception:' + (name || 'Error'), 'errors.playerFailed', false, false);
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

  /**
   * Handle a stream failure for the current session. Settles any pending
   * prepare(), releases the native player, then either schedules one of the
   * limited reconnects or reports a final error.
   */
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
      log('warn', 'playback failed (' + (error.code || 'error') + '), retry ' +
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

  /* ---- native listener -------------------------------------------------- */

  function createListener(token) {
    return {
      onbufferingstart: function () {
        if (token !== session) {
          return;
        }
        setStatus('buffering');
      },

      onbufferingprogress: function (percent) {
        if (token !== session) {
          return;
        }
        if (events) {
          events.emit('player:buffering', {
            channel: currentChannel,
            percent: Number(percent) || 0
          });
        }
      },

      onbufferingcomplete: function () {
        if (token !== session) {
          return;
        }
        if (playStarted && status !== 'paused' && status !== 'reconnecting') {
          setStatus('playing');
        }
      },

      oncurrentplaytime: function (currentTime) {
        if (token !== session) {
          return;
        }
        if (playStarted && status !== 'playing' && status !== 'paused' &&
            status !== 'reconnecting' && status !== 'ended' && status !== 'error') {
          setStatus('playing');
        }
      },

      onstreamcompleted: function () {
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
      },

      onerror: function (eventType) {
        if (token !== session) {
          return;
        }
        finishFailure(token, classifyAvPlayError(eventType));
      },

      onerrormsg: function (eventType, errorMessage) {
        if (token !== session) {
          return;
        }
        log('warn', 'AVPlay error ' + String(eventType) + ': ' + String(errorMessage));
      },

      onevent: function (eventType, eventData) {
        if (token !== session) {
          return;
        }
        if (eventType === 'PLAYER_MSG_HTTP_ERROR_CODE') {
          var match = String(eventData === null || eventData === undefined ? '' : eventData)
            .match(/\b(\d{3})\b/);
          if (match) {
            lastHttpStatus = Number(match[1]);
          }
        }
      },

      ondrmevent: function (drmEvent, drmData) {
        if (token !== session) {
          return;
        }
        log('warn', 'AVPlay DRM event: ' + String(drmEvent));
      }
    };
  }

  /* ---- playback sequence ------------------------------------------------ */

  /**
   * Low-level open: releases the previous stream, creates a new AVPlay
   * instance for url, attaches the listener and display rectangle. It does
   * not prepare or play; call prepare() and play() afterwards, or use
   * playChannel() which does the whole sequence.
   *
   * @param {string} url http(s) stream URL.
   * @param {Object} options { channel: channelObject, mode: 'preview'|'fullscreen' }
   * @returns {Promise} resolves when the instance is in the IDLE state.
   */
  function open(url, options) {
    var opts = options || {};
    return new Promise(function (resolve, reject) {
      var api = getAvplay();
      if (!api) {
        var unavailable = makeError('avplay-unavailable', 'errors.playerUnavailable',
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
      lastHttpStatus = 0;
      updateModeClasses();
      /* Make the native surface visible before AVPlay is opened so the TV
         engine creates the video object in a displayed container. */
      setContainerVisible(true);

      var token = releaseCurrent();
      try {
        api.open(url);
        nativeApi = api;
        nativeOpen = true;
        api.setListener(createListener(token));
        applyDisplayRect();
        try {
          api.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
        } catch (displayMethodError) {
          log('warn', 'AVPlay setDisplayMethod failed: ' +
            (displayMethodError && displayMethodError.message
              ? displayMethodError.message
              : String(displayMethodError)));
        }
      } catch (error) {
        var classified = classifyThrown(error);
        finishFailure(token, classified);
        reject(classified);
        return;
      }

      setStatus('opening');
      resolve({ status: 'opened' });
    });
  }

  /**
   * Low-level asynchronous prepare with a timeout. Rejects when preparation
   * fails, times out, or the session is replaced.
   */
  function prepare() {
    return new Promise(function (resolve, reject) {
      var api = getActiveApi();
      var token = session;

      if (!api || !nativeOpen || !currentUrl) {
        var invalid = !api
          ? makeError('avplay-unavailable', 'errors.playerUnavailable', false, false)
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
      try {
        api.prepareAsync(function () {
          if (token !== session) {
            return;
          }
          clearPrepareTimer();
          prepared = true;
          settlePrepare(token, null);
        }, function (errorType) {
          if (token !== session) {
            return;
          }
          finishFailure(token, classifyPrepareError(errorType));
        });
      } catch (error) {
        finishFailure(token, classifyThrown(error));
      }
    });
  }

  /**
   * Start or resume playback. Requires a prepared instance.
   */
  function play() {
    var api = getActiveApi();
    if (!api || !nativeOpen || !prepared) {
      return false;
    }
    if (status === 'playing') {
      return true;
    }
    try {
      api.play();
    } catch (error) {
      finishFailure(session, classifyThrown(error));
      return false;
    }
    playStarted = true;
    setStatus('playing');
    startStableTimer();
    return true;
  }

  function pause() {
    var api = getActiveApi();
    if (!api || !nativeOpen) {
      return false;
    }
    if (status === 'paused') {
      return true;
    }
    if (status !== 'playing') {
      return false;
    }
    try {
      api.pause();
    } catch (error) {
      finishFailure(session, classifyThrown(error));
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

  /**
   * Stop playback and destroy the native instance. The selected channel is
   * kept so the UI can still show its details, but no resources stay open.
   */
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

  /**
   * Main entry point used by screens: open + prepare + play a channel with
   * the same lifecycle and retry rules as a reconnected stream.
   *
   * @param {Object} channel { id, name, url, ... }
   * @param {Object} options { mode: 'preview'|'fullscreen', frame: element }
   * @returns {Promise} resolves true when playback was started.
   */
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
    lastHttpStatus = 0;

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
    if (!getAvplay()) {
      failImmediately(makeError('avplay-unavailable', 'errors.playerUnavailable',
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

  /**
   * Display area: 'preview' (mini) or 'fullscreen'. The object element style
   * and AVPlay's virtual 1920x1080 rectangle are updated together, as the
   * Samsung guide requires.
   */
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
    if (displayMode === 'preview' && nativeOpen) {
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
        /* AVPlay may simply stall while the network is gone without firing
           an error. Reopen the stream so recovery does not depend on that. */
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
        /* A playlist refresh/delete can remove the channel that is playing. */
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
    isAvailable: function () {
      return !!getAvplay();
    },

    /* Core AVPlay lifecycle (also usable independently of the UI). */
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
