/* ==========================================================================
   RAWA TV — core/router.js
   Screen switching with a Back history.

   A screen is a plain object registered by a js/screens module:
     {
       id: 'home',
       titleKey: 'screens.home.title',   // for logging / sidebar sync
       enter: function (container, params) {},   // build the view
       leave: function () {}                     // cleanup (optional)
     }

   The router owns the single `.screen` element in #screen-container, calls
   leave/enter hooks, then hands focus to the new screen.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var screens = {};
  var history = [];       // [{ id, params }]
  var container = null;
  var current = null;     // { id, element, definition }

  function init(screenContainer) {
    container = screenContainer;
    if (!container) {
      throw new Error('router.init: screen container not found');
    }
    current = null;
    history = [];
  }

  function register(id, definition) {
    if (!id || !definition || typeof definition.enter !== 'function') {
      throw new Error('router.register: invalid screen definition for "' + id + '"');
    }
    definition.id = id;
    screens[id] = definition;
    return definition;
  }

  function notify(type, payload) {
    if (RAWA.events) {
      RAWA.events.emit(type, payload);
    }
  }

  /**
   * Show a screen.
   * @param {string} id Registered screen id.
   * @param {Object} params Screen parameters.
   * @param {Object} options { fromBack: boolean }
   * @returns {boolean} True when the screen was entered.
   */
  function navigate(id, params, options) {
    var optionsUsed = options || {};
    var definition = screens[id];
    var element;
    var index;

    if (!definition) {
      notify('router:error', { message: 'Unknown screen: ' + id, screenId: id });
      return false;
    }
    if (!container) {
      notify('router:error', { message: 'Router not initialised', screenId: id });
      return false;
    }

    // Leave the current screen before touching the DOM it owns.
    if (current) {
      try {
        if (typeof current.definition.leave === 'function') {
          current.definition.leave();
        }
      } catch (leaveError) {
        notify('router:error', { message: 'leave() failed: ' + leaveError.message, screenId: current.id });
      }
      if (current.element && current.element.parentNode) {
        current.element.parentNode.removeChild(current.element);
      }
      if (RAWA.focusManager) {
        RAWA.focusManager.clear();
      }
      current = null;
    }

    element = document.createElement('section');
    element.className = 'screen active';
    element.setAttribute('data-screen', id);
    element.setAttribute('aria-label', definition.title || id);
    container.appendChild(element);

    if (RAWA.state) {
      RAWA.state.setCurrentScreen(id);
    }

    try {
      definition.enter(element, params || {});
    } catch (enterError) {
      notify('router:error', { message: 'enter() failed: ' + enterError.message, screenId: id });
      element.innerHTML = '';
      var errorNode = document.createElement('p');
      errorNode.className = 'screen__empty-text';
      errorNode.textContent = RAWA.i18n ? RAWA.i18n.t('errors.screenFailed') : 'Screen failed to load.';
      element.appendChild(errorNode);
    }

    current = { id: id, element: element, definition: definition };

    // History: Back walks the stack. back() pops before calling navigate, so
    // it passes noPush to avoid re-appending the same entry twice.
    if (!optionsUsed.noPush) {
      if (!history.length || history[history.length - 1].id !== id) {
        history.push({ id: id, params: params || {} });
      } else {
        // Same screen re-entered (e.g. Home after exit prompt): replace params.
        history[history.length - 1] = { id: id, params: params || {} };
      }
    }

    if (RAWA.focusManager) {
      // Give the screen a chance to declare its own starting focus target,
      // otherwise focus the first item of the new screen (not the sidebar).
      var focused = false;
      if (typeof definition.focus === 'function') {
        focused = definition.focus(element) === true;
      }
      if (!focused) {
        focused = RAWA.focusManager.focusZone('screen');
      }
      if (!focused) {
        focused = RAWA.focusManager.focusFirst();
      }
    }

    notify('router:changed', { screenId: id, params: params || {} });
    return true;
  }

  /**
   * Go to the previous screen.
   * @returns {boolean} False when there is no previous screen.
   */
  function back() {
    if (history.length <= 1) {
      return false;
    }
    history.pop();
    var previous = history[history.length - 1];
    return navigate(previous.id, previous.params, { fromBack: true, noPush: true });
  }

  /** Replace the current screen without growing the history. */
  function replace(id, params) {
    if (history.length) {
      history.pop();
    }
    return navigate(id, params);
  }

  function getCurrent() {
    return current ? current.id : null;
  }

  function getHistory() {
    return history.slice();
  }

  function has(id) {
    return !!screens[id];
  }

  function canGoBack() {
    return history.length > 1;
  }

  RAWA.router = {
    init: init,
    register: register,
    navigate: navigate,
    replace: replace,
    back: back,
    getCurrent: getCurrent,
    getHistory: getHistory,
    canGoBack: canGoBack,
    has: has
  };
}(window));
