/* ==========================================================================
   RAWA TV — services/storage.js
   The only module that touches persistent storage (Section 3.5).

   Storage layout
   --------------
   Every collection lives under its own versioned key:

       rawa.tv.v1.settings
       rawa.tv.v1.playlists
       rawa.tv.v1.channels
       rawa.tv.v1.favorites
       rawa.tv.v1.recent

   Each value is a JSON envelope: { "v": 1, "data": <value> }. The key name
   and the envelope both carry the schema version. A newer app can add a
   migration for an old version instead of throwing the user's data away; a
   future schema that this build does not understand is ignored safely.

   Reads never throw: corrupt JSON, the wrong shape or an unsupported version
   falls back to a clean default and is reported through the logger. Writes
   report quota/security failures on the event bus ("storage:error") so the
   UI can tell the user, instead of failing silently.

   localStorage is synchronous and roughly 5 MB on the target TV. Channels are
   therefore saved separately from playlists/settings/favourites/recent, and
   a quota failure retries once with the optional per-channel attributes
   dropped (the core fields are kept).
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var SCHEMA_VERSION = 1;
  var PREFIX = 'rawa.tv.v' + SCHEMA_VERSION + '.';
  var RECENT_LIMIT = 30;

  var KEYS = {
    settings: PREFIX + 'settings',
    playlists: PREFIX + 'playlists',
    channels: PREFIX + 'channels',
    favorites: PREFIX + 'favorites',
    recent: PREFIX + 'recent'
  };

  var SECTIONS = ['settings', 'playlists', 'channels', 'favorites', 'recent'];

  /**
   * Future schema migrations go here: MIGRATIONS[fromVersion] receives the
   * stored value and returns the value in fromVersion + 1.
   * Version 1 is the first schema, so there is nothing to migrate yet.
   */
  var MIGRATIONS = {};

  var storageRef = null;
  var availability = null;

  /* ---- small helpers ---------------------------------------------------- */

  function log(level, message) {
    var logger = RAWA.logger;
    if (logger && typeof logger[level] === 'function') {
      logger[level](message);
      return;
    }
    if (global.console && typeof global.console[level] === 'function') {
      global.console[level]('[storage] ' + message);
    }
  }

  function isPlainObject(value) {
    return value !== null && typeof value === 'object' &&
      Object.prototype.toString.call(value) !== '[object Array]';
  }

  function isFiniteNumber(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function getStore() {
    if (!storageRef) {
      try {
        storageRef = global.localStorage || null;
      } catch (error) {
        storageRef = null;
      }
    }
    return storageRef;
  }

  /** localStorage exists and can be read from (it may still be full). */
  function isAvailable() {
    var store;
    if (availability !== null) {
      return availability;
    }
    store = getStore();
    if (!store || typeof store.getItem !== 'function' ||
        typeof store.setItem !== 'function') {
      availability = false;
      return availability;
    }
    try {
      store.getItem(KEYS.settings);
      availability = true;
    } catch (error) {
      availability = false;
    }
    return availability;
  }

  function isQuotaError(error) {
    if (!error) {
      return false;
    }
    return error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22 ||
      error.code === 1014;
  }

  /* ---- migrations ------------------------------------------------------- */

  function migrate(section, fromVersion, value) {
    var version = fromVersion;
    var current = value;
    var migration;
    while (version < SCHEMA_VERSION) {
      migration = MIGRATIONS[version];
      if (typeof migration !== 'function') {
        return { ok: false, value: null };
      }
      try {
        current = migration(section, current);
      } catch (error) {
        log('warn', 'migration failed for ' + section + ' from v' + version);
        return { ok: false, value: null };
      }
      version++;
    }
    return { ok: true, value: current };
  }

  /* ---- validation ------------------------------------------------------- */

  function sanitizeSettings(value) {
    if (!isPlainObject(value)) {
      return {};
    }
    return value;
  }

  function sanitizePlaylist(item) {
    var status = item && item.status;
    if (!isPlainObject(item) || typeof item.id !== 'string' || !item.id) {
      return null;
    }
    if (typeof item.url !== 'string' || !item.url) {
      return null;
    }
    if (status !== 'loading' && status !== 'ready' &&
        status !== 'failed' && status !== 'pending') {
      status = 'failed';
    }
    return {
      id: item.id,
      name: typeof item.name === 'string' ? item.name : '',
      url: item.url,
      status: status,
      channelCount: isFiniteNumber(item.channelCount) ? item.channelCount : 0,
      skipped: isFiniteNumber(item.skipped) ? item.skipped : 0,
      duplicates: isFiniteNumber(item.duplicates) ? item.duplicates : 0,
      updatedAt: isFiniteNumber(item.updatedAt) ? item.updatedAt : null,
      error: typeof item.error === 'string' && item.error ? item.error : null
    };
  }

  function sanitizePlaylists(value) {
    var result = [];
    var seen = {};
    var index;
    var playlist;
    if (Object.prototype.toString.call(value) !== '[object Array]') {
      return result;
    }
    for (index = 0; index < value.length; index++) {
      playlist = sanitizePlaylist(value[index]);
      if (playlist && !seen[playlist.id]) {
        seen[playlist.id] = true;
        result.push(playlist);
      }
    }
    return result;
  }

  function sanitizeAttrs(value) {
    var result = {};
    var key;
    if (!isPlainObject(value)) {
      return result;
    }
    for (key in value) {
      if (Object.prototype.hasOwnProperty.call(value, key) &&
          typeof value[key] === 'string') {
        result[key] = value[key];
      }
    }
    return result;
  }

  function sanitizeChannel(item, includeAttrs) {
    var channel;
    if (!isPlainObject(item) || typeof item.id !== 'string' || !item.id) {
      return null;
    }
    if (typeof item.url !== 'string' || !item.url) {
      return null;
    }
    if (typeof item.playlistId !== 'string' || !item.playlistId) {
      return null;
    }
    channel = {
      id: item.id,
      playlistId: item.playlistId,
      name: typeof item.name === 'string' ? item.name : '',
      url: item.url,
      category: typeof item.category === 'string' ? item.category : '',
      logo: typeof item.logo === 'string' && item.logo ? item.logo : null,
      tvgId: typeof item.tvgId === 'string' && item.tvgId ? item.tvgId : null
    };
    if (includeAttrs !== false) {
      channel.attrs = sanitizeAttrs(item.attrs);
    }
    return channel;
  }

  function sanitizeChannels(value, includeAttrs) {
    var result = [];
    var seen = {};
    var index;
    var channel;
    if (Object.prototype.toString.call(value) !== '[object Array]') {
      return result;
    }
    for (index = 0; index < value.length; index++) {
      channel = sanitizeChannel(value[index], includeAttrs);
      if (channel && !seen[channel.id]) {
        seen[channel.id] = true;
        result.push(channel);
      }
    }
    return result;
  }

  function sanitizeFavorites(value) {
    var result = [];
    var seen = {};
    var index;
    var id;
    if (Object.prototype.toString.call(value) !== '[object Array]') {
      return result;
    }
    for (index = 0; index < value.length; index++) {
      id = value[index];
      if (typeof id === 'string' && id && !seen[id]) {
        seen[id] = true;
        result.push(id);
      }
    }
    return result;
  }

  function sanitizeRecent(value) {
    var result = [];
    var seen = {};
    var index;
    var entry;
    if (Object.prototype.toString.call(value) !== '[object Array]') {
      return result;
    }
    for (index = 0; index < value.length && result.length < RECENT_LIMIT; index++) {
      entry = value[index];
      if (!isPlainObject(entry) || typeof entry.id !== 'string' || !entry.id ||
          !isFiniteNumber(entry.watchedAt) || seen[entry.id]) {
        continue;
      }
      seen[entry.id] = true;
      result.push({ id: entry.id, watchedAt: entry.watchedAt });
    }
    return result;
  }

  /* ---- reading ---------------------------------------------------------- */

  function reportCorrupt(section, reason) {
    log('warn', 'stored ' + section + ' was not usable (' + reason + '); using fallback');
    if (RAWA.events) {
      RAWA.events.emit('storage:corrupt', { section: section, reason: reason });
    }
  }

  function readSection(section) {
    var store = getStore();
    var raw;
    var envelope;
    var version;
    var migrated;
    var fallback = section === 'settings' ? {} : [];

    if (!store) {
      return { found: false, value: fallback };
    }
    try {
      raw = store.getItem(KEYS[section]);
    } catch (error) {
      reportCorrupt(section, 'unreadable');
      return { found: false, value: fallback };
    }
    if (raw === null || raw === undefined) {
      return { found: false, value: fallback };
    }
    try {
      envelope = JSON.parse(raw);
    } catch (error) {
      reportCorrupt(section, 'invalid-json');
      return { found: true, value: fallback };
    }
    if (!isPlainObject(envelope) || !isFiniteNumber(envelope.v)) {
      reportCorrupt(section, 'invalid-envelope');
      return { found: true, value: fallback };
    }
    version = envelope.v;
    if (version > SCHEMA_VERSION) {
      reportCorrupt(section, 'newer-schema');
      return { found: true, value: fallback };
    }
    if (version < SCHEMA_VERSION) {
      migrated = migrate(section, version, envelope.data);
      if (!migrated.ok) {
        reportCorrupt(section, 'migration-failed');
        return { found: true, value: fallback };
      }
      envelope.data = migrated.value;
    }
    return { found: true, value: envelope.data };
  }

  /**
   * Read the whole data set. Always resolves to a structurally valid payload,
   * even when storage is empty, corrupt or unavailable.
   * @returns {Object} { found, settings, playlists, channels, favorites, recent }
   */
  function load() {
    var settings = readSection('settings');
    var playlists = readSection('playlists');
    var channels = readSection('channels');
    var favorites = readSection('favorites');
    var recent = readSection('recent');
    var found = settings.found || playlists.found || channels.found ||
      favorites.found || recent.found;

    return {
      found: found,
      sample: false,
      settings: sanitizeSettings(settings.value),
      playlists: sanitizePlaylists(playlists.value),
      channels: sanitizeChannels(channels.value, true),
      favorites: sanitizeFavorites(favorites.value),
      recent: sanitizeRecent(recent.value)
    };
  }

  /* ---- writing ---------------------------------------------------------- */

  function writeEnvelope(section, value) {
    var store = getStore();
    var text;
    if (!store) {
      return { ok: false, reason: 'unavailable', error: null };
    }
    try {
      text = JSON.stringify({ v: SCHEMA_VERSION, data: value });
    } catch (error) {
      return { ok: false, reason: 'serialize', error: error };
    }
    try {
      store.setItem(KEYS[section], text);
      return { ok: true, reason: null, error: null };
    } catch (error) {
      return {
        ok: false,
        reason: isQuotaError(error) ? 'quota' : 'write',
        error: error
      };
    }
  }

  function reportFailure(section, result) {
    var payload = {
      section: section,
      reason: result.reason || 'write',
      code: result.error && result.error.name ? result.error.name : null
    };
    log(result.reason === 'quota' ? 'warn' : 'error',
      'could not save ' + section + ' (' + payload.reason + ')');
    if (RAWA.events) {
      RAWA.events.emit('storage:error', payload);
    }
  }

  function saveSection(section, value) {
    var result = writeEnvelope(section, value);
    if (!result.ok) {
      reportFailure(section, result);
      return false;
    }
    return true;
  }

  function saveSettings(settings) {
    return saveSection('settings', sanitizeSettings(settings));
  }

  function savePlaylists(playlists) {
    return saveSection('playlists', sanitizePlaylists(playlists));
  }

  function saveFavorites(ids) {
    return saveSection('favorites', sanitizeFavorites(ids));
  }

  function saveRecent(entries) {
    return saveSection('recent', sanitizeRecent(entries));
  }

  /**
   * Save channels. If the compact data is too big for the localStorage quota,
   * retry once without the optional per-channel attributes; the core fields
   * (id, playlist, name, url, category, logo, tvgId) are always kept.
   */
  function saveChannels(channels) {
    var withAttrs = sanitizeChannels(channels, true);
    var result = writeEnvelope('channels', withAttrs);
    var withoutAttrs;
    var retry;

    if (!result.ok && result.reason === 'quota') {
      withoutAttrs = sanitizeChannels(channels, false);
      retry = writeEnvelope('channels', withoutAttrs);
      if (retry.ok) {
        log('warn', 'channels saved without extra attributes (storage quota)');
        if (RAWA.events) {
          RAWA.events.emit('storage:degraded', { section: 'channels' });
        }
        return true;
      }
      result = retry;
    }
    if (!result.ok) {
      reportFailure('channels', result);
      return false;
    }
    return true;
  }

  function removeSection(section) {
    var store = getStore();
    if (!store || !KEYS[section]) {
      return false;
    }
    try {
      store.removeItem(KEYS[section]);
      return true;
    } catch (error) {
      log('warn', 'could not remove ' + section + ' from storage');
      return false;
    }
  }

  /** Remove every key this app owns. Used by tests and a full data reset. */
  function clear() {
    var index;
    var ok = true;
    for (index = 0; index < SECTIONS.length; index++) {
      if (!removeSection(SECTIONS[index])) {
        ok = false;
      }
    }
    return ok;
  }

  RAWA.storage = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    KEYS: KEYS,
    SECTIONS: SECTIONS.slice(),
    isAvailable: isAvailable,
    load: load,
    saveSettings: saveSettings,
    savePlaylists: savePlaylists,
    saveChannels: saveChannels,
    saveFavorites: saveFavorites,
    saveRecent: saveRecent,
    removeSection: removeSection,
    clear: clear
  };
}(window));
