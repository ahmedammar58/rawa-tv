/* ==========================================================================
   RAWA TV — components/player-overlay.js
   Fullscreen info bar (Section 3.7): channel number, name and status, plus
   the channel-switch hint. It hides itself after the delay configured in
   Settings. A separate message panel covers the larger error / reconnect
   cases so the viewer never has to read a disappearing toast.

   The component is driven by events only, so it does not care who owns
   playback:
     state:channelChanged -> new channel shown when fullscreen
     player:status        -> buffering / playing / paused / reconnecting /
                             error / ended text and message panel
     player:modeChanged   -> show/hide the fullscreen bar
     player:info          -> Info/OK pressed, show (or hide) the bar

   In the desktop-browser fallback (HTML5 video + hls.js) the bar also gets
   real Play/Pause and Exit-fullscreen buttons, and moving/clicking the mouse
   reveals it. On the TV it stays an information-only bar.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  var container = null;
  var overlay = null;
  var messageEl = null;
  var messageTextEl = null;
  var messageHintEl = null;
  var nameEl = null;
  var numberEl = null;
  var statusEl = null;
  var hintEl = null;
  var controlsEl = null;
  var channelsEl = null;
  var playPauseEl = null;
  var muteEl = null;
  var exitEl = null;
  var playbackStatus = 'idle';
  var hideTimer = null;
  var visible = false;
  var initialized = false;
  var pointerBound = false;
  var unsubscribers = [];
  var currentStatus = { text: t('player.live'), modifier: 'live' };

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

  function isFullscreen() {
    return !!(container && !container.hidden && hasClass(container, 'fullscreen'));
  }

  function clearTimer() {
    if (hideTimer) {
      global.clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function isBrowserFallback() {
    return !!(RAWA.player && RAWA.player.isBrowserFallback === true);
  }

  function stopEvent(event) {
    if (event && event.preventDefault) {
      event.preventDefault();
    }
    if (event && event.stopPropagation) {
      event.stopPropagation();
    }
  }

  function updateControlState(status) {
    if (status) {
      playbackStatus = status;
    }
    if (playPauseEl) {
      var label;
      if (playbackStatus === 'paused') {
        label = t('player.play');
      } else if (playbackStatus === 'error' || playbackStatus === 'ended' ||
          playbackStatus === 'reconnecting') {
        label = t('common.retry');
      } else {
        label = t('player.pause');
      }
      playPauseEl.textContent = label;
      playPauseEl.disabled = playbackStatus === 'idle' ||
        playbackStatus === 'stopped' || playbackStatus === 'opening' ||
        playbackStatus === 'preparing';
    }
    updateMuteState();
  }

  function updateMuteState() {
    if (!muteEl) {
      return;
    }
    var muted = !!(RAWA.player && typeof RAWA.player.isMuted === 'function' &&
      RAWA.player.isMuted());
    muteEl.textContent = muted ? t('player.unmute') : t('player.mute');
  }

  function onPlayPauseClick() {
    var player = RAWA.player;
    if (!player) {
      return;
    }
    if (playbackStatus === 'paused') {
      if (typeof player.handleCommand === 'function') {
        player.handleCommand('PLAY');
      }
    } else if (playbackStatus === 'error' || playbackStatus === 'ended' ||
        playbackStatus === 'reconnecting') {
      if (typeof player.reconnect === 'function') {
        player.reconnect();
      }
    } else if (typeof player.handleCommand === 'function') {
      player.handleCommand('PAUSE');
    }
  }

  function onExitClick() {
    if (RAWA.player && typeof RAWA.player.exitFullscreen === 'function') {
      RAWA.player.exitFullscreen();
    }
  }

  function onMuteClick() {
    if (RAWA.player && typeof RAWA.player.setMuted === 'function' &&
        typeof RAWA.player.isMuted === 'function') {
      RAWA.player.setMuted(!RAWA.player.isMuted());
    }
  }

  function onChannelsClick() {
    if (RAWA.channelBrowser && typeof RAWA.channelBrowser.toggle === 'function') {
      RAWA.channelBrowser.toggle();
    }
  }

  function createControlButton(label, onClick) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--secondary btn--sm player-control';
    button.setAttribute('tabindex', '-1');
    button.textContent = label;
    button.addEventListener('click', function (event) {
      stopEvent(event);
      onClick();
      /* Keep the bar open for a moment after a control click. If the click
         left fullscreen, show() is a no-op because isFullscreen() is false. */
      if (isFullscreen()) {
        show();
      }
    }, false);
    return button;
  }

  function buildControls() {
    if (!isBrowserFallback() || !overlay) {
      return;
    }
    controlsEl = document.createElement('div');
    controlsEl.className = 'player-overlay__controls';
    controlsEl.setAttribute('role', 'group');
    controlsEl.setAttribute('aria-label', t('player.controls'));

    channelsEl = createControlButton(t('player.channelList'), onChannelsClick);
    playPauseEl = createControlButton(t('player.pause'), onPlayPauseClick);
    muteEl = createControlButton(t('player.mute'), onMuteClick);
    exitEl = createControlButton(t('player.exitFullscreen'), onExitClick);

    controlsEl.appendChild(channelsEl);
    controlsEl.appendChild(playPauseEl);
    controlsEl.appendChild(muteEl);
    controlsEl.appendChild(exitEl);
    overlay.appendChild(controlsEl);
    updateControlState();
  }

  /** Hide the bar after the configured delay (0 = never hide). */
  function scheduleHide() {
    var delay = RAWA.state ? Number(RAWA.state.getSetting('overlayHideDelay')) : 5000;
    var modifier = currentStatus ? currentStatus.modifier : 'live';
    clearTimer();
    if (!delay || delay <= 0) {
      return;
    }
    /* Error and reconnect messages must stay readable until resolved. */
    if (modifier === 'reconnecting' || modifier === 'error' || modifier === 'ended') {
      return;
    }
    hideTimer = global.setTimeout(function () {
      hideTimer = null;
      hide();
    }, delay);
  }

  function build() {
    if (!overlay) {
      return false;
    }
    overlay.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'player-overlay__channel';

    numberEl = document.createElement('span');
    numberEl.className = 'player-overlay__number';
    head.appendChild(numberEl);

    nameEl = document.createElement('span');
    nameEl.className = 'player-overlay__name';
    head.appendChild(nameEl);

    overlay.appendChild(head);

    statusEl = document.createElement('div');
    statusEl.className = 'player-overlay__status player-overlay__status--live';
    overlay.appendChild(statusEl);

    hintEl = document.createElement('div');
    hintEl.className = 'player-overlay__hint';
    hintEl.textContent = t('player.switchHint');
    overlay.appendChild(hintEl);

    buildControls();

    return true;
  }

  function cacheMessageElements() {
    messageEl = document.getElementById('player-message');
    messageTextEl = document.getElementById('player-message-text');
    messageHintEl = document.getElementById('player-message-hint');
  }

  function paintChannel(channel) {
    var number = channel && RAWA.state ? RAWA.state.getChannelNumber(channel.id) : 0;
    if (numberEl) {
      numberEl.textContent = number ? String(number) : '';
    }
    if (nameEl) {
      nameEl.textContent = channel ? (channel.name || '') : '';
    }
  }

  function setStatus(text, modifier) {
    currentStatus = {
      text: text || '',
      modifier: modifier || ''
    };
    if (!statusEl) {
      return;
    }
    statusEl.textContent = currentStatus.text;
    statusEl.className = 'player-overlay__status' +
      (currentStatus.modifier ? ' player-overlay__status--' + currentStatus.modifier : '');
  }

  /** Show the bar, optionally for a specific channel. */
  function show(channel) {
    var target = channel || (RAWA.state ? RAWA.state.currentChannel : null);
    if (!initialized || !target || !overlay || !isFullscreen()) {
      return false;
    }
    if (!overlay.parentNode) {
      return false;
    }
    paintChannel(target);
    setStatus(currentStatus.text, currentStatus.modifier);
    addClass(container, 'overlay-visible');
    visible = true;
    scheduleHide();
    return true;
  }

  function hide() {
    clearTimer();
    if (!container) {
      return false;
    }
    removeClass(container, 'overlay-visible');
    visible = false;
    return true;
  }

  function toggle() {
    if (visible) {
      return hide();
    }
    return show();
  }

  function showMessage(text, hint, modifier) {
    if (!messageEl || !isFullscreen()) {
      return false;
    }
    if (messageTextEl) {
      messageTextEl.textContent = text || '';
    }
    if (messageHintEl) {
      messageHintEl.textContent = hint || '';
      messageHintEl.hidden = !hint;
    }
    messageEl.className = 'player-message' + (modifier ? ' player-message--' + modifier : '');
    messageEl.hidden = false;
    return true;
  }

  function hideMessage() {
    if (messageEl) {
      messageEl.hidden = true;
    }
    return true;
  }

  /* ---- player events ---------------------------------------------------- */

  function onPlayerStatus(payload) {
    if (!payload) {
      return;
    }
    updateControlState(payload.status);
    var status = payload.status;
    var messageKey = payload.messageKey;
    var text;
    var modifier;

    if (status === 'opening' || status === 'preparing' || status === 'buffering') {
      hideMessage();
      setStatus(t('player.buffering'), 'buffering');
      if (isFullscreen()) {
        show();
      }
      return;
    }

    if (status === 'playing') {
      hideMessage();
      setStatus(t('player.live'), 'live');
      if (visible) {
        scheduleHide();
      }
      return;
    }

    if (status === 'paused') {
      hideMessage();
      setStatus(t('player.paused'), 'paused');
      if (isFullscreen()) {
        show();
      }
      return;
    }

    if (status === 'reconnecting') {
      if (messageKey === 'errors.networkLost') {
        text = t('errors.networkLost');
      } else if (payload.attempt) {
        text = t('player.reconnectAttempt', {
          attempt: payload.attempt,
          max: payload.maxAttempts
        });
      } else {
        text = t('player.reconnect');
      }
      modifier = 'reconnecting';
      setStatus(t('player.reconnect'), modifier);
      if (isFullscreen()) {
        show();
        clearTimer();
        showMessage(text, t('player.reconnectHint'), modifier);
      }
      return;
    }

    if (status === 'error') {
      text = t(messageKey || 'errors.playerFailed');
      setStatus(text, 'error');
      if (isFullscreen()) {
        show();
        clearTimer();
        showMessage(text, t('player.errorHint'), 'error');
      } else {
        hideMessage();
      }
      return;
    }

    if (status === 'ended') {
      text = t('player.ended');
      setStatus(text, 'ended');
      if (isFullscreen()) {
        show();
        clearTimer();
        showMessage(text, t('player.errorHint'), 'ended');
      } else {
        hideMessage();
      }
      return;
    }

    if (status === 'stopped' || status === 'idle') {
      hide();
      hideMessage();
    }
  }

  function onModeChanged(payload) {
    if (payload && payload.mode === 'fullscreen') {
      var channel = (RAWA.state && RAWA.state.currentChannel) || null;
      hideMessage();
      if (channel) {
        show(channel);
      }
      /* Entering fullscreen while a retry/error is on screen must keep its
         explanation visible; the status event happened while still in
         preview, when the message panel was intentionally hidden. */
      if (currentStatus.modifier === 'reconnecting') {
        showMessage(currentStatus.text, t('player.reconnectHint'), 'reconnecting');
        clearTimer();
      } else if (currentStatus.modifier === 'error' ||
          currentStatus.modifier === 'ended') {
        showMessage(currentStatus.text, t('player.errorHint'), currentStatus.modifier);
        clearTimer();
      }
    } else {
      hide();
      hideMessage();
    }
  }

  /* ---- pointer support (desktop browser) ------------------------------- */

  function isInsideChannelBrowser(target) {
    var panel = document.getElementById('player-channels');
    return !!(panel && target && panel.contains(target));
  }

  function onContainerMouseMove(event) {
    if (!initialized || !isFullscreen()) {
      return;
    }
    if (event && isInsideChannelBrowser(event.target)) {
      return;
    }
    if (!visible) {
      show();
    } else {
      scheduleHide();
    }
  }

  function onContainerClick(event) {
    if (!initialized || !isFullscreen()) {
      return;
    }
    if (isInsideChannelBrowser(event && event.target)) {
      return;
    }
    if (overlay && event && event.target && overlay.contains(event.target)) {
      /* Clicking the bar itself only keeps it visible; the buttons stop
         propagation and handle their own actions. */
      scheduleHide();
      return;
    }
    /* Clicking the video always reveals the bar. It never falls through to
       the screen underneath because .player-container.fullscreen captures
       pointer events. */
    show();
  }

  function init() {
    if (initialized) {
      return;
    }
    container = document.getElementById('player-container');
    overlay = document.getElementById('player-overlay');
    if (!container || !overlay) {
      return;
    }
    cacheMessageElements();
    build();
    initialized = true;

    if (container.addEventListener && !pointerBound) {
      container.addEventListener('mousemove', onContainerMouseMove, false);
      container.addEventListener('click', onContainerClick, false);
      pointerBound = true;
    }

    if (RAWA.events) {
      unsubscribers.push(RAWA.events.on('state:channelChanged', function (payload) {
        if (payload && payload.channel) {
          show(payload.channel);
        } else {
          hide();
        }
      }));
      unsubscribers.push(RAWA.events.on('player:info', function () {
        toggle();
      }));
      unsubscribers.push(RAWA.events.on('player:status', onPlayerStatus));
      unsubscribers.push(RAWA.events.on('player:muted', function () {
        updateMuteState();
      }));
      unsubscribers.push(RAWA.events.on('player:modeChanged', onModeChanged));
      unsubscribers.push(RAWA.events.on('state:settingChanged', function (payload) {
        if (payload && payload.key === 'overlayHideDelay') {
          scheduleHide();
        }
      }));
    }
  }

  function destroy() {
    var index;
    clearTimer();
    hide();
    hideMessage();
    if (container && pointerBound && container.removeEventListener) {
      container.removeEventListener('mousemove', onContainerMouseMove, false);
      container.removeEventListener('click', onContainerClick, false);
      pointerBound = false;
    }
    for (index = 0; index < unsubscribers.length; index++) {
      unsubscribers[index]();
    }
    unsubscribers = [];
    initialized = false;
  }

  RAWA.playerOverlay = {
    init: init,
    destroy: destroy,
    show: show,
    hide: hide,
    toggle: toggle,
    setStatus: setStatus,
    showMessage: showMessage,
    hideMessage: hideMessage,
    isVisible: function () {
      return visible;
    },
    isFullscreen: isFullscreen
  };
}(window));
