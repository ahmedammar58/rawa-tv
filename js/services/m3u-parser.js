/* ==========================================================================
   RAWA TV — services/m3u-parser.js
   Parses M3U / M3U8 playlist text into RAWA channels (Section 3.5).

   The parser is chunked: a large playlist is processed a few hundred lines
   at a time, yielding to the event loop with setTimeout(0) so remote-key
   handling and the loader progress bar stay responsive. Web Workers do not
   exist on the target TV, so chunking is the only option.

   Result:
     {
       channels: [{ id, playlistId, name, url, category, logo, tvgId, attrs }],
       stats: { totalLines, entries, skipped, duplicates, hasHeader }
     }

   Rules:
     - #EXTINF attributes are read from the header part before the first
       unquoted comma; quoted commas are part of the attribute value.
     - The channel name is the text after that comma, falling back to
       tvg-name and then to the last segment of the URL.
     - group-title wins over #EXTGRP for the category.
     - A channel with no valid URL is malformed and counted in skipped.
     - The same stream URL twice in one playlist is kept once and counted in
       duplicates (not skipped).
     - Channel ids are derived from playlistId + URL, so refreshing a playlist
       keeps favourites and recent entries pointing at the same channel.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var DEFAULT_BATCH_LINES = 400;
  var DEFAULT_TIME_BUDGET_MS = 12;

  function trim(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/^\s+/, '')
      .replace(/\s+$/, '');
  }

  function log(level, message) {
    if (RAWA.logger && typeof RAWA.logger[level] === 'function') {
      RAWA.logger[level](message);
    }
  }

  function parseError(code, messageKey) {
    var error = new Error(messageKey || code);
    error.code = code;
    if (messageKey) {
      error.messageKey = messageKey;
    }
    return error;
  }

  /** Parse key="value" / key='value' / key=value pairs from an EXTINF header. */
  function parseAttributes(text) {
    var attrs = {};
    var pattern = /([A-Za-z0-9_-]+)=("([^"]*)"|'([^']*)'|([^\s]+))/g;
    var match;
    var key;
    var value;

    while ((match = pattern.exec(text)) !== null) {
      key = match[1].toLowerCase();
      if (match[3] !== undefined) {
        value = match[3];
      } else if (match[4] !== undefined) {
        value = match[4];
      } else {
        value = match[5];
      }
      attrs[key] = value;
    }
    return attrs;
  }

  /**
   * Split "#EXTINF:<duration attributes>,<title>" at the first comma that is
   * not inside a quoted attribute value.
   */
  function splitExtinf(line) {
    var rest = line.length > 8 ? line.substring(8) : '';
    var inQuotes = false;
    var quoteChar = '';
    var commaAt = -1;
    var index;
    var ch;

    for (index = 0; index < rest.length; index++) {
      ch = rest.charAt(index);
      if (inQuotes) {
        if (ch === quoteChar) {
          inQuotes = false;
        }
      } else if (ch === '"' || ch === '\'') {
        inQuotes = true;
        quoteChar = ch;
      } else if (ch === ',') {
        commaAt = index;
        break;
      }
    }
    if (commaAt === -1) {
      return { header: rest, title: '' };
    }
    return {
      header: rest.substring(0, commaAt),
      title: trim(rest.substring(commaAt + 1))
    };
  }

  function nameFromUrl(url) {
    var withoutQuery = url.replace(/[?#].*$/, '');
    var segments = withoutQuery.split('/');
    var index = segments.length - 1;
    while (index >= 0 && !segments[index]) {
      index--;
    }
    return index >= 0 ? segments[index] : '';
  }

  function hashString(text) {
    /* djb2, returned unsigned so it fits comfortably in a JS number. */
    var hash = 5381;
    var index;
    for (index = 0; index < text.length; index++) {
      hash = ((hash * 33) + text.charCodeAt(index)) >>> 0;
    }
    return hash;
  }

  function makeChannelId(playlistId, url, usedIds) {
    var base = 'ch-' + hashString(String(playlistId || '') + '|' + url).toString(36);
    var id = base;
    var suffix = 2;
    while (usedIds[id]) {
      id = base + '-' + suffix;
      suffix++;
    }
    usedIds[id] = true;
    return id;
  }

  function isStreamUrl(line) {
    return /^[a-z][a-z0-9+.-]*:\/\/[^\s]+$/i.test(line);
  }

  function copyExtraAttributes(attrs) {
    var extra = {};
    var key;
    var skip = {
      'tvg-id': true,
      'tvg-name': true,
      'tvg-logo': true,
      'group-title': true
    };
    for (key in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, key) && !skip[key]) {
        extra[key] = attrs[key];
      }
    }
    return extra;
  }

  function buildChannel(pending, url, playlistId, usedIds) {
    var attrs = pending.attrs;
    var name = pending.title || trim(attrs['tvg-name'] || '') || nameFromUrl(url) || url;
    var category = trim(attrs['group-title'] || '') || pending.group || '';
    var logo = trim(attrs['tvg-logo'] || '');
    var tvgId = trim(attrs['tvg-id'] || '');
    return {
      id: makeChannelId(playlistId, url, usedIds),
      playlistId: playlistId,
      name: name,
      url: url,
      category: category,
      logo: /^https?:\/\//i.test(logo) ? logo : null,
      tvgId: tvgId || null,
      attrs: copyExtraAttributes(attrs)
    };
  }

  /**
   * Parse playlist text.
   * @param {string} text Raw M3U/M3U8 text.
   * @param {Object} options
   *   playlistId  {string} id stamped on every channel.
   *   batchLines  {number} lines processed before a time check (default 400).
   *   timeBudget  {number} max ms of work per tick (default 12).
   *   onProgress  {Function} (ratio 0..1) called between chunks.
   *   isCancelled {Function} () -> true to stop and reject with 'cancelled'.
   * @returns {Promise} resolves { channels, stats }.
   */
  function parse(text, options) {
    var opts = options || {};
    var playlistId = typeof opts.playlistId === 'string' ? opts.playlistId : '';
    var batchLines = typeof opts.batchLines === 'number' && opts.batchLines > 0
      ? opts.batchLines
      : DEFAULT_BATCH_LINES;
    var timeBudget = typeof opts.timeBudget === 'number' && opts.timeBudget > 0
      ? opts.timeBudget
      : DEFAULT_TIME_BUDGET_MS;

    return new Promise(function (resolve, reject) {
      var lines;
      var index = 0;
      var pending = null;
      var extGroup = '';
      var channels = [];
      var usedIds = {};
      var seenUrls = {};
      var entries = 0;
      var skipped = 0;
      var duplicates = 0;
      var hasHeader = false;
      var cancelled = false;
      var finished = false;

      if (typeof text !== 'string') {
        reject(parseError('invalid-text'));
        return;
      }

      lines = text.length ? text.split(/\r\n|\r|\n/) : [];

      function cancelCheck() {
        if (cancelled) {
          return true;
        }
        if (typeof opts.isCancelled === 'function') {
          try {
            if (opts.isCancelled() === true) {
              cancelled = true;
            }
          } catch (error) {
            cancelled = true;
          }
        }
        return cancelled;
      }

      function reportProgress(ratio) {
        if (typeof opts.onProgress === 'function') {
          try {
            opts.onProgress(ratio);
          } catch (error) {
            log('warn', 'm3u parser progress callback failed');
          }
        }
      }

      function finish() {
        if (finished) {
          return;
        }
        finished = true;
        if (cancelCheck()) {
          reject(parseError('cancelled'));
          return;
        }
        if (pending) {
          /* An EXTINF that never got its URL is a malformed entry. */
          skipped++;
          pending = null;
        }
        reportProgress(1);
        resolve({
          channels: channels,
          stats: {
            totalLines: lines.length,
            entries: entries,
            skipped: skipped,
            duplicates: duplicates,
            hasHeader: hasHeader
          }
        });
      }

      function processLine(rawLine) {
        var line = rawLine;
        var upper;
        var parts;
        var attrs;
        var url;
        var channel;

        if (line.indexOf('\uFEFF') === 0) {
          line = line.substring(1);
        }
        line = trim(line);
        if (!line) {
          return;
        }
        if (line.charAt(0) === '#') {
          upper = line.toUpperCase();
          if (upper.indexOf('#EXTM3U') === 0) {
            hasHeader = true;
          } else if (upper.indexOf('#EXTINF:') === 0 || upper === '#EXTINF') {
            if (pending) {
              skipped++;
            }
            parts = splitExtinf(line);
            attrs = parseAttributes(parts.header);
            pending = {
              title: parts.title,
              attrs: attrs,
              group: extGroup
            };
            extGroup = '';
            entries++;
          } else if (upper.indexOf('#EXTGRP:') === 0) {
            /* #EXTGRP may come before or after the EXTINF it applies to. */
            if (pending) {
              pending.group = trim(line.substring(8));
            } else {
              extGroup = trim(line.substring(8));
            }
          }
          /* Other comments and #EXTVLCOPT lines are ignored. */
          return;
        }

        if (!pending) {
          /* A bare URL without EXTINF: no name/attributes to build from. */
          skipped++;
          return;
        }

        url = line;
        if (!isStreamUrl(url)) {
          skipped++;
          pending = null;
          extGroup = '';
          return;
        }
        if (seenUrls[url]) {
          duplicates++;
          pending = null;
          extGroup = '';
          return;
        }
        seenUrls[url] = true;
        channel = buildChannel(pending, url, playlistId, usedIds);
        channels.push(channel);
        pending = null;
        extGroup = '';
      }

      function step() {
        var startedAt = Date.now();
        var processed = 0;

        if (finished) {
          return;
        }
        if (cancelCheck()) {
          finished = true;
          reject(parseError('cancelled'));
          return;
        }

        while (index < lines.length) {
          processLine(lines[index]);
          index++;
          processed++;
          if (processed >= batchLines || Date.now() - startedAt >= timeBudget) {
            break;
          }
        }

        if (index < lines.length) {
          reportProgress(index / lines.length);
          if (cancelCheck()) {
            finished = true;
            reject(parseError('cancelled'));
            return;
          }
          global.setTimeout(step, 0);
        } else {
          finish();
        }
      }

      if (!lines.length) {
        finish();
        return;
      }
      step();
    });
  }

  RAWA.m3uParser = {
    parse: parse,
    /* Exposed for unit tests and future diagnostics. */
    parseAttributes: parseAttributes,
    splitExtinf: splitExtinf,
    hashString: hashString
  };
}(window));
