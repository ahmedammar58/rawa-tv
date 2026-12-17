/* ==========================================================================
   RAWA TV — core/remote-keys.js
   Maps Samsung TV remote key codes to app actions.

   Two input paths are used together:
   1. tizen.tvinputdevice.registerKey() so the TV delivers media/channel keys
      that are not sent to web apps by default (Phase 1 recommended this with
      a keydown fallback because registration is not reliable on every 2018
      firmware).
   2. A plain keydown listener, which always receives arrows/OK/Back.

   Action names are the vocabulary the rest of the app uses:
   UP, DOWN, LEFT, RIGHT, OK, BACK, PLAY, PAUSE, PLAY_PAUSE, STOP,
   CH_UP, CH_DOWN, INFO, NUM_0 .. NUM_9.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};

  /**
   * Tizen key codes. Only codes that are documented for the Samsung TV
   * remote profile are listed (Info = 457; 10233 is MediaTrackNext, NOT Info).
   * The long-press Exit key is intentionally not registered or intercepted:
   * Samsung requires the system to terminate the app on that gesture, while
   * the normal Back key follows the app's own Back sequence.
   */
  var KEY_CODES = {
    13: 'OK',
    19: 'PAUSE',
    37: 'LEFT',
    38: 'UP',
    39: 'RIGHT',
    40: 'DOWN',
    413: 'STOP',
    415: 'PLAY',
    427: 'CH_UP',
    428: 'CH_DOWN',
    457: 'INFO',
    10252: 'PLAY_PAUSE',
    10009: 'BACK'
  };

  /** Fallback for desktop browsers and for engines that only set event.key. */
  var KEY_NAMES = {
    'ArrowUp': 'UP',
    'ArrowDown': 'DOWN',
    'ArrowLeft': 'LEFT',
    'ArrowRight': 'RIGHT',
    'Enter': 'OK',
    'Escape': 'BACK',
    'Backspace': 'BACK',
    'MediaPlayPause': 'PLAY_PAUSE',
    'MediaPlay': 'PLAY',
    'MediaPause': 'PAUSE',
    'MediaStop': 'STOP',
    'ChannelUp': 'CH_UP',
    'ChannelDown': 'CH_DOWN'
  };

  /** Key names the TV only exposes after explicit registration. */
  var REGISTER_KEYS = [
    'MediaPlay',
    'MediaPause',
    'MediaPlayPause',
    'MediaStop',
    'ChannelUp',
    'ChannelDown',
    'Info'
  ];

  var handler = null;
  var attached = false;
  var registeredKeys = [];

  function mapEventToAction(event) {
    var code = event.keyCode || event.which || 0;
    if (KEY_CODES[code]) {
      return KEY_CODES[code];
    }
    if (code >= 48 && code <= 57) {
      return 'NUM_' + (code - 48);
    }
    if (code >= 96 && code <= 105) {
      return 'NUM_' + (code - 96);
    }
    if (event.key && KEY_NAMES[event.key]) {
      return KEY_NAMES[event.key];
    }
    return null;
  }

  /**
   * Ask the TV to deliver the extra remote keys. Registration fails on
   * firmware that does not know a key name, which is expected and harmless:
   * the keydown listener still receives the key when the TV sends it.
   */
  function registerDeviceKeys() {
    var tvinput = null;
    var index;
    var keyName;
    var batch;

    registeredKeys = [];

    try {
      if (global.tizen && global.tizen.tvinputdevice) {
        tvinput = global.tizen.tvinputdevice;
      }
    } catch (error) {
      tvinput = null;
    }

    if (!tvinput || typeof tvinput.registerKey !== 'function') {
      return;
    }

    /* Since 2016 models one batched call is available and shortens startup;
       older firmware falls back to one call per key. */
    if (typeof tvinput.registerKeyBatch === 'function') {
      try {
        tvinput.registerKeyBatch(REGISTER_KEYS.slice());
        registeredKeys = REGISTER_KEYS.slice();
        return;
      } catch (batchError) {
        if (global.console && global.console.warn) {
          global.console.warn('[remote-keys] registerKeyBatch failed, trying keys one by one');
        }
      }
    }

    for (index = 0; index < REGISTER_KEYS.length; index++) {
      keyName = REGISTER_KEYS[index];
      try {
        tvinput.registerKey(keyName);
        registeredKeys.push(keyName);
      } catch (error) {
        if (global.console && global.console.warn) {
          global.console.warn('[remote-keys] registerKey failed for ' + keyName);
        }
      }
    }
  }

  function onKeyDown(event) {
    var action = mapEventToAction(event);
    if (!action) {
      return;
    }

    // Never let the engine scroll the page or trigger browser navigation.
    if (event.preventDefault) {
      event.preventDefault();
    }
    if (event.stopPropagation) {
      event.stopPropagation();
    }

    if (RAWA.events) {
      RAWA.events.emit('remote:' + action, event);
    }
    if (typeof handler === 'function') {
      try {
        handler(action, event);
      } catch (error) {
        if (global.console && global.console.error) {
          global.console.error('[remote-keys] handler failed for ' + action + ': ' +
            (error && error.message ? error.message : String(error)));
        }
      }
    }
  }

  /**
   * Start listening.
   * @param {Function} onAction Called with (action, event) for every key.
   * @returns {Function} dispose function.
   */
  function init(onAction) {
    if (attached) {
      dispose();
    }
    handler = typeof onAction === 'function' ? onAction : null;
    registerDeviceKeys();
    document.addEventListener('keydown', onKeyDown, false);
    attached = true;
    return dispose;
  }

  function dispose() {
    if (!attached) {
      return;
    }
    document.removeEventListener('keydown', onKeyDown, false);
    attached = false;
    handler = null;
  }

  RAWA.remoteKeys = {
    init: init,
    dispose: dispose,
    registerDeviceKeys: registerDeviceKeys,
    /** Exposed for tests: raw key code -> action name. */
    mapEventToAction: mapEventToAction,
    KEY_CODES: KEY_CODES,
    getRegisteredKeys: function () {
      return registeredKeys.slice();
    }
  };
}(window));
