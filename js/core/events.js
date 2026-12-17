/* ==========================================================================
   RAWA TV — core/events.js
   Minimal publish/subscribe bus so modules never depend on each other
   directly. ES5 only (no class, no Map/Set) for Tizen 4.0.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var listeners = {};

  /**
   * Subscribe to an event.
   * @param {string} type Event name, or '*' to receive every event.
   * @param {Function} handler Callback receiving (payload, type).
   * @returns {Function} Unsubscribe function.
   */
  function on(type, handler) {
    if (typeof type !== 'string' || typeof handler !== 'function') {
      return function noop() {};
    }
    if (!listeners[type]) {
      listeners[type] = [];
    }
    listeners[type].push(handler);
    return function off() {
      remove(type, handler);
    };
  }

  /** Subscribe for a single delivery. */
  function once(type, handler) {
    var unsubscribe = on(type, function (payload, eventType) {
      unsubscribe();
      handler(payload, eventType);
    });
    return unsubscribe;
  }

  /** Remove a previously registered handler. */
  function remove(type, handler) {
    var bucket = listeners[type];
    if (!bucket) {
      return;
    }
    for (var i = 0; i < bucket.length; i++) {
      if (bucket[i] === handler) {
        bucket.splice(i, 1);
        return;
      }
    }
  }

  /** Remove every handler for one event type, or all events when omitted. */
  function removeAll(type) {
    if (typeof type === 'string') {
      delete listeners[type];
      return;
    }
    listeners = {};
  }

  /**
   * Publish an event. A failing listener must never break the caller, so each
   * handler runs inside try/catch and failures are reported to the logger
   * (logger.js arrives in Phase 4; console is the fallback until then).
   */
  function emit(type, payload) {
    var bucket = listeners[type];
    var index;
    var snapshot;
    var called = 0;

    if (bucket && bucket.length) {
      snapshot = bucket.slice();
      for (index = 0; index < snapshot.length; index++) {
        try {
          snapshot[index](payload, type);
          called++;
        } catch (error) {
          reportListenerError(type, error);
        }
      }
    }

    var wildcard = listeners['*'];
    if (wildcard && wildcard.length) {
      snapshot = wildcard.slice();
      for (index = 0; index < snapshot.length; index++) {
        try {
          snapshot[index](payload, type);
        } catch (wildcardError) {
          reportListenerError(type, wildcardError);
        }
      }
    }

    return called;
  }

  function reportListenerError(type, error) {
    var message = '[events] listener failed for "' + type + '": ' +
      (error && error.message ? error.message : String(error));
    if (global.console && global.console.error) {
      global.console.error(message);
    }
  }

  RAWA.events = {
    on: on,
    once: once,
    off: remove,
    offAll: removeAll,
    emit: emit,
    /** True when at least one handler is registered for the type. */
    has: function (type) {
      return !!(listeners[type] && listeners[type].length);
    }
  };
}(window));
