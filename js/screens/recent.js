/* ==========================================================================
   RAWA TV — screens/recent.js
   آخر المشاهدات (Section 3.6): the last watched channels, newest first.

   The list is capped by the state module (30 entries), so it needs no
   virtualisation. Each row shows when it was watched, which is the detail
   that makes this list worth having.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA;
  var t = RAWA.i18n.t;
  var dom = RAWA.dom;
  var SCREEN_ID = 'recent';

  var root = null;
  var body = null;
  var channelList = null;
  var clearButton = null;

  function buildHeader() {
    var header = dom.el('div', 'screen__header');
    var heading = dom.el('div', 'screen__heading');
    var count = RAWA.state.getRecentChannels().length;

    heading.appendChild(dom.el('h1', 'screen__title', t('screens.recent.title')));
    heading.appendChild(dom.el('p', 'screen__subtitle', count
      ? t('common.channelsCount', { count: count })
      : t('screens.recent.subtitle')));
    header.appendChild(heading);

    if (count) {
      var actions = dom.el('div', 'screen__actions');
      clearButton = dom.button('btn btn--secondary', t('recent.clear'), confirmClear);
      actions.appendChild(clearButton);
      header.appendChild(actions);
    } else {
      clearButton = null;
    }

    root.appendChild(header);
  }

  function confirmClear() {
    RAWA.dialog.open({
      title: t('recent.clearTitle'),
      text: t('recent.clearText'),
      buttons: [
        { label: t('recent.clear'), kind: 'danger', value: 'clear' },
        { label: t('common.cancel'), kind: 'secondary', value: 'cancel' }
      ],
      onClose: function (value) {
        if (value !== 'clear') {
          return;
        }
        RAWA.state.clearRecent();
        RAWA.toast.show(t('recent.cleared'), { kind: 'info', duration: 2000 });
        build();
        placeFocus(0);
      }
    });
  }

  function buildEmpty() {
    var empty = dom.el('div', 'screen__empty');
    empty.appendChild(dom.el('p', 'screen__empty-title', t('recent.emptyTitle')));
    empty.appendChild(dom.el('p', 'screen__empty-text', t('recent.emptyText')));
    empty.appendChild(dom.button('btn btn--primary screen__empty-action', t('home.startWatching'), function () {
      RAWA.router.navigate('live-tv');
    }));
    return empty;
  }

  function build() {
    var channels = RAWA.state.getRecentChannels();

    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    dom.clear(root);
    buildHeader();

    body = dom.el('div', 'screen__content recent');
    root.appendChild(body);

    if (!channels.length) {
      body.appendChild(buildEmpty());
      return;
    }

    channelList = RAWA.channelList.create({
      container: body,
      channels: channels,
      onSelect: function (channel) {
        RAWA.router.navigate('live-tv', { channelId: channel.id });
      },
      getMeta: function (channel) {
        return t('recent.watched', {
          when: RAWA.i18n.formatWhen(RAWA.state.getRecentTime(channel.id))
        });
      }
    });
  }

  function placeFocus(index) {
    var channels = RAWA.state.getRecentChannels();
    if (channelList && channels.length) {
      return channelList.focusIndex(Math.max(0, Math.min(index, channels.length - 1)));
    }
    var action = root.querySelector('.screen__empty-action');
    if (action) {
      return RAWA.focusManager.focus(action);
    }
    return false;
  }

  function enter(container) {
    root = container;
    dom.setFullHeight(true);
    build();
  }

  function leave() {
    dom.setFullHeight(false);
    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    root = null;
    body = null;
    clearButton = null;
  }

  function focus() {
    return placeFocus(0);
  }

  RAWA.router.register(SCREEN_ID, {
    title: t('screens.recent.title'),
    enter: enter,
    leave: leave,
    focus: focus
  });
}(window));
