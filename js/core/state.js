/* ==========================================================================
   RAWA TV — core/state.js
   Central in-memory application state. Screens read from here; they never
   read storage directly (storage.js is a Phase 4 service).

   The read helpers the UI needs (filtering, search, favourites, recent,
   categories) and the mutators behind them live here. The data source is
   services/storage.js at boot and services/playlist-service.js afterwards;
   neither is referenced from this module, which keeps the state pure and
   makes it testable without a DOM.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var events = RAWA.events;
  var STORAGE_SCHEMA_VERSION = 1;
  var RECENT_LIMIT = 30;
  var SEARCH_MIN_LENGTH = 2;

  /** Category ids that are computed rather than stored per channel. */
  var CATEGORY_ALL = 'all';
  var CATEGORY_FAVORITES = 'favorites';
  var playlistCounter = 0;

  var DEFAULT_SETTINGS = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    lastChannelId: null,
    autoPlayLastChannel: false,
    overlayHideDelay: 5000,
    fontSizeLevel: 1,
    reconnectAttempts: 3,
    playlistsLastRefreshed: null,
    /* Set once the bundled IPTV-master playlist has been offered, so a
       viewer who deletes it is not given it back on every start. */
    builtinPlaylistSeeded: false,
    /* Revision of the bundled playlist currently stored in the channels. */
    builtinPlaylistRevision: 0
  };

  function cloneSettings(settings) {
    var copy = {};
    var key;
    for (key in settings) {
      if (Object.prototype.hasOwnProperty.call(settings, key)) {
        copy[key] = settings[key];
      }
    }
    return copy;
  }

  var state = {
    settings: cloneSettings(DEFAULT_SETTINGS),
    playlists: [],
    channels: [],
    categories: [],
    favorites: [],
    recent: [],
    currentChannel: null,
    currentScreen: null,
    selectedCategoryId: CATEGORY_ALL,
    ready: false
  };

  /** Normalised-name cache for search; rebuilt lazily after any channel change. */
  var searchIndex = null;

  /* ---- text normalisation (Arabic-aware search) -------------------------- */

  /**
   * Fold text for comparison: lower case, drop tashkeel/tatweel, unify the
   * alef and hamza forms, teh marbuta and alef maqsura. This lets "اخبار"
   * find "أخبار" and "mbc" find "MBC", which matters on a remote keyboard.
   */
  function normalizeText(text) {
    return String(text === null || text === undefined ? '' : text)
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\s+/g, ' ')
      .replace(/^\s+|\s+$/g, '');
  }

  /* ---- lifecycle -------------------------------------------------------- */

  /** Reset the in-memory state to first-run defaults. */
  function init() {
    state.settings = cloneSettings(DEFAULT_SETTINGS);
    state.playlists = [];
    state.channels = [];
    searchIndex = null;
    state.categories = [];
    state.favorites = [];
    state.recent = [];
    state.currentChannel = null;
    state.currentScreen = null;
    state.selectedCategoryId = CATEGORY_ALL;
    state.ready = true;
    events.emit('state:ready', state);
    return state;
  }

  /**
   * Bulk-load a data set (services/storage.js at boot).
   * Payload: { settings, playlists, channels, favorites, recent }
   */
  function loadData(payload) {
    var data = payload || {};
    var key;
    var settings = data.settings || {};

    for (key in settings) {
      if (Object.prototype.hasOwnProperty.call(settings, key) &&
          Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key)) {
        state.settings[key] = settings[key];
      }
    }

    state.playlists = (data.playlists || []).slice();
    state.channels = (data.channels || []).slice();
    searchIndex = null;
    state.favorites = (data.favorites || []).slice();
    state.recent = (data.recent || []).slice();
    state.currentChannel = null;
    state.selectedCategoryId = CATEGORY_ALL;
    state.categories = buildCategories();

    events.emit('state:playlistsChanged', { playlists: state.playlists });
    events.emit('state:channelsChanged', { channels: state.channels, playlistId: null, count: state.channels.length });
    events.emit('state:categoriesChanged', { categories: state.categories });
    events.emit('state:favoritesChanged', { favorites: state.favorites });
    events.emit('state:recentChanged', { recent: state.recent });
    events.emit('state:dataLoaded', {
      count: state.channels.length
    });
    return state;
  }

  /* ---- settings --------------------------------------------------------- */

  /**
   * Change one setting by name and notify listeners.
   * Unknown keys are rejected instead of silently stored.
   */
  function setSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key)) {
      events.emit('state:error', {
        message: 'Unknown setting: ' + key,
        key: key
      });
      return false;
    }
    var previous = state.settings[key];
    state.settings[key] = value;
    events.emit('state:settingChanged', { key: key, value: value, previous: previous });
    return true;
  }

  function getSetting(key) {
    return state.settings[key];
  }

  function resetSettings() {
    state.settings = cloneSettings(DEFAULT_SETTINGS);
    events.emit('state:settingsReset', { settings: state.settings });
    events.emit('state:settingChanged', { key: 'all', value: null, previous: null });
    return state.settings;
  }

  /* ---- channels & categories ------------------------------------------- */

  /** Rebuild the category list from the channels (count desc, then name). */
  function buildCategories() {
    var byName = {};
    var list = [];
    var index;
    var channel;
    var name;

    for (index = 0; index < state.channels.length; index++) {
      channel = state.channels[index];
      name = channel.category || '';
      if (!name) {
        continue;
      }
      if (!byName[name]) {
        byName[name] = { id: name, name: name, count: 0 };
      }
      byName[name].count++;
    }
    for (name in byName) {
      if (Object.prototype.hasOwnProperty.call(byName, name)) {
        list.push(byName[name]);
      }
    }
    list.sort(function (a, b) {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.name < b.name ? -1 : 1;
    });
    return list;
  }

  /** Replace the channel collection (Phase 4 playlist-service / parser). */
  function setChannels(channels, playlistId) {
    state.channels = channels || [];
    searchIndex = null;
    state.categories = buildCategories();
    events.emit('state:channelsChanged', {
      channels: state.channels,
      playlistId: playlistId || null,
      count: state.channels.length
    });
    events.emit('state:categoriesChanged', { categories: state.categories });
  }

  function setCategories(categories) {
    state.categories = categories || [];
    events.emit('state:categoriesChanged', { categories: state.categories });
  }

  function getChannelById(channelId) {
    var index;
    for (index = 0; index < state.channels.length; index++) {
      if (state.channels[index].id === channelId) {
        return state.channels[index];
      }
    }
    return null;
  }

  /** 1-based position of a channel in the full list (its display number). */
  function getChannelNumber(channelId) {
    var index;
    for (index = 0; index < state.channels.length; index++) {
      if (state.channels[index].id === channelId) {
        return index + 1;
      }
    }
    return 0;
  }

  function getChannelIndex(channelId) {
    var index;
    for (index = 0; index < state.channels.length; index++) {
      if (state.channels[index].id === channelId) {
        return index;
      }
    }
    return -1;
  }

  function getChannelsByPlaylist(playlistId) {
    var result = [];
    var index;
    for (index = 0; index < state.channels.length; index++) {
      if (state.channels[index].playlistId === playlistId) {
        result.push(state.channels[index]);
      }
    }
    return result;
  }

  /* ---- favorites -------------------------------------------------------- */

  function setFavorites(ids) {
    state.favorites = (ids || []).slice();
    events.emit('state:favoritesChanged', { favorites: state.favorites });
  }

  function isFavorite(channelId) {
    var index;
    for (index = 0; index < state.favorites.length; index++) {
      if (state.favorites[index] === channelId) {
        return true;
      }
    }
    return false;
  }

  /** Add or remove a favourite; returns the new favourite state. */
  function toggleFavorite(channelId, forceOn) {
    var index = -1;
    var changed = false;
    var nowFavorite;
    var i;

    for (i = 0; i < state.favorites.length; i++) {
      if (state.favorites[i] === channelId) {
        index = i;
        break;
      }
    }

    if (forceOn === true && index === -1) {
      state.favorites.push(channelId);
      changed = true;
    } else if (forceOn === false && index !== -1) {
      state.favorites.splice(index, 1);
      changed = true;
    } else if (forceOn !== true && forceOn !== false && index !== -1) {
      state.favorites.splice(index, 1);
      changed = true;
    } else if (forceOn !== true && forceOn !== false && index === -1) {
      state.favorites.push(channelId);
      changed = true;
    }

    nowFavorite = isFavorite(channelId);
    if (changed) {
      events.emit('state:favoritesChanged', {
        favorites: state.favorites,
        channelId: channelId,
        favorite: nowFavorite
      });
    }
    return nowFavorite;
  }

  function getFavoriteChannels() {
    var result = [];
    var index;
    var channel;
    for (index = 0; index < state.favorites.length; index++) {
      channel = getChannelById(state.favorites[index]);
      if (channel) {
        result.push(channel);
      }
    }
    return result;
  }

  /* ---- recent ----------------------------------------------------------- */

  function setRecent(entries) {
    state.recent = (entries || []).slice();
    events.emit('state:recentChanged', { recent: state.recent });
  }

  /** Record a watch: newest first, one entry per channel, capped. */
  function addRecent(channelId) {
    var entry = { id: channelId, watchedAt: Date.now() };
    var next = [];
    var index;

    for (index = 0; index < state.recent.length; index++) {
      if (state.recent[index].id !== channelId) {
        next.push(state.recent[index]);
      }
    }
    next.unshift(entry);
    if (next.length > RECENT_LIMIT) {
      next = next.slice(0, RECENT_LIMIT);
    }
    state.recent = next;
    events.emit('state:recentChanged', {
      recent: state.recent,
      channelId: channelId,
      watchedAt: entry.watchedAt
    });
    return entry;
  }

  function clearRecent() {
    state.recent = [];
    events.emit('state:recentChanged', { recent: state.recent, cleared: true });
  }

  function getRecentTime(channelId) {
    var index;
    for (index = 0; index < state.recent.length; index++) {
      if (state.recent[index].id === channelId) {
        return state.recent[index].watchedAt;
      }
    }
    return 0;
  }

  function getRecentChannels() {
    var result = [];
    var index;
    var channel;
    for (index = 0; index < state.recent.length; index++) {
      channel = getChannelById(state.recent[index].id);
      if (channel) {
        result.push(channel);
      }
    }
    return result;
  }

  /* ---- filtering & search ---------------------------------------------- */

  function setSelectedCategory(categoryId) {
    var next = categoryId || CATEGORY_ALL;
    if (state.selectedCategoryId === next) {
      return false;
    }
    state.selectedCategoryId = next;
    events.emit('state:categorySelected', { categoryId: next });
    return true;
  }

  /** Channels for a category id ('all', 'favorites', or a category name). */
  function getChannelsByCategory(categoryId) {
    var id = categoryId || CATEGORY_ALL;
    if (id === CATEGORY_ALL) {
      return state.channels.slice();
    }
    if (id === CATEGORY_FAVORITES) {
      return getFavoriteChannels();
    }
    var result = [];
    var index;
    for (index = 0; index < state.channels.length; index++) {
      if (state.channels[index].category === id) {
        result.push(state.channels[index]);
      }
    }
    return result;
  }

  function categoryCount(categoryId) {
    var id = categoryId || CATEGORY_ALL;
    if (id === CATEGORY_ALL) {
      return state.channels.length;
    }
    if (id === CATEGORY_FAVORITES) {
      return getFavoriteChannels().length;
    }
    var index;
    var count = 0;
    for (index = 0; index < state.channels.length; index++) {
      if (state.channels[index].category === id) {
        count++;
      }
    }
    return count;
  }

  /**
   * Name/category search, ranked: name prefix, name contains, category
   * contains. Returns [] below the minimum query length (two characters keep
   * a long list from flashing on the first key press).
   */
  function searchChannels(query) {
    var needle = normalizeText(query);
    var results = [];
    var index;
    var entry;
    var score;

    if (needle.length < SEARCH_MIN_LENGTH) {
      return results;
    }

    if (!searchIndex || searchIndex.length !== state.channels.length) {
      searchIndex = [];
      for (index = 0; index < state.channels.length; index++) {
        searchIndex.push({
          channel: state.channels[index],
          name: normalizeText(state.channels[index].name),
          category: normalizeText(state.channels[index].category)
        });
      }
    }

    for (index = 0; index < searchIndex.length; index++) {
      entry = searchIndex[index];
      score = -1;

      if (entry.name.indexOf(needle) === 0) {
        score = 0;
      } else if (entry.name.indexOf(needle) !== -1) {
        score = 1;
      } else if (entry.category.indexOf(needle) !== -1) {
        score = 2;
      }

      if (score !== -1) {
        results.push({ channel: entry.channel, score: score, index: index });
      }
    }

    results.sort(function (a, b) {
      if (a.score !== b.score) {
        return a.score - b.score;
      }
      return a.index - b.index;
    });

    var channels = [];
    for (index = 0; index < results.length; index++) {
      channels.push(results[index].channel);
    }
    return channels;
  }

  /* ---- playlists -------------------------------------------------------- */

  /**
   * Drop favourite/recent references and a current-channel selection that
   * point at channels which no longer exist. Emits the matching state events
   * so the UI and the persistence layer stay in sync.
   */
  function pruneRemovedChannels(removedIds) {
    var nextFavorites = [];
    var nextRecent = [];
    var favoritesChanged = false;
    var recentChanged = false;
    var index;
    var removedCurrent = false;
    var previous;

    for (index = 0; index < state.favorites.length; index++) {
      if (removedIds[state.favorites[index]]) {
        favoritesChanged = true;
      } else {
        nextFavorites.push(state.favorites[index]);
      }
    }
    for (index = 0; index < state.recent.length; index++) {
      if (removedIds[state.recent[index].id]) {
        recentChanged = true;
      } else {
        nextRecent.push(state.recent[index]);
      }
    }

    if (favoritesChanged) {
      state.favorites = nextFavorites;
      events.emit('state:favoritesChanged', { favorites: state.favorites });
    }
    if (recentChanged) {
      state.recent = nextRecent;
      events.emit('state:recentChanged', { recent: state.recent });
    }
    if (state.settings.lastChannelId && removedIds[state.settings.lastChannelId]) {
      setSetting('lastChannelId', null);
    }
    if (state.currentChannel && removedIds[state.currentChannel.id]) {
      removedCurrent = true;
      previous = state.currentChannel;
      state.currentChannel = null;
      events.emit('state:channelChanged', { channel: null, previous: previous });
    }
    return {
      favoritesChanged: favoritesChanged,
      recentChanged: recentChanged,
      removedCurrent: removedCurrent
    };
  }

  function setPlaylists(playlists) {
    state.playlists = playlists || [];
    events.emit('state:playlistsChanged', { playlists: state.playlists });
  }

  /**
   * Apply a partial update to one playlist and notify listeners. Used by the
   * playlist service for loading/ready/failed status transitions.
   */
  function updatePlaylist(playlistId, patch) {
    var playlist = getPlaylistById(playlistId);
    var key;
    if (!playlist || !patch) {
      return null;
    }
    for (key in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) {
        playlist[key] = patch[key];
      }
    }
    events.emit('state:playlistsChanged', {
      playlists: state.playlists,
      updated: playlist
    });
    return playlist;
  }

  /**
   * Replace one playlist's channels in place (keeping the position of that
   * playlist in the full channel list) and optionally update its record in
   * the same call. One call means one coherent refresh before the UI redraws.
   *
   * @param {string} playlistId
   * @param {Array} channels New channels for this playlist.
   * @param {Object} patch Playlist fields to update (status, count, ...).
   * @returns {Object|null}
   */
  function replacePlaylistChannels(playlistId, channels, patch) {
    var playlist = getPlaylistById(playlistId);
    var before = [];
    var after = [];
    var seenRemoved = false;
    var removedIds = {};
    var oldIds = {};
    var newIds = {};
    var nextChannels;
    var next;
    var removedCount = 0;
    var index;
    var channel;
    var key;
    var pruned;

    if (!playlist) {
      return null;
    }

    for (index = 0; index < state.channels.length; index++) {
      channel = state.channels[index];
      oldIds[channel.id] = true;
      if (channel.playlistId === playlistId) {
        seenRemoved = true;
      } else if (seenRemoved) {
        after.push(channel);
      } else {
        before.push(channel);
      }
    }

    nextChannels = (channels || []).slice();
    for (index = 0; index < nextChannels.length; index++) {
      newIds[nextChannels[index].id] = true;
    }
    next = before.concat(nextChannels, after);

    for (index = 0; index < next.length; index++) {
      newIds[next[index].id] = true;
    }
    for (key in oldIds) {
      if (Object.prototype.hasOwnProperty.call(oldIds, key) && !newIds[key]) {
        removedIds[key] = true;
        removedCount++;
      }
    }

    state.channels = next;
    searchIndex = null;
    state.categories = buildCategories();

    if (patch) {
      for (key in patch) {
        if (Object.prototype.hasOwnProperty.call(patch, key)) {
          playlist[key] = patch[key];
        }
      }
    }

    events.emit('state:channelsChanged', {
      channels: state.channels,
      playlistId: playlistId,
      count: state.channels.length
    });
    events.emit('state:categoriesChanged', { categories: state.categories });
    if (patch) {
      events.emit('state:playlistsChanged', {
        playlists: state.playlists,
        updated: playlist
      });
    }
    pruned = pruneRemovedChannels(removedIds);
    return {
      removedChannels: removedCount,
      pruned: pruned
    };
  }

  function getPlaylistById(playlistId) {
    var index;
    for (index = 0; index < state.playlists.length; index++) {
      if (state.playlists[index].id === playlistId) {
        return state.playlists[index];
      }
    }
    return null;
  }

  /**
   * Create a playlist entry. Downloading and parsing it is the playlist
   * service's job; the service sets it to 'loading' immediately afterwards.
   */
  function createPlaylist(name, url) {
    playlistCounter++;
    var playlist = {
      id: 'pl-' + Date.now() + '-' + playlistCounter,
      name: name,
      url: url,
      status: 'loading',
      channelCount: 0,
      skipped: 0,
      duplicates: 0,
      updatedAt: null,
      error: null
    };
    state.playlists = state.playlists.concat([playlist]);
    events.emit('state:playlistsChanged', { playlists: state.playlists, added: playlist });
    return playlist;
  }

  function renamePlaylist(playlistId, name) {
    var playlist = getPlaylistById(playlistId);
    if (!playlist || !name) {
      return false;
    }
    playlist.name = name;
    events.emit('state:playlistsChanged', { playlists: state.playlists, updated: playlist });
    return true;
  }

  /** Delete a playlist, its channels, and any favourites/recent references. */
  function deletePlaylist(playlistId) {
    var index;
    var nextPlaylists = [];
    var nextChannels = [];
    var removedChannels = 0;
    var removedIds = {};

    for (index = 0; index < state.playlists.length; index++) {
      if (state.playlists[index].id !== playlistId) {
        nextPlaylists.push(state.playlists[index]);
      }
    }
    for (index = 0; index < state.channels.length; index++) {
      if (state.channels[index].playlistId === playlistId) {
        removedChannels++;
        removedIds[state.channels[index].id] = true;
      } else {
        nextChannels.push(state.channels[index]);
      }
    }

    state.playlists = nextPlaylists;
    state.channels = nextChannels;
    searchIndex = null;
    state.categories = buildCategories();

    events.emit('state:playlistsChanged', { playlists: state.playlists, removedId: playlistId });
    events.emit('state:channelsChanged', {
      channels: state.channels,
      playlistId: playlistId,
      count: state.channels.length
    });
    events.emit('state:categoriesChanged', { categories: state.categories });
    pruneRemovedChannels(removedIds);
    return { removedChannels: removedChannels };
  }

  /* ---- current channel / screen ---------------------------------------- */

  /** Set the channel being watched and remember it as "last channel". */
  function setCurrentChannel(channel) {
    var previous = state.currentChannel;
    state.currentChannel = channel || null;
    if (channel && channel.id) {
      setSetting('lastChannelId', channel.id);
    }
    events.emit('state:channelChanged', { channel: state.currentChannel, previous: previous });
  }

  function setCurrentScreen(screenId) {
    var previous = state.currentScreen;
    if (previous === screenId) {
      return;
    }
    state.currentScreen = screenId;
    events.emit('state:screenChanged', { screenId: screenId, previous: previous });
  }

  state.init = init;
  state.loadData = loadData;
  state.setSetting = setSetting;
  state.getSetting = getSetting;
  state.resetSettings = resetSettings;
  state.setChannels = setChannels;
  state.setCategories = setCategories;
  state.setPlaylists = setPlaylists;
  state.updatePlaylist = updatePlaylist;
  state.replacePlaylistChannels = replacePlaylistChannels;
  state.setCurrentChannel = setCurrentChannel;
  state.setCurrentScreen = setCurrentScreen;
  state.setFavorites = setFavorites;
  state.setRecent = setRecent;
  state.getChannelById = getChannelById;
  state.getChannelNumber = getChannelNumber;
  state.getChannelIndex = getChannelIndex;
  state.getChannelsByPlaylist = getChannelsByPlaylist;
  state.isFavorite = isFavorite;
  state.toggleFavorite = toggleFavorite;
  state.getFavoriteChannels = getFavoriteChannels;
  state.addRecent = addRecent;
  state.clearRecent = clearRecent;
  state.getRecentTime = getRecentTime;
  state.getRecentChannels = getRecentChannels;
  state.setSelectedCategory = setSelectedCategory;
  state.getChannelsByCategory = getChannelsByCategory;
  state.categoryCount = categoryCount;
  state.searchChannels = searchChannels;
  state.getPlaylistById = getPlaylistById;
  state.createPlaylist = createPlaylist;
  state.renamePlaylist = renamePlaylist;
  state.deletePlaylist = deletePlaylist;
  state.normalizeText = normalizeText;
  state.defaults = DEFAULT_SETTINGS;
  state.STORAGE_SCHEMA_VERSION = STORAGE_SCHEMA_VERSION;
  state.RECENT_LIMIT = RECENT_LIMIT;
  state.CATEGORY_ALL = CATEGORY_ALL;
  state.CATEGORY_FAVORITES = CATEGORY_FAVORITES;

  RAWA.state = state;
}(window));
