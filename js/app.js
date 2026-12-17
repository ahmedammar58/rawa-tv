/* ==========================================================================
   RAWA TV — js/app.js
   Entry point. Boot order (Section 3.4 of RAWA-TV.md):
     load storage -> load settings -> register remote keys ->
     init focus manager -> init router -> open Home.

   Phase 4 boots from services/storage.js. The state events are wired to the
   storage service here (the composition root) so core/state.js stays free of
   storage dependencies and every screen action is persisted automatically.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;
  var VERSION = '1.0.0';

  RAWA.version = VERSION;

  var booted = false;
  var splashTimer = null;

  /* ---- loader ----------------------------------------------------------- */

  function hideSplash() {
    var splash = document.getElementById('splash');
    if (!splash) {
      return;
    }
    if ((' ' + splash.className + ' ').indexOf(' is-hiding ') !== -1) {
      return;
    }
    splash.className = splash.className ? splash.className + ' is-hiding' : 'is-hiding';
    global.setTimeout(function () {
      if (splash.parentNode) {
        splash.parentNode.removeChild(splash);
      }
    }, 500);
  }

  function setLoaderVisible(visible, text) {
    if (visible) {
      RAWA.loader.show(text || t('app.loading'));
    } else {
      RAWA.loader.hide();
    }
  }

  function showBootError(error) {
    RAWA.loader.error(t('app.bootError'));
    if (global.console && global.console.error) {
      global.console.error('[app] boot failed: ' + (error && error.message ? error.message : String(error)));
    }
  }

  /* ---- interface scale -------------------------------------------------- */

  /**
   * Apply Settings > حجم الخط. Levels 2 and 3 redefine the font-size tokens
   * in tokens.css; nothing else in the app needs to know about it.
   */
  function applyFontLevel() {
    var level = Number(RAWA.state.getSetting('fontSizeLevel'));
    if (!level || level < 1) {
      level = 1;
    }
    if (level > 3) {
      level = 3;
    }
    if (document.documentElement) {
      document.documentElement.setAttribute('data-font-level', String(level));
    }
  }

  /* ---- remote action routing -------------------------------------------- */

  function activateCurrent() {
    var element = RAWA.focusManager.getCurrent();
    if (!element) {
      return false;
    }
    if (typeof element.click === 'function') {
      element.click();
      return true;
    }
    return false;
  }

  function isModalOpen() {
    return !!((RAWA.keyboard && RAWA.keyboard.isOpen && RAWA.keyboard.isOpen()) ||
      (RAWA.dialog && RAWA.dialog.isOpen && RAWA.dialog.isOpen()));
  }

  function isFullscreenPlayback() {
    return !!(RAWA.player && typeof RAWA.player.isFullscreen === 'function' &&
      RAWA.player.isFullscreen());
  }

  /**
   * Play/Pause/Stop are delivered to the AVPlay wrapper. The event is still
   * emitted first so other modules (and tests) keep the same contract as
   * before the player existed.
   */
  function handlePlayerCommand(action) {
    RAWA.events.emit('player:command', { action: action });
    if (!RAWA.player || typeof RAWA.player.handleCommand !== 'function') {
      return false;
    }
    return RAWA.player.handleCommand(action);
  }

  function exitApp() {
    try {
      if (global.tizen && global.tizen.application && global.tizen.application.getCurrentApplication) {
        global.tizen.application.getCurrentApplication().exit();
        return;
      }
    } catch (error) {
      if (global.console && global.console.warn) {
        global.console.warn('[app] tizen exit failed, falling back to window.close()');
      }
    }
    global.close();
  }

  function confirmExit() {
    RAWA.dialog.open({
      title: t('app.exitTitle'),
      text: t('app.exitText'),
      buttons: [
        { label: t('app.exitConfirm'), kind: 'primary', onSelect: exitApp },
        { label: t('common.cancel'), kind: 'secondary' }
      ]
    });
  }

  /**
   * Back sequence (Section 8): close keyboard -> close dialog -> leave
   * fullscreen -> previous screen -> ask before exiting on Home.
   * The keyboard is checked first because it is the topmost layer.
   */
  function handleBack() {
    if (RAWA.keyboard.isOpen()) {
      RAWA.keyboard.close(true);
      return true;
    }
    if (RAWA.dialog.isOpen()) {
      RAWA.dialog.close();
      return true;
    }
    if (isFullscreenPlayback()) {
      RAWA.player.exitFullscreen();
      return true;
    }
    if (RAWA.router.back()) {
      return true;
    }
    confirmExit();
    return true;
  }

  /**
   * Every remote key arrives here as an action name.
   * Returns true when the action was consumed.
   */
  function handleAction(action) {
    /* In fullscreen the underlying screen is not the navigation target:
       OK opens the in-player channel list, Up/Down switch channels, Info
       toggles the info bar, Back leaves. While the channel list is open it
       owns the arrow keys and OK so the viewer can browse without stopping
       the stream. A dialog or keyboard still owns focus first. */
    if (isFullscreenPlayback() && !isModalOpen()) {
      if (RAWA.channelBrowser && RAWA.channelBrowser.isOpen()) {
        switch (action) {
          case 'UP':
          case 'DOWN':
          case 'LEFT':
          case 'RIGHT':
            RAWA.focusManager.move(action.toLowerCase());
            return true;
          case 'OK':
            return activateCurrent();
          case 'BACK':
          case 'EXIT':
            RAWA.channelBrowser.close();
            return true;
          case 'INFO':
            RAWA.playerOverlay.toggle();
            return true;
          case 'CH_UP':
            RAWA.channelBrowser.close();
            RAWA.events.emit('channel:switch', { direction: 1 });
            return true;
          case 'CH_DOWN':
            RAWA.channelBrowser.close();
            RAWA.events.emit('channel:switch', { direction: -1 });
            return true;
        }
        /* PLAY/PAUSE/STOP fall through to the normal handlers. */
      } else {
        switch (action) {
          case 'UP':
            RAWA.events.emit('channel:switch', { direction: 1 });
            return true;
          case 'DOWN':
            RAWA.events.emit('channel:switch', { direction: -1 });
            return true;
          case 'LEFT':
          case 'RIGHT':
            return true;
          case 'OK':
            if (RAWA.channelBrowser && typeof RAWA.channelBrowser.open === 'function') {
              RAWA.channelBrowser.open();
              return true;
            }
            RAWA.playerOverlay.toggle();
            return true;
          case 'INFO':
            RAWA.playerOverlay.toggle();
            return true;
          case 'BACK':
          case 'EXIT':
            RAWA.player.exitFullscreen();
            return true;
        }
      }
    }

    switch (action) {
      case 'UP':
      case 'DOWN':
      case 'LEFT':
      case 'RIGHT':
        RAWA.focusManager.move(action.toLowerCase());
        return true;
      case 'OK':
        return activateCurrent();
      case 'BACK':
      case 'EXIT':
        return handleBack();
      case 'PLAY':
      case 'PAUSE':
      case 'PLAY_PAUSE':
      case 'STOP':
        return handlePlayerCommand(action);
      case 'CH_UP':
        RAWA.events.emit('channel:switch', { direction: 1 });
        return true;
      case 'CH_DOWN':
        RAWA.events.emit('channel:switch', { direction: -1 });
        return true;
      case 'INFO':
        RAWA.events.emit('player:info');
        return true;
      default:
        // NUM_x and unknown keys are deliberately not consumed.
        return false;
    }
  }

  /* ---- settings side effects -------------------------------------------- */

  function watchSettings() {
    RAWA.events.on('state:settingChanged', function (payload) {
      if (payload && (payload.key === 'fontSizeLevel' || payload.key === 'all')) {
        applyFontLevel();
      }
    });
    RAWA.events.on('state:settingsReset', applyFontLevel);
  }

  /**
   * User-visible playback failures and connection loss. In fullscreen the
   * player's own message panel is the primary notice; in the Live TV preview
   * a toast makes the error impossible to miss.
   */
  function watchPlaybackFeedback() {
    RAWA.events.on('player:error', function (payload) {
      if (!payload || !RAWA.toast) {
        return;
      }
      if (isFullscreenPlayback()) {
        return;
      }
      RAWA.toast.error(t(payload.messageKey || 'errors.playerFailed'), 5000);
    });

    /* Chrome blocks unmuted autoplay on a fresh page load. The browser player
       retries muted so the startup channel still opens, then tells the viewer
       how to turn the sound on. */
    RAWA.events.on('player:muted', function (payload) {
      if (!payload || payload.autoplay !== true || payload.muted !== true ||
          !RAWA.toast) {
        return;
      }
      RAWA.toast.warning(t('player.autoplayMuted'), 7000);
    });

    RAWA.events.on('network:status', function (payload) {
      if (payload && payload.online === false && RAWA.player &&
          typeof RAWA.player.isActive === 'function' && RAWA.player.isActive() &&
          RAWA.toast) {
        RAWA.toast.warning(t('errors.networkLost'), 5000);
      }
    });
  }

  /**
   * TV-style startup: tune straight into the last watched channel, or the
   * first channel in the list on a fresh install. No Home screen in between.
   * Returns false only when there is no channel to open at all.
   */
  function openStartupChannel() {
    var lastId = RAWA.state.getSetting('lastChannelId');
    var channel = lastId ? RAWA.state.getChannelById(lastId) : null;
    if (!channel && RAWA.state.channels && RAWA.state.channels.length) {
      channel = RAWA.state.channels[0];
    }
    if (!channel) {
      return false;
    }
    return RAWA.router.navigate('live-tv', {
      channelId: channel.id,
      categoryId: 'all'
    }) === true;
  }

  /* ---- persistence side effects ----------------------------------------- */

  function persistSettings() {
    if (RAWA.storage) {
      RAWA.storage.saveSettings(RAWA.state.settings);
    }
  }

  function persistPlaylists() {
    if (RAWA.storage) {
      RAWA.storage.savePlaylists(RAWA.state.playlists);
    }
  }

  function persistChannels() {
    if (RAWA.storage) {
      RAWA.storage.saveChannels(RAWA.state.channels);
    }
  }

  function persistFavorites() {
    if (RAWA.storage) {
      RAWA.storage.saveFavorites(RAWA.state.favorites);
    }
  }

  function persistRecent() {
    if (RAWA.storage) {
      RAWA.storage.saveRecent(RAWA.state.recent);
    }
  }

  /**
   * Persist every real user action. The state module emits one event per
   * collection change, so no screen or service has to remember to save.
   * settingsReset also emits settingChanged with key 'all'; skip that one to
   * avoid writing the same object twice.
   */
  function watchPersistence() {
    if (!RAWA.storage) {
      return;
    }
    RAWA.events.on('state:settingChanged', function (payload) {
      if (payload && payload.key === 'all') {
        return;
      }
      persistSettings();
    });
    RAWA.events.on('state:settingsReset', persistSettings);
    RAWA.events.on('state:playlistsChanged', persistPlaylists);
    RAWA.events.on('state:channelsChanged', persistChannels);
    RAWA.events.on('state:favoritesChanged', persistFavorites);
    RAWA.events.on('state:recentChanged', persistRecent);
  }

  function watchStorageErrors() {
    var lastMessageAt = 0;
    var lastCorruptAt = 0;
    RAWA.events.on('storage:error', function () {
      var now = Date.now();
      if (now - lastMessageAt < 2000) {
        return;
      }
      lastMessageAt = now;
      if (RAWA.toast) {
        RAWA.toast.error(t('errors.saveFailed'), 4000);
      }
    });
    RAWA.events.on('storage:degraded', function () {
      if (RAWA.toast) {
        RAWA.toast.warning(t('errors.storageTrimmed'), 4000);
      }
    });
    RAWA.events.on('storage:corrupt', function () {
      var now = Date.now();
      if (now - lastCorruptAt < 2000) {
        return;
      }
      lastCorruptAt = now;
      if (RAWA.toast) {
        RAWA.toast.warning(t('errors.dataCorrupt'), 5000);
      }
    });
  }

  /* ---- boot ------------------------------------------------------------- */

  function boot() {
    if (booted) {
      return;
    }

    try {
      setLoaderVisible(true, t('app.loading'));

      /* The intro wordmark is visible immediately in index.html. Keep it up
         long enough to be read, then fade it out while the tuned channel
         continues in the player underneath. */
      if (splashTimer) {
        global.clearTimeout(splashTimer);
      }
      splashTimer = global.setTimeout(function () {
        splashTimer = null;
        hideSplash();
      }, 1600);

      // 1-2. Load persisted data and settings. storage.load() always returns
      // a structurally valid payload, falling back to empty defaults.
      RAWA.state.init();
      watchStorageErrors();
      RAWA.state.loadData(RAWA.storage ? RAWA.storage.load() : {});
      applyFontLevel();
      watchSettings();
      watchPersistence();

      // 2b. Network status + repair playlists left mid-download by a crash.
      if (RAWA.network && typeof RAWA.network.init === 'function') {
        RAWA.network.init();
      }
      if (RAWA.playlistService && typeof RAWA.playlistService.init === 'function') {
        RAWA.playlistService.init();
      }

      // 2c. Playback wrapper (AVPlay on the TV, hls.js fallback in a browser);
      // the container stays hidden until a channel plays.
      if (RAWA.player && typeof RAWA.player.init === 'function') {
        RAWA.player.init();
      }
      watchPlaybackFeedback();

      if (RAWA.storage && !RAWA.storage.isAvailable() && RAWA.toast) {
        RAWA.toast.warning(t('errors.storageUnavailable'), 5000);
      }

      // 3. Remote keys.
      RAWA.remoteKeys.init(handleAction);

      // 4. Focus manager.
      RAWA.focusManager.init();

      // 5. Always-on components, then the router.
      RAWA.sidebar.init(document.getElementById('sidebar'));
      RAWA.playerOverlay.init();
      if (RAWA.channelBrowser && typeof RAWA.channelBrowser.init === 'function') {
        RAWA.channelBrowser.init();
      }
      RAWA.router.init(document.getElementById('screen-container'));

      // 6. Tune in immediately. Home stays available from the sidebar, but
      // the app behaves like a satellite receiver: it opens on a channel.
      if (!openStartupChannel()) {
        RAWA.router.navigate('home');
      }

      setLoaderVisible(false);
      booted = true;
      RAWA.events.emit('app:ready', { version: VERSION });
    } catch (error) {
      showBootError(error);
      RAWA.events.emit('app:error', { error: error });
    }
  }

  /* ---- global safety nets ----------------------------------------------- */

  // No context menu on a TV; it would trap the user.
  document.addEventListener('contextmenu', function (event) {
    event.preventDefault();
  }, false);

  global.addEventListener('error', function (event) {
    if (global.console && global.console.error) {
      global.console.error('[app] uncaught error: ' + (event.message || 'unknown'));
    }
  });

  RAWA.app = {
    version: VERSION,
    boot: boot,
    handleAction: handleAction,
    applyFontLevel: applyFontLevel,
    isBooted: function () {
      return booted;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, false);
  } else {
    boot();
  }
}(window));
