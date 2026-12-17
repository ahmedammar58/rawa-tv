/* ==========================================================================
   RAWA TV — components/channel-browser.js
   Satellite-style in-player channel browser.

   While a channel is playing fullscreen, the viewer can open a channel list
   on the left side of the video. The stream keeps playing behind it. Choosing
   another channel switches the stream and closes the panel; closing the
   panel (Back / close button) leaves the current channel running.

   It is implemented inside #player-container so it shares the player's
   click-capturing fullscreen layer, and it traps remote focus while open so
   arrows move inside the list instead of switching channels underneath.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  var container = null;
  var panel = null;
  var closeEl = null;
  var categoriesHost = null;
  var listHost = null;
  var categoryList = null;
  var channelList = null;
  var selectedCategoryId = 'all';
  var initialized = false;
  var openState = false;
  var unsubscribers = [];

  function channelsFor(categoryId) {
    return RAWA.state.getChannelsByCategory(categoryId);
  }

  function emptyTextFor(categoryId) {
    return categoryId === 'all' ? t('liveTv.emptyAll') : t('liveTv.emptyCategory');
  }

  function ensureCategory() {
    if (selectedCategoryId === 'all' || selectedCategoryId === 'favorites') {
      return;
    }
    var categories = RAWA.state.categories || [];
    var index;
    for (index = 0; index < categories.length; index++) {
      if (categories[index].id === selectedCategoryId) {
        return;
      }
    }
    selectedCategoryId = 'all';
  }

  function refreshCategories() {
    if (!categoryList) {
      return;
    }
    categoryList.update(RAWA.state.categories || []);
    categoryList.setActive(selectedCategoryId);
  }

  function refreshChannels() {
    if (!channelList) {
      return;
    }
    ensureCategory();
    channelList.setEmptyText(emptyTextFor(selectedCategoryId));
    channelList.update(channelsFor(selectedCategoryId));
  }

  /**
   * Tune the chosen channel. The panel closes first so the video is fully
   * visible again, then the same fullscreen playback path used by Live TV
   * takes over.
   */
  function tuneChannel(channel) {
    if (!channel) {
      close();
      return;
    }
    var player = RAWA.player;
    var current = player && typeof player.getCurrentChannel === 'function'
      ? player.getCurrentChannel()
      : null;
    close();
    if (current && current.id === channel.id) {
      if (typeof player.isFailed === 'function' && player.isFailed() &&
          typeof player.reconnect === 'function') {
        player.reconnect();
      }
      return;
    }
    RAWA.state.setCurrentChannel(channel);
    RAWA.state.addRecent(channel.id);
    if (player && typeof player.playChannel === 'function') {
      player.playChannel(channel, { mode: 'fullscreen' });
    }
  }

  function onCategorySelect(categoryId) {
    selectedCategoryId = categoryId;
    if (categoryList) {
      categoryList.setActive(categoryId);
    }
    refreshChannels();
    if (channelList) {
      channelList.focusIndex(0);
    }
  }

  function build() {
    container = document.getElementById('player-container');
    if (!container) {
      return false;
    }

    panel = document.createElement('div');
    panel.id = 'player-channels';
    panel.className = 'player-channels';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'false');
    panel.setAttribute('aria-label', t('player.channelList'));
    panel.hidden = true;

    var header = document.createElement('div');
    header.className = 'player-channels__header';

    var title = document.createElement('span');
    title.className = 'player-channels__title';
    title.textContent = t('player.channelList');
    header.appendChild(title);

    closeEl = document.createElement('button');
    closeEl.type = 'button';
    closeEl.className = 'btn btn--secondary btn--sm player-channels__close';
    closeEl.textContent = t('common.close');
    RAWA.dom.focusable(closeEl);
    closeEl.addEventListener('click', function (event) {
      if (event.preventDefault) {
        event.preventDefault();
      }
      if (event.stopPropagation) {
        event.stopPropagation();
      }
      close();
    }, false);
    header.appendChild(closeEl);
    panel.appendChild(header);

    var body = document.createElement('div');
    body.className = 'player-channels__body';

    categoriesHost = document.createElement('div');
    categoriesHost.className = 'player-channels__categories';
    body.appendChild(categoriesHost);

    listHost = document.createElement('div');
    listHost.className = 'player-channels__list';
    body.appendChild(listHost);

    panel.appendChild(body);
    container.appendChild(panel);

    categoryList = RAWA.categoryList.create({
      container: categoriesHost,
      categories: RAWA.state.categories || [],
      variant: 'column',
      activeId: selectedCategoryId,
      favoritesCount: function () {
        return RAWA.state.getFavoriteChannels().length;
      },
      onSelect: onCategorySelect
    });

    channelList = RAWA.channelList.create({
      container: listHost,
      channels: channelsFor(selectedCategoryId),
      emptyText: emptyTextFor(selectedCategoryId),
      onSelect: tuneChannel
    });

    return true;
  }

  function open() {
    if (!initialized || !panel) {
      return false;
    }
    if (openState) {
      return true;
    }
    var player = RAWA.player;
    if (!player || typeof player.isFullscreen !== 'function' || !player.isFullscreen()) {
      return false;
    }

    panel.hidden = false;
    openState = true;

    /* The list was built while hidden, so its first render could not measure
       the real panel height. Re-render now that it is visible. */
    refreshCategories();
    refreshChannels();

    if (RAWA.focusManager && typeof RAWA.focusManager.setTrap === 'function') {
      RAWA.focusManager.setTrap(panel, { focusFirst: false });
    }

    var current = RAWA.state.currentChannel ||
      (typeof player.getCurrentChannel === 'function' ? player.getCurrentChannel() : null);
    var focused = false;
    if (channelList && current) {
      focused = channelList.focusChannel(current.id) === true;
    }
    if (!focused && channelList) {
      focused = channelList.focusIndex(0) === true;
    }
    if (!focused && closeEl && RAWA.focusManager) {
      RAWA.focusManager.focus(closeEl);
    }
    return true;
  }

  function close() {
    if (!openState) {
      if (panel) {
        panel.hidden = true;
      }
      return true;
    }
    openState = false;
    if (panel) {
      panel.hidden = true;
    }
    if (RAWA.focusManager && typeof RAWA.focusManager.isTrapped === 'function' &&
        RAWA.focusManager.isTrapped() &&
        typeof RAWA.focusManager.releaseTrap === 'function') {
      RAWA.focusManager.releaseTrap();
    }
    return true;
  }

  function toggle() {
    if (openState) {
      return close();
    }
    return open();
  }

  function isOpen() {
    return openState;
  }

  function init() {
    if (initialized) {
      return;
    }
    if (!build()) {
      return;
    }
    initialized = true;

    if (RAWA.events) {
      unsubscribers.push(RAWA.events.on('player:status', function (payload) {
        var status = payload ? payload.status : '';
        if (status === 'stopped' || status === 'idle') {
          close();
        }
        if (channelList && (status === 'opening' || status === 'stopped' ||
            status === 'error' || status === 'ended')) {
          channelList.refreshStatus();
        }
      }));
      unsubscribers.push(RAWA.events.on('player:modeChanged', function (payload) {
        if (!payload || payload.mode !== 'fullscreen') {
          close();
        }
      }));
      unsubscribers.push(RAWA.events.on('state:channelsChanged', function () {
        if (openState) {
          refreshChannels();
        }
      }));
      unsubscribers.push(RAWA.events.on('state:categoriesChanged', function () {
        if (openState) {
          refreshCategories();
        }
      }));
      unsubscribers.push(RAWA.events.on('state:favoritesChanged', function () {
        if (openState) {
          refreshCategories();
        }
      }));
      unsubscribers.push(RAWA.events.on('state:channelChanged', function (payload) {
        if (payload && payload.channel && channelList) {
          channelList.refreshStatus();
        }
      }));
    }
  }

  function destroy() {
    var index;
    close();
    for (index = 0; index < unsubscribers.length; index++) {
      unsubscribers[index]();
    }
    unsubscribers = [];
    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    if (categoryList) {
      categoryList.destroy();
      categoryList = null;
    }
    if (panel && panel.parentNode) {
      panel.parentNode.removeChild(panel);
    }
    panel = null;
    closeEl = null;
    categoriesHost = null;
    listHost = null;
    container = null;
    initialized = false;
  }

  RAWA.channelBrowser = {
    init: init,
    destroy: destroy,
    open: open,
    close: close,
    toggle: toggle,
    isOpen: isOpen
  };
}(window));
