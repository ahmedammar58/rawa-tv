/* ==========================================================================
   RAWA TV — screens/live-tv.js
   Satellite-style channel list: categories -> channel list.

   Selecting a channel (OK / click / tap) starts it immediately in fullscreen;
   there is no separate preview step. Leaving fullscreen stops playback and
   returns to this list. CH+/CH- and ▲/▼ switch channels while fullscreen, and
   Back from the list follows the normal router history / exit prompt.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA;
  var t = RAWA.i18n.t;
  var dom = RAWA.dom;
  var SCREEN_ID = 'live-tv';

  var channelList = null;
  var categoryList = null;
  var unsubscribers = [];
  var listHost = null;
  var selectedCategoryId = 'all';
  var countLabel = null;

  /* ---- helpers ---------------------------------------------------------- */

  function channelsFor(categoryId) {
    return RAWA.state.getChannelsByCategory(categoryId);
  }

  function emptyTextFor(categoryId) {
    return categoryId === 'all' ? t('liveTv.emptyAll') : t('liveTv.emptyCategory');
  }

  /* ---- selection -------------------------------------------------------- */

  /**
   * Tune straight into a channel. The player starts in fullscreen, so the
   * viewer sees the channel itself, not an intermediate preview panel.
   */
  function selectChannel(channel) {
    if (!channel) {
      return;
    }
    RAWA.state.setCurrentChannel(channel);
    RAWA.state.addRecent(channel.id);
    if (channelList) {
      channelList.refreshStatus();
    }
    if (RAWA.player && typeof RAWA.player.playChannel === 'function') {
      RAWA.player.playChannel(channel, { mode: 'fullscreen' });
    }
  }

  function handleChannelSelect(channel) {
    selectChannel(channel);
  }

  function switchChannel(direction) {
    if (!channelList) {
      return;
    }
    var channels = channelList.getChannels();
    var index;
    var next;

    if (!channels.length) {
      return;
    }
    index = -1;
    var current = RAWA.state.currentChannel;
    var i;
    for (i = 0; i < channels.length; i++) {
      if (current && channels[i].id === current.id) {
        index = i;
        break;
      }
    }
    if (index === -1) {
      index = 0;
      next = 0;
    } else {
      next = index + (direction > 0 ? 1 : -1);
      if (next < 0) {
        next = channels.length - 1;
      } else if (next >= channels.length) {
        next = 0;
      }
    }
    selectChannel(channels[next]);
    channelList.focusIndex(next);
  }

  /* ---- columns ---------------------------------------------------------- */

  function buildHeader(container) {
    var header = dom.el('div', 'screen__header');
    var heading = dom.el('div', 'screen__heading');
    heading.appendChild(dom.el('h1', 'screen__title', t('screens.liveTv.title')));
    heading.appendChild(dom.el('p', 'screen__subtitle', t('screens.liveTv.subtitle')));
    header.appendChild(heading);
    container.appendChild(header);
  }

  function buildCategoriesColumn(host) {
    var column = dom.el('div', 'live__column live__column--categories');
    column.appendChild(dom.el('div', 'live__column-title', t('liveTv.categories')));

    var body = dom.el('div', 'live__column-body');
    column.appendChild(body);
    host.appendChild(column);

    categoryList = RAWA.categoryList.create({
      container: body,
      categories: RAWA.state.categories,
      variant: 'column',
      activeId: selectedCategoryId,
      favoritesCount: function () {
        return RAWA.state.getFavoriteChannels().length;
      },
      onSelect: function (categoryId) {
        selectedCategoryId = categoryId;
        RAWA.state.setSelectedCategory(categoryId);
        var channels = channelsFor(categoryId);
        if (channelList) {
          channelList.setEmptyText(emptyTextFor(categoryId));
          channelList.update(channels);
          /* Move forward into the list, so choosing a category takes one
             press and the next OK tunes a channel. */
          if (channels.length) {
            channelList.focusIndex(0);
          }
        }
        updateCount();
      }
    });
  }

  function buildChannelsColumn(host) {
    var column = dom.el('div', 'live__column live__column--channels');

    var head = dom.el('div', 'live__column-head');
    head.appendChild(dom.el('div', 'live__column-title', t('liveTv.channels')));
    countLabel = dom.el('span', 'live__column-count', '');
    head.appendChild(countLabel);
    column.appendChild(head);

    var body = dom.el('div', 'live__column-body live__column-body--list');
    column.appendChild(body);
    host.appendChild(column);
    listHost = body;
  }

  function updateCount() {
    if (!countLabel || !channelList) {
      return;
    }
    dom.setText(countLabel, String(channelList.getChannels().length));
  }

  /* ---- events ----------------------------------------------------------- */

  function subscribe() {
    unsubscribers.push(RAWA.events.on('channel:switch', function (payload) {
      if (payload) {
        switchChannel(payload.direction);
      }
    }));
    unsubscribers.push(RAWA.events.on('player:status', function (payload) {
      var status = payload ? payload.status : '';
      /* The playing badge changes when a channel becomes active or leaves
         that state; avoid repainting the whole list on every buffering
         transition. */
      if (channelList && (status === 'opening' || status === 'stopped' ||
          status === 'error' || status === 'ended')) {
        channelList.refreshStatus();
      }
    }));
    unsubscribers.push(RAWA.events.on('player:modeChanged', function (payload) {
      /* There is no preview player any more. Leaving fullscreen with Back or
         the on-screen Exit button therefore ends playback and reveals the
         channel list underneath. */
      if (!payload || payload.mode !== 'preview') {
        return;
      }
      var player = RAWA.player;
      if (player && typeof player.isActive === 'function' && player.isActive() &&
          typeof player.stop === 'function') {
        player.stop();
      }
    }));
  }

  function unsubscribe() {
    var index;
    for (index = 0; index < unsubscribers.length; index++) {
      unsubscribers[index]();
    }
    unsubscribers = [];
  }

  /* ---- lifecycle -------------------------------------------------------- */

  function enter(container, params) {
    var options = params || {};
    var channels;

    selectedCategoryId = options.categoryId || RAWA.state.selectedCategoryId || 'all';
    RAWA.state.setSelectedCategory(selectedCategoryId);
    channels = channelsFor(selectedCategoryId);

    dom.setFullHeight(true);
    buildHeader(container);
    var layout = dom.el('div', 'screen__content live');
    container.appendChild(layout);

    buildCategoriesColumn(layout);
    buildChannelsColumn(layout);

    channelList = RAWA.channelList.create({
      container: listHost,
      channels: channels,
      emptyText: emptyTextFor(selectedCategoryId),
      onSelect: handleChannelSelect
    });

    updateCount();
    subscribe();

    /* Arriving with a channel (startup auto-tune, Home resume, recent,
       search) tunes it immediately. */
    if (options.channelId) {
      var channel = RAWA.state.getChannelById(options.channelId);
      if (channel) {
        selectChannel(channel);
        channelList.focusChannel(channel.id);
        return;
      }
    }
  }

  function leave() {
    unsubscribe();
    if (RAWA.player && typeof RAWA.player.stop === 'function') {
      RAWA.player.stop();
    }
    dom.setFullHeight(false);
    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    if (categoryList) {
      categoryList.destroy();
      categoryList = null;
    }
    listHost = null;
    countLabel = null;
  }

  function focus() {
    if (!channelList) {
      return false;
    }
    var current = RAWA.state.currentChannel;
    if (current && channelList.focusChannel(current.id)) {
      return true;
    }
    return channelList.focusIndex(0);
  }

  RAWA.router.register(SCREEN_ID, {
    title: t('screens.liveTv.title'),
    enter: enter,
    leave: leave,
    focus: focus
  });
}(window));
