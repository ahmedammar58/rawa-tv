/* ==========================================================================
   RAWA TV — components/toast.js
   Short, non-blocking messages (Section 3.7). Toasts never take focus: on a
   TV an unexpected focus change is disorienting, so they are purely visual
   confirmation and the focus ring stays where the user left it.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};

  var DEFAULT_DURATION = 3000;
  var MAX_VISIBLE = 3;

  var container = null;
  var live = [];   // [{ element, timer }]

  function ensureContainer() {
    if (container && document.documentElement.contains(container)) {
      return container;
    }
    container = document.getElementById('toast-container');
    return container;
  }

  function remove(entry) {
    var index;
    if (!entry) {
      return;
    }
    if (entry.timer) {
      global.clearTimeout(entry.timer);
      entry.timer = null;
    }
    for (index = 0; index < live.length; index++) {
      if (live[index] === entry) {
        live.splice(index, 1);
        break;
      }
    }
    if (entry.element && entry.element.parentNode) {
      entry.element.parentNode.removeChild(entry.element);
    }
  }

  function trimOverflow() {
    while (live.length > MAX_VISIBLE) {
      remove(live[0]);
    }
  }

  /**
   * Show a toast.
   * @param {string} text Message, already translated.
   * @param {Object} options { kind: 'info'|'success'|'error'|'warning',
   *                           duration: ms, sticky: boolean }
   * @returns {Object} handle with dismiss().
   */
  function show(text, options) {
    var opts = options || {};
    var root = ensureContainer();
    var element;
    var label;
    var entry;
    var duration;

    if (!root || !text) {
      return { dismiss: function noop() {} };
    }

    element = document.createElement('div');
    element.className = 'toast toast--' + (opts.kind || 'info');
    element.setAttribute('role', 'status');

    label = document.createElement('span');
    label.className = 'toast__text';
    label.textContent = text;
    element.appendChild(label);

    root.appendChild(element);

    entry = { element: element, timer: null };
    live.push(entry);
    trimOverflow();

    duration = typeof opts.duration === 'number' ? opts.duration : DEFAULT_DURATION;
    if (!opts.sticky) {
      entry.timer = global.setTimeout(function () {
        remove(entry);
      }, duration);
    }

    return {
      dismiss: function () {
        remove(entry);
      }
    };
  }

  /** Remove every visible toast (used when leaving a screen or resetting). */
  function clear() {
    while (live.length) {
      remove(live[0]);
    }
  }

  RAWA.toast = {
    show: show,
    clear: clear,
    /** Convenience wrappers used by the screens. */
    success: function (text, duration) {
      return show(text, { kind: 'success', duration: duration });
    },
    error: function (text, duration) {
      return show(text, { kind: 'error', duration: duration });
    },
    warning: function (text, duration) {
      return show(text, { kind: 'warning', duration: duration });
    },
    info: function (text, duration) {
      return show(text, { kind: 'info', duration: duration });
    }
  };
}(window));
