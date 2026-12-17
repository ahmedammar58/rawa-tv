/* ==========================================================================
   RAWA TV — services/network.js
   Fetching with a timeout, online/offline detection and a small, stable set
   of error codes (Section 3.5).

   The rest of the app never sees a browser/network exception directly. Every
   failure is an Error carrying:
       code       'invalid-url' | 'offline' | 'timeout' | 'http' |
                  'blocked' | 'network'
       messageKey an i18n key safe to show to the viewer
       status     HTTP status, when there is one

   fetch() is preferred; if the engine lacks it, XMLHttpRequest is used. The
   TV engine has no AbortController, so a timeout simply ignores the response
   when it arrives later.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var DEFAULT_TIMEOUT = 20000;
  var online = true;
  var initialized = false;

  function detectOnline() {
    if (global.navigator && typeof global.navigator.onLine === 'boolean') {
      return global.navigator.onLine;
    }
    return true;
  }

  function messageKeyFor(code) {
    switch (code) {
      case 'invalid-url':
        return 'errors.invalidUrl';
      case 'timeout':
        return 'errors.timeout';
      case 'offline':
        return 'errors.networkLost';
      default:
        return 'errors.downloadFailed';
    }
  }

  function createError(code, extra) {
    var error = new Error(messageKeyFor(code));
    var key;
    error.code = code;
    error.messageKey = messageKeyFor(code);
    if (extra) {
      for (key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) {
          error[key] = extra[key];
        }
      }
    }
    return error;
  }

  function onOnline() {
    online = true;
    if (RAWA.events) {
      RAWA.events.emit('network:online', {});
      RAWA.events.emit('network:status', { online: true });
    }
  }

  function onOffline() {
    online = false;
    if (RAWA.events) {
      RAWA.events.emit('network:offline', {});
      RAWA.events.emit('network:status', { online: false });
    }
  }

  /** Start listening for browser online/offline events. Safe to call twice. */
  function init() {
    if (initialized) {
      return;
    }
    online = detectOnline();
    if (global.addEventListener) {
      global.addEventListener('online', onOnline, false);
      global.addEventListener('offline', onOffline, false);
    }
    initialized = true;
  }

  function dispose() {
    if (!initialized) {
      return;
    }
    if (global.removeEventListener) {
      global.removeEventListener('online', onOnline, false);
      global.removeEventListener('offline', onOffline, false);
    }
    initialized = false;
  }

  function isOnline() {
    return online && detectOnline();
  }

  function isValidUrl(url) {
    return typeof url === 'string' && /^https?:\/\/[^\s]+$/i.test(url);
  }

  function classifyHttpStatus(status) {
    if (status === 401 || status === 403 || status === 451) {
      return createError('blocked', { status: status });
    }
    return createError('http', { status: status });
  }

  /* ---- fetch implementation --------------------------------------------- */

  function fetchWithFetch(url, options, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = null;
      var request;

      function finish(error, value) {
        if (settled) {
          return;
        }
        settled = true;
        if (timer) {
          global.clearTimeout(timer);
          timer = null;
        }
        if (error) {
          reject(error);
        } else {
          resolve(value);
        }
      }

      timer = global.setTimeout(function () {
        finish(createError('timeout'));
      }, timeoutMs);

      try {
        request = global.fetch(url, {
          method: 'GET',
          headers: options.headers || {},
          mode: 'cors',
          cache: 'no-store',
          credentials: 'omit'
        });
      } catch (error) {
        finish(createError('network', { cause: error }));
        return;
      }

      Promise.resolve(request).then(function (response) {
        if (!response) {
          finish(createError('network'));
          return;
        }
        if (!response.ok) {
          finish(classifyHttpStatus(response.status));
          return;
        }
        return response.text().then(function (text) {
          finish(null, { text: text, status: response.status || 200, url: url });
        }, function () {
          finish(createError('network'));
        });
      }, function () {
        finish(createError('network'));
      });
    });
  }

  /* ---- XMLHttpRequest fallback ------------------------------------------ */

  function fetchWithXhr(url, options, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = null;
      var xhr;

      function finish(error, value) {
        if (settled) {
          return;
        }
        settled = true;
        if (timer) {
          global.clearTimeout(timer);
          timer = null;
        }
        if (error) {
          reject(error);
        } else {
          resolve(value);
        }
      }

      try {
        xhr = new global.XMLHttpRequest();
        xhr.open('GET', url, true);
      } catch (error) {
        finish(createError('network', { cause: error }));
        return;
      }

      timer = global.setTimeout(function () {
        finish(createError('timeout'));
        try {
          xhr.abort();
        } catch (error) {
          /* ignore abort failure */
        }
      }, timeoutMs);

      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) {
          finish(null, {
            text: xhr.responseText || '',
            status: xhr.status,
            url: url
          });
        } else if (xhr.status === 0) {
          finish(createError('network'));
        } else {
          finish(classifyHttpStatus(xhr.status));
        }
      };
      xhr.onerror = function () {
        finish(createError('network'));
      };
      xhr.onabort = function () {
        finish(createError('network'));
      };
      xhr.ontimeout = function () {
        finish(createError('timeout'));
      };

      try {
        xhr.send();
      } catch (error) {
        finish(createError('network', { cause: error }));
      }
    });
  }

  /**
   * Download text from a URL.
   * @param {string} url http(s) URL.
   * @param {Object} options { timeout: ms, headers: {} }
   * @returns {Promise} resolves { text, status, url }, rejects a classified Error.
   */
  function fetchText(url, options) {
    var opts = options || {};
    var timeoutMs = typeof opts.timeout === 'number' && opts.timeout > 0
      ? opts.timeout
      : DEFAULT_TIMEOUT;

    if (!isValidUrl(url)) {
      return Promise.reject(createError('invalid-url'));
    }
    if (!isOnline()) {
      return Promise.reject(createError('offline'));
    }
    if (typeof global.fetch === 'function') {
      return fetchWithFetch(url, opts, timeoutMs);
    }
    return fetchWithXhr(url, opts, timeoutMs);
  }

  RAWA.network = {
    init: init,
    dispose: dispose,
    isOnline: isOnline,
    isValidUrl: isValidUrl,
    fetchText: fetchText,
    messageKeyFor: messageKeyFor,
    createError: createError,
    DEFAULT_TIMEOUT: DEFAULT_TIMEOUT
  };
}(window));
