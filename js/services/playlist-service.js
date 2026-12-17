/* ==========================================================================
   RAWA TV — services/playlist-service.js
   Add / rename / refresh / delete playlists (Section 3.5).

   A refresh is a small pipeline:
     network.fetchText(url) -> m3u-parser.parse(text) -> state -> storage

   Only one download/parse runs at a time. Refreshes requested meanwhile are
   queued, which avoids two chunked parses fighting for the same TV CPU and
   makes the single loader/progress bar truthful. The state is the source of
   truth for the UI; persistence happens through the state events wired in
   app.js, so this service never touches storage directly.

   Playlist status values: loading -> ready | failed (+ error i18n key).
   On a failed refresh the previously loaded channels are kept: the viewer
   can still watch what worked before, and "failed" describes the last
   attempt truthfully. A brand-new playlist that fails simply has no channels.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  var FETCH_TIMEOUT = 20000;
  /* localStorage is about 5 MB; leave headroom for settings and the rest. */
  var MAX_CHANNELS_ESTIMATE = 4 * 1024 * 1024;
  /* Playlist records with these URL prefixes do not come from the network:
     builtin:// is the snapshot bundled in js/data/builtin-playlist.js and
     local:// is a file imported from disk on a desktop browser. */
  var BUILTIN_PREFIX = 'builtin://';
  var LOCAL_PREFIX = 'local://';

  var queue = [];
  var activeJob = null;
  var pending = {};
  /* M3U text of desktop-imported files, kept for Refresh during this session. */
  var importedTexts = {};
  var initialized = false;

  /* ---- helpers ---------------------------------------------------------- */

  function trim(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/^\s+/, '')
      .replace(/\s+$/, '');
  }

  function isValidUrl(url) {
    return typeof url === 'string' && /^https?:\/\/[^\s]+$/i.test(url);
  }

  function isBuiltinUrl(url) {
    return typeof url === 'string' && url.indexOf(BUILTIN_PREFIX) === 0;
  }

  function isLocalUrl(url) {
    return typeof url === 'string' && url.indexOf(LOCAL_PREFIX) === 0;
  }

  function getBuiltinPlaylists() {
    var list = RAWA.builtinPlaylists;
    if (Object.prototype.toString.call(list) === '[object Array]') {
      return list;
    }
    if (RAWA.builtinPlaylist) {
      return [RAWA.builtinPlaylist];
    }
    return [];
  }

  function findBuiltin(playlist) {
    var list = getBuiltinPlaylists();
    var index;
    var item;
    if (!playlist) {
      return null;
    }
    for (index = 0; index < list.length; index++) {
      item = list[index];
      if (!item) {
        continue;
      }
      if (item.id === playlist.id ||
          (item.url && playlist.url && item.url === playlist.url)) {
        return item;
      }
    }
    return null;
  }

  /** Copy a bundled channel so state never shares objects with the data file. */
  function cloneChannel(channel, playlistId) {
    var attrs = {};
    var key;
    if (channel && channel.attrs) {
      for (key in channel.attrs) {
        if (Object.prototype.hasOwnProperty.call(channel.attrs, key)) {
          attrs[key] = channel.attrs[key];
        }
      }
    }
    return {
      id: channel.id,
      playlistId: playlistId || channel.playlistId,
      name: channel.name,
      url: channel.url,
      category: channel.category || '',
      logo: channel.logo || null,
      tvgId: channel.tvgId || null,
      attrs: attrs
    };
  }

  /** Shape the bundled snapshot like a parser result handleParsed understands. */
  function builtinParsed(builtin, playlistId) {
    var channels = [];
    var index;
    if (!builtin ||
        Object.prototype.toString.call(builtin.channels) !== '[object Array]') {
      return null;
    }
    for (index = 0; index < builtin.channels.length; index++) {
      channels.push(cloneChannel(builtin.channels[index], playlistId));
    }
    return {
      channels: channels,
      stats: {
        skipped: builtin.skipped || 0,
        duplicates: builtin.duplicates || 0
      }
    };
  }

  function log(level, message) {
    if (RAWA.logger && typeof RAWA.logger[level] === 'function') {
      RAWA.logger[level](message);
    }
  }

  function showToastError(key) {
    if (RAWA.toast && typeof RAWA.toast.error === 'function') {
      RAWA.toast.error(t(key), 4000);
    }
  }

  function loaderShow(text) {
    if (RAWA.loader) {
      RAWA.loader.show(text);
      RAWA.loader.setProgress(null);
    }
  }

  function loaderText(text) {
    if (RAWA.loader) {
      RAWA.loader.setText(text);
    }
  }

  function loaderProgress(ratio) {
    if (RAWA.loader) {
      RAWA.loader.setProgress(ratio);
    }
  }

  function loaderHide() {
    if (RAWA.loader) {
      RAWA.loader.hide();
    }
  }

  function errorMessageKey(error) {
    if (error && error.code === 'cancelled') {
      return null;
    }
    if (error && error.messageKey) {
      return error.messageKey;
    }
    return 'errors.downloadFailed';
  }

  /**
   * Conservative estimate of the JSON size of the channel collection, so a
   * playlist that cannot fit in localStorage fails with a clear message
   * before it replaces the channels that are already stored.
   */
  function estimateChannelsSize(channels) {
    var total = 2;
    var index;
    var channel;
    var attrsText;
    for (index = 0; index < channels.length; index++) {
      channel = channels[index];
      total += 120; /* JSON keys, quotes, punctuation */
      total += String(channel.id || '').length;
      total += String(channel.playlistId || '').length;
      total += String(channel.name || '').length;
      total += String(channel.url || '').length;
      total += String(channel.category || '').length;
      total += String(channel.logo || '').length;
      total += String(channel.tvgId || '').length;
      if (channel.attrs) {
        try {
          attrsText = JSON.stringify(channel.attrs);
          total += attrsText ? attrsText.length : 2;
        } catch (error) {
          total += 1000;
        }
      }
    }
    return total;
  }

  /* ---- job lifecycle ---------------------------------------------------- */

  function settle(job, result) {
    if (!job || job.settled) {
      return;
    }
    job.settled = true;
    if (pending[job.playlistId] === job) {
      delete pending[job.playlistId];
    }
    if (activeJob === job) {
      activeJob = null;
    }
    if (!activeJob && !queue.length) {
      loaderHide();
    }
    job.resolve(result);
    pump();
  }

  function failJob(job, key) {
    var playlist;
    if (!job || job.settled) {
      return;
    }
    if (job.cancelled) {
      settle(job, { ok: false, cancelled: true });
      return;
    }
    playlist = RAWA.state.getPlaylistById(job.playlistId);
    if (playlist) {
      RAWA.state.updatePlaylist(job.playlistId, {
        status: 'failed',
        error: key
      });
    }
    showToastError(key);
    if (RAWA.events) {
      RAWA.events.emit('playlist:refreshFailed', {
        playlistId: job.playlistId,
        error: key
      });
    }
    log('warn', 'playlist refresh failed: ' + key);
    settle(job, { ok: false, error: key });
  }

  function failFromError(job, error) {
    var key = errorMessageKey(error);
    if (!key) {
      settle(job, { ok: false, cancelled: true });
      return;
    }
    failJob(job, key);
  }

  function handleParsed(job, parsed) {
    var playlistId = job.playlistId;
    var playlist = RAWA.state.getPlaylistById(playlistId);
    var now = Date.now();
    var result;

    if (!playlist) {
      settle(job, { ok: false, cancelled: true });
      return;
    }
    if (!parsed || !parsed.channels || !parsed.channels.length) {
      failJob(job, 'errors.emptyPlaylist');
      return;
    }
    if (estimateChannelsSize(parsed.channels) > MAX_CHANNELS_ESTIMATE) {
      failJob(job, 'errors.playlistTooLarge');
      return;
    }

    try {
      /* One state call updates the channels, the playlist record, the
         categories and any favourites/recent entries that pointed at
         channels this refresh removed. */
      RAWA.state.replacePlaylistChannels(playlistId, parsed.channels, {
        status: 'ready',
        error: null,
        channelCount: parsed.channels.length,
        skipped: parsed.stats ? parsed.stats.skipped : 0,
        duplicates: parsed.stats ? parsed.stats.duplicates : 0,
        updatedAt: now
      });
      RAWA.state.setSetting('playlistsLastRefreshed', now);
    } catch (error) {
      log('error', 'could not apply parsed playlist: ' +
        (error && error.message ? error.message : 'unknown error'));
      failJob(job, 'errors.saveFailed');
      return;
    }

    result = {
      ok: true,
      playlistId: playlistId,
      channelCount: parsed.channels.length,
      skipped: parsed.stats ? parsed.stats.skipped : 0,
      duplicates: parsed.stats ? parsed.stats.duplicates : 0
    };
    if (RAWA.events) {
      RAWA.events.emit('playlist:refreshed', result);
    }
    settle(job, result);
  }

  function runParse(job, text, playlistId) {
    RAWA.m3uParser.parse(text, {
      playlistId: playlistId,
      isCancelled: function () {
        return job.cancelled || activeJob !== job ||
          !RAWA.state.getPlaylistById(playlistId);
      },
      onProgress: function (ratio) {
        if (activeJob === job && !job.settled) {
          loaderProgress(ratio);
        }
      }
    }).then(function (parsed) {
      if (job.settled) {
        return;
      }
      if (job.cancelled || activeJob !== job ||
          !RAWA.state.getPlaylistById(playlistId)) {
        settle(job, { ok: false, cancelled: true });
        return;
      }
      handleParsed(job, parsed);
    }, function (error) {
      failFromError(job, error);
    });
  }

  function runBuiltin(job, playlist) {
    var builtin = findBuiltin(playlist);
    var parsed = builtinParsed(builtin, playlist.id);
    if (!parsed) {
      failJob(job, 'errors.emptyPlaylist');
      return;
    }
    /* The bundled snapshot is already parsed, so this finishes immediately. */
    handleParsed(job, parsed);
  }

  function runJob(job) {
    var playlistId = job.playlistId;
    var playlist = RAWA.state.getPlaylistById(playlistId);

    if (!playlist || job.cancelled) {
      settle(job, { ok: false, cancelled: true });
      return;
    }

    loaderShow(t('playlists.downloading', { name: playlist.name }));

    if (isBuiltinUrl(playlist.url)) {
      runBuiltin(job, playlist);
      return;
    }
    if (isLocalUrl(playlist.url)) {
      if (typeof job.text !== 'string') {
        failJob(job, 'errors.localPlaylistRefresh');
        return;
      }
      loaderText(t('playlists.parsing', { name: playlist.name }));
      loaderProgress(0);
      runParse(job, job.text, playlistId);
      return;
    }

    if (RAWA.network && typeof RAWA.network.isOnline === 'function' &&
        !RAWA.network.isOnline()) {
      failFromError(job, { code: 'offline', messageKey: 'errors.networkLost' });
      return;
    }

    RAWA.network.fetchText(playlist.url, { timeout: FETCH_TIMEOUT }).then(
      function (response) {
        if (job.settled) {
          return;
        }
        if (job.cancelled || activeJob !== job ||
            !RAWA.state.getPlaylistById(playlistId)) {
          settle(job, { ok: false, cancelled: true });
          return;
        }
        loaderText(t('playlists.parsing', { name: playlist.name }));
        loaderProgress(0);
        runParse(job, response.text, playlistId);
      },
      function (error) {
        failFromError(job, error);
      }
    );
  }

  function pump() {
    var job;
    if (activeJob || !queue.length) {
      if (!activeJob && !queue.length) {
        loaderHide();
      }
      return;
    }
    job = queue.shift();
    if (!job || job.settled) {
      pump();
      return;
    }
    if (job.cancelled) {
      settle(job, { ok: false, cancelled: true });
      return;
    }
    activeJob = job;
    runJob(job);
  }

  function cancelJob(job) {
    var index;
    if (!job || job.settled) {
      return;
    }
    job.cancelled = true;
    index = queue.indexOf(job);
    if (index !== -1) {
      queue.splice(index, 1);
    }
    /* Settle now so the queue moves on immediately. The in-flight fetch or
       parse still sees job.cancelled/job.settled and ignores its result. */
    settle(job, { ok: false, cancelled: true });
  }

  /* ---- recovery --------------------------------------------------------- */

  /**
   * Repair data left over from a crash or an interrupted download:
   *   - a persisted "loading"/"pending" status becomes failed;
   *   - count mismatches and empty "ready" playlists are corrected;
   *   - favourite/recent ids that no longer resolve are removed.
   * Channels are never deleted here: a corrupt/partial playlists record must
   * not wipe the channel data the viewer can still watch.
   * Called once at boot, after the state has been loaded from storage.
   */
  function recover() {
    var playlists = RAWA.state.playlists || [];
    var channels = RAWA.state.channels || [];
    var counts = {};
    var validChannelIds = {};
    var playlistsChanged = false;
    var index;
    var item;
    var playlist;
    var favorites;
    var recent;
    var nextFavorites = [];
    var nextRecent = [];
    var favoritesChanged = false;
    var recentChanged = false;
    var lastChannelId;

    for (index = 0; index < channels.length; index++) {
      item = channels[index];
      validChannelIds[item.id] = true;
      counts[item.playlistId] = (counts[item.playlistId] || 0) + 1;
    }

    for (index = 0; index < playlists.length; index++) {
      playlist = playlists[index];
      if (playlist.status === 'loading' || playlist.status === 'pending') {
        playlist.status = 'failed';
        playlist.error = 'errors.downloadInterrupted';
        playlistsChanged = true;
      }
      if (playlist.channelCount !== (counts[playlist.id] || 0)) {
        playlist.channelCount = counts[playlist.id] || 0;
        playlistsChanged = true;
      }
      if (playlist.status === 'ready' && !counts[playlist.id]) {
        playlist.status = 'failed';
        playlist.error = 'errors.emptyPlaylist';
        playlistsChanged = true;
      }
    }

    favorites = RAWA.state.favorites || [];
    for (index = 0; index < favorites.length; index++) {
      if (validChannelIds[favorites[index]]) {
        nextFavorites.push(favorites[index]);
      } else {
        favoritesChanged = true;
      }
    }

    recent = RAWA.state.recent || [];
    for (index = 0; index < recent.length; index++) {
      if (validChannelIds[recent[index].id]) {
        nextRecent.push(recent[index]);
      } else {
        recentChanged = true;
      }
    }

    if (playlistsChanged) {
      RAWA.state.setPlaylists(playlists);
    }
    if (favoritesChanged) {
      RAWA.state.setFavorites(nextFavorites);
    }
    if (recentChanged) {
      RAWA.state.setRecent(nextRecent);
    }

    lastChannelId = RAWA.state.getSetting('lastChannelId');
    if (lastChannelId && !validChannelIds[lastChannelId]) {
      RAWA.state.setSetting('lastChannelId', null);
    }
    return {
      playlistsChanged: playlistsChanged,
      favoritesChanged: favoritesChanged,
      recentChanged: recentChanged
    };
  }

  /* ---- public API ------------------------------------------------------- */

  /**
   * Add the bundled playlist the first time this build runs (existing
   * playlists are kept), and again whenever the viewer has no playlists left
   * at all. A builtin record that somehow ended up without channels (for
   * example a crash during the first save) is repaired the same way, and a
   * stored snapshot whose revision differs from the bundled file is refreshed
   * automatically. The builtinPlaylistSeeded setting records the one-time
   * offer so a viewer who deliberately deletes the playlist is not given it
   * back while other playlists remain.
   */
  function seedBuiltin() {
    var builtins = getBuiltinPlaylists();
    var seeded = RAWA.state.getSetting('builtinPlaylistSeeded') === true;
    var builtin = builtins.length ? builtins[0] : null;
    var revision = builtin && builtin.revision ? builtin.revision : 0;
    var storedRevision = Number(RAWA.state.getSetting('builtinPlaylistRevision')) || 0;
    var stale = revision > 0 && storedRevision !== revision;
    var index;
    var playlist;
    var hasBuiltinRecord = false;

    for (index = 0; index < RAWA.state.playlists.length; index++) {
      playlist = RAWA.state.playlists[index];
      if (!isBuiltinUrl(playlist.url)) {
        continue;
      }
      hasBuiltinRecord = true;
      if (!RAWA.state.getChannelsByPlaylist(playlist.id).length || stale) {
        refresh(playlist.id);
        RAWA.state.setSetting('builtinPlaylistRevision', revision);
        if (!seeded) {
          RAWA.state.setSetting('builtinPlaylistSeeded', true);
        }
        return;
      }
    }
    if (hasBuiltinRecord) {
      if (!seeded) {
        RAWA.state.setSetting('builtinPlaylistSeeded', true);
      }
      return;
    }
    if (!builtins.length) {
      return;
    }
    if (seeded && (RAWA.state.playlists.length || RAWA.state.channels.length)) {
      return;
    }
    if (!builtin || !builtin.id) {
      return;
    }
    playlist = {
      id: builtin.id,
      name: builtin.name || 'Built-in',
      url: builtin.url || (BUILTIN_PREFIX + builtin.id),
      status: 'loading',
      channelCount: 0,
      skipped: 0,
      duplicates: 0,
      updatedAt: null,
      error: null
    };
    RAWA.state.setPlaylists(RAWA.state.playlists.concat([playlist]));
    RAWA.state.setSetting('builtinPlaylistSeeded', true);
    RAWA.state.setSetting('builtinPlaylistRevision', revision);
    refresh(playlist.id);
  }

  function init() {
    if (initialized) {
      return;
    }
    initialized = true;
    recover();
    seedBuiltin();
  }

  function createJob(playlistId, text) {
    var job = {
      playlistId: playlistId,
      cancelled: false,
      settled: false,
      promise: null,
      resolve: null,
      text: typeof text === 'string' ? text : null
    };
    job.promise = new Promise(function (resolve) {
      job.resolve = resolve;
    });
    return job;
  }

  /**
   * Queue one job for a playlist. `text` is the already-loaded M3U source for
   * a desktop file import; null means the job fetches/uses its own source.
   */
  function enqueue(playlistId, text) {
    var job;
    if (!RAWA.state.getPlaylistById(playlistId)) {
      return Promise.resolve({ ok: false, error: 'errors.downloadFailed' });
    }
    if (pending[playlistId]) {
      return pending[playlistId].promise;
    }
    job = createJob(playlistId, text);
    pending[playlistId] = job;
    RAWA.state.updatePlaylist(playlistId, { status: 'loading', error: null });
    queue.push(job);
    pump();
    return job.promise;
  }

  /**
   * Queue a download + parse for one playlist. Returns a promise that always
   * resolves to { ok, error?, cancelled? } — expected failures are values,
   * not unhandled rejections.
   */
  function refresh(playlistId) {
    var playlist = RAWA.state.getPlaylistById(playlistId);
    var text = null;

    if (!playlist) {
      return Promise.resolve({ ok: false, error: 'errors.downloadFailed' });
    }
    if (pending[playlistId]) {
      return pending[playlistId].promise;
    }
    if (isLocalUrl(playlist.url)) {
      if (typeof importedTexts[playlistId] !== 'string') {
        /* The file text only lives in memory; after a reload the viewer has
           to pick the file again. Keep the already-loaded channels. */
        showToastError('errors.localPlaylistRefresh');
        if (RAWA.events) {
          RAWA.events.emit('playlist:refreshFailed', {
            playlistId: playlistId,
            error: 'errors.localPlaylistRefresh'
          });
        }
        return Promise.resolve({ ok: false, error: 'errors.localPlaylistRefresh' });
      }
      text = importedTexts[playlistId];
    }
    return enqueue(playlistId, text);
  }

  /**
   * Create a playlist and start its first download.
   * @returns {Object|null} the playlist record, or null for invalid input.
   */
  function add(name, url) {
    var playlistName = trim(name);
    var playlistUrl = trim(url);
    var playlist;

    if (!playlistName) {
      showToastError('errors.nameEmpty');
      return null;
    }
    if (!isValidUrl(playlistUrl)) {
      showToastError('errors.invalidUrl');
      return null;
    }
    playlist = RAWA.state.createPlaylist(playlistName, playlistUrl);
    refresh(playlist.id);
    return playlist;
  }

  function rename(playlistId, name) {
    var playlistName = trim(name);
    if (!playlistName) {
      showToastError('errors.nameEmpty');
      return false;
    }
    return RAWA.state.renamePlaylist(playlistId, playlistName);
  }

  function remove(playlistId) {
    if (pending[playlistId]) {
      cancelJob(pending[playlistId]);
    }
    delete importedTexts[playlistId];
    return RAWA.state.deletePlaylist(playlistId);
  }

  /**
   * Create a playlist from M3U text the caller already has (desktop browser
   * file import). No network request is made; the text is parsed in chunks
   * like a downloaded playlist. The record gets a local:// URL so a later
   * refresh knows it is not a web playlist.
   * @returns {Object|null} the playlist record, or null for invalid input.
   */
  function addFromText(name, text, sourceName) {
    var playlistName = trim(name);
    var filename = trim(sourceName) || 'imported.m3u';
    var playlist;

    if (!playlistName) {
      showToastError('errors.nameEmpty');
      return null;
    }
    if (typeof text !== 'string' || !text) {
      showToastError('errors.emptyPlaylist');
      return null;
    }
    playlist = RAWA.state.createPlaylist(playlistName, LOCAL_PREFIX + filename);
    importedTexts[playlist.id] = text;
    enqueue(playlist.id, text);
    return playlist;
  }

  /** Queue a refresh for every playlist. Used when the user asks for it. */
  function refreshAll() {
    var promises = [];
    var index;
    for (index = 0; index < RAWA.state.playlists.length; index++) {
      promises.push(refresh(RAWA.state.playlists[index].id));
    }
    return promises;
  }

  function isRefreshing(playlistId) {
    return !!pending[playlistId];
  }

  function getQueueLength() {
    return queue.length + (activeJob ? 1 : 0);
  }

  RAWA.playlistService = {
    init: init,
    add: add,
    addFromText: addFromText,
    rename: rename,
    remove: remove,
    refresh: refresh,
    refreshAll: refreshAll,
    isRefreshing: isRefreshing,
    getQueueLength: getQueueLength,
    recover: recover,
    isValidUrl: isValidUrl
  };
}(window));
