/* ==========================================================================
   RAWA TV — services/logger.js
   Debug logging that can be switched off (Section 3.5).

   Every string passed to the logger is sanitised first: playlist/stream URLs
   are reduced to "scheme://host/***" and credential-like query parameters are
   masked. This is the one place in the app where a URL could accidentally end
   up in a console log or a crash report, so masking happens automatically
   instead of relying on every caller to remember it.

   ES5 only, no dependencies except an optional global console.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var enabled = true;
  var MAX_ARGUMENT_LENGTH = 2000;

  var URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;
  var CREDENTIAL_PATTERN = /\b(token|access_token|password|passwd|pwd|secret|api[_-]?key|signature|sig|auth|username|user)=([^&\s]+)/gi;

  /**
   * Reduce a URL to its scheme and host. Path, query string, fragment and
   * user:password@ credentials are all removed.
   * @param {string} url
   * @returns {string}
   */
  function maskUrl(url) {
    var text = String(url === null || url === undefined ? '' : url).replace(/^\s+|\s+$/g, '');
    var match = text.match(/^([a-z][a-z0-9+.-]*):\/\/([^\/?#]*)/i);
    var authority;
    var hostPart;
    var atIndex;

    if (!match) {
      return '[redacted-url]';
    }
    authority = match[2];
    /* Drop user:password@ if present, then drop an @ left in a malformed URL. */
    atIndex = authority.lastIndexOf('@');
    if (atIndex !== -1) {
      authority = authority.substring(atIndex + 1);
    }
    hostPart = authority;
    return match[1] + '://' + hostPart + '/***';
  }

  /**
   * Mask every URL and credential-looking key=value pair in free text.
   * @param {string} text
   * @returns {string}
   */
  function maskText(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(URL_PATTERN, function (match) {
        return maskUrl(match);
      })
      .replace(CREDENTIAL_PATTERN, function (match, key) {
        return key + '=***';
      });
  }

  function stringify(value) {
    var text;
    var result;
    if (typeof value === 'string') {
      text = value;
    } else if (value instanceof Error) {
      text = value.name + ': ' + value.message;
    } else {
      try {
        text = JSON.stringify(value);
      } catch (error) {
        text = String(value);
      }
      if (text === undefined) {
        text = String(value);
      }
    }
    result = maskText(text);
    if (result.length > MAX_ARGUMENT_LENGTH) {
      result = result.substring(0, MAX_ARGUMENT_LENGTH) + '…';
    }
    return result;
  }

  function write(level, args) {
    var consoleObject;
    var method;
    var index;
    var parts = [];

    if (!enabled) {
      return;
    }
    consoleObject = global.console;
    if (!consoleObject) {
      return;
    }
    method = consoleObject[level] || consoleObject.log;
    if (typeof method !== 'function') {
      return;
    }
    for (index = 0; index < args.length; index++) {
      parts.push(stringify(args[index]));
    }
    try {
      method.call(consoleObject, '[rawa] ' + parts.join(' '));
    } catch (error) {
      /* A console that throws must never break the app. */
    }
  }

  function setEnabled(value) {
    enabled = value !== false;
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  RAWA.logger = {
    debug: function () {
      write('debug', arguments);
    },
    info: function () {
      write('info', arguments);
    },
    warn: function () {
      write('warn', arguments);
    },
    error: function () {
      write('error', arguments);
    },
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    maskUrl: maskUrl,
    maskText: maskText
  };
}(window));
