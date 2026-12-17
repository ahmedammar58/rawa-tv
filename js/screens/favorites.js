/* ==========================================================================
   RAWA TV — screens/favorites.js
   المفضلة (Section 3.6): the favourite channels, play or remove.

   Each row carries an inline "إزالة" button rather than hiding removal
   behind a second dialog, so removing a channel is one extra press. The
   button is a normal focus target, reachable with Left from the row.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA;
  var t = RAWA.i18n.t;
  var dom = RAWA.dom;
  var SCREEN_ID = 'favorites';

  var host = null;
  var channelList = null;
  var subtitleEl = null;

  function buildHeader(container) {
    var header = dom.el('div', 'screen__header');
    var heading = dom.el('div', 'screen__heading');
    heading.appendChild(dom.el('h1', 'screen__title', t('screens.favorites.title')));
    subtitleEl = dom.el('p', 'screen__subtitle', t('screens.favorites.subtitle'));
    heading.appendChild(subtitleEl);
    header.appendChild(heading);
    container.appendChild(header);
  }

  function updateSubtitle(count) {
    dom.setText(subtitleEl, count
      ? t('common.channelsCount', { count: count })
      : t('screens.favorites.subtitle'));
  }

  function buildEmpty() {
    var empty = dom.el('div', 'screen__empty');
    empty.appendChild(dom.el('p', 'screen__empty-title', t('favorites.emptyTitle')));
    empty.appendChild(dom.el('p', 'screen__empty-text', t('favorites.emptyText')));
    empty.appendChild(dom.button('btn btn--primary screen__empty-action', t('home.startWatching'), function () {
      RAWA.router.navigate('live-tv');
    }));
    return empty;
  }

  /** Rebuild the list from state. Does not move focus. */
  function render() {
    var channels = RAWA.state.getFavoriteChannels();

    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    dom.clear(host);
    updateSubtitle(channels.length);

    if (!channels.length) {
      host.appendChild(buildEmpty());
      return;
    }

    channelList = RAWA.channelList.create({
      container: host,
      channels: channels,
      onSelect: function (channel) {
        RAWA.router.navigate('live-tv', { channelId: channel.id });
      },
      /* Every row here is already a favourite: the star would be noise. */
      isFavorite: function () {
        return false;
      },
      rowAction: {
        label: t('favorites.remove'),
        onActivate: removeChannel
      }
    });
  }

  /** Put focus on a sensible target after the list changed. */
  function placeFocus(index) {
    var channels = RAWA.state.getFavoriteChannels();
    if (channelList && channels.length) {
      return channelList.focusIndex(Math.max(0, Math.min(index, channels.length - 1)));
    }
    var action = host.querySelector('.screen__empty-action');
    if (action) {
      return RAWA.focusManager.focus(action);
    }
    return false;
  }

  function removeChannel(channel) {
    var channels = RAWA.state.getFavoriteChannels();
    var index = 0;
    var i;

    for (i = 0; i < channels.length; i++) {
      if (channels[i].id === channel.id) {
        index = i;
        break;
      }
    }

    RAWA.state.toggleFavorite(channel.id, false);
    RAWA.toast.show(t('favorites.removed'), { kind: 'info', duration: 2000 });
    render();
    placeFocus(index);
  }

  function enter(container) {
    dom.clear(container);
    dom.setFullHeight(true);
    buildHeader(container);

    host = dom.el('div', 'screen__content favorites');
    container.appendChild(host);
    render();
  }

  function leave() {
    dom.setFullHeight(false);
    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    host = null;
    subtitleEl = null;
  }

  function focus() {
    if (RAWA.state.getFavoriteChannels().length) {
      return channelList.focusIndex(0);
    }
    return placeFocus(0);
  }

  RAWA.router.register(SCREEN_ID, {
    title: t('screens.favorites.title'),
    enter: enter,
    leave: leave,
    focus: focus
  });
}(window));
