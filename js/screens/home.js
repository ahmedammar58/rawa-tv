/* ==========================================================================
   RAWA TV — screens/home.js
   الرئيسية (Section 3.6): logo + name, the last watched channel with
   OK-to-resume, a favourites row, a recent row, the categories, and playlist
   status.

   Order matters for a couch user: the one thing most people want (continue
   watching) is the first focus target and the biggest element on screen.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA;
  var t = RAWA.i18n.t;
  var dom = RAWA.dom;
  var SCREEN_ID = 'home';

  /* Five per section: enough to be useful, few enough that the whole screen
     is readable at once instead of one long scroll. */
  var PREVIEW_COUNT = 4;

  var heroAction = null;
  var lists = [];
  var statusPanel = null;
  var unsubscribers = [];

  function openLiveTv(params) {
    RAWA.router.navigate('live-tv', params || {});
  }

  /** The channel to offer as "continue watching". */
  function lastChannel() {
    var settings = RAWA.state.getSetting('lastChannelId');
    var channel = settings ? RAWA.state.getChannelById(settings) : null;
    if (channel) {
      return channel;
    }
    var recent = RAWA.state.getRecentChannels();
    return recent.length ? recent[0] : null;
  }

  function statusInfo(status) {
    if (status === 'ready') {
      return { modifier: 'ready', text: t('playlists.statusReady') };
    }
    if (status === 'failed') {
      return { modifier: 'failed', text: t('playlists.statusFailed') };
    }
    if (status === 'loading') {
      return { modifier: 'loading', text: t('playlists.statusLoading') };
    }
    return { modifier: 'pending', text: t('playlists.statusPending') };
  }

  /** Section heading with an optional count and "عرض الكل" action. */
  function sectionHead(title, count, actionLabel, onAction) {
    var head = dom.el('div', 'section-head');

    var heading = dom.el('div', 'section-head__title', title);
    if (count !== null && count !== undefined) {
      heading.appendChild(dom.el('span', 'section-head__count', String(count)));
    }
    head.appendChild(heading);

    if (actionLabel) {
      head.appendChild(dom.button('section-head__link btn btn--ghost btn--sm', actionLabel, onAction));
    }
    return head;
  }

  function buildHeader(container) {
    var header = dom.el('div', 'screen__header');
    var heading = dom.el('div', 'screen__heading');
    heading.appendChild(dom.el('h1', 'screen__title', t('screens.home.title')));
    heading.appendChild(dom.el('p', 'screen__subtitle', t('screens.home.subtitle')));
    header.appendChild(heading);
    container.appendChild(header);
  }

  /* ---- hero ------------------------------------------------------------- */

  function buildHero(container) {
    var section = dom.el('section', 'home-hero');
    var channel = lastChannel();
    var main = dom.el('div', 'home-hero__main');

    main.appendChild(dom.el('div', 'home-hero__label', t('home.lastWatched')));

    if (channel) {
      var line = dom.el('div', 'home-hero__channel');
      line.appendChild(dom.el('span', 'home-hero__logo', dom.initial(channel.name)));
      line.appendChild(dom.el('span', 'home-hero__name', channel.name));
      if (channel.category) {
        line.appendChild(dom.el('span', 'home-hero__category', channel.category));
      }
      main.appendChild(line);

      heroAction = dom.button('btn btn--primary home-hero__action', t('home.resume'), function () {
        openLiveTv({ channelId: channel.id });
      });
    } else {
      main.appendChild(dom.el('div', 'home-hero__empty-title', t('home.noLast')));
      main.appendChild(dom.el('div', 'home-hero__empty-text', t('home.noLastHint')));

      heroAction = dom.button('btn btn--primary home-hero__action', t('home.startWatching'), function () {
        openLiveTv({});
      });
    }

    main.appendChild(heroAction);
    section.appendChild(main);

    /* Playlist status sits on the hero's other side: it is the one piece of
       "is my app working" information a viewer needs at a glance. It is also
       the only place the playlist status appears on Home, so the screen does
       not repeat the same list lower down. */
    statusPanel = dom.el('div', 'home-hero__status');
    populateStatus(statusPanel);
    section.appendChild(statusPanel);

    container.appendChild(section);
  }

  function populateStatus(panel) {
    var statusHead = dom.el('div', 'home-hero__status-head');
    var manage;
    var playlists;
    var index;

    statusHead.appendChild(dom.el('div', 'home-hero__status-title', t('home.playlists')));
    manage = dom.button('btn btn--ghost btn--sm', t('home.manage'), function () {
      RAWA.router.navigate('playlists');
    });
    manage.setAttribute('data-hero-manage', '');
    statusHead.appendChild(manage);
    panel.appendChild(statusHead);

    playlists = RAWA.state.playlists;
    if (!playlists.length) {
      panel.appendChild(dom.el('div', 'home-hero__status-empty', t('home.noPlaylists')));
      panel.appendChild(dom.el('div', 'home-hero__status-empty', t('home.addFirstPlaylist')));
    } else {
      for (index = 0; index < playlists.length && index < 2; index++) {
        panel.appendChild(buildStatusLine(playlists[index]));
      }
    }
  }

  function buildStatusLine(playlist) {
    var info = statusInfo(playlist.status);
    var line = dom.row('home-status', function () {
      RAWA.router.navigate('playlists');
    });
    line.setAttribute('data-playlist-id', playlist.id);
    line.appendChild(dom.el('span', 'home-status__name', playlist.name));
    line.appendChild(dom.el('span', 'status-badge status-badge--' + info.modifier, info.text));
    return line;
  }

  /** Refresh the playlist status block without rebuilding the whole screen. */
  function updateStatusPanel() {
    var panel = statusPanel;
    var focused;
    var wasInside;
    var focusedPlaylistId;
    var target;

    if (!panel) {
      return;
    }
    focused = RAWA.focusManager ? RAWA.focusManager.getCurrent() : null;
    wasInside = !!(focused && panel.contains(focused));
    focusedPlaylistId = wasInside && focused.getAttribute
      ? focused.getAttribute('data-playlist-id')
      : null;

    dom.clear(panel);
    populateStatus(panel);

    if (!wasInside || (RAWA.dialog && RAWA.dialog.isOpen && RAWA.dialog.isOpen()) ||
        (RAWA.keyboard && RAWA.keyboard.isOpen && RAWA.keyboard.isOpen())) {
      return;
    }
    target = focusedPlaylistId
      ? panel.querySelector('[data-playlist-id="' + focusedPlaylistId + '"]')
      : null;
    if (!target) {
      target = panel.querySelector('[data-focusable]');
    }
    if (target) {
      RAWA.focusManager.focus(target);
    }
  }

  /* ---- channel rows ----------------------------------------------------- */

  function isChannelPlaying(channel) {
    if (RAWA.player && typeof RAWA.player.isActiveForChannel === 'function') {
      return RAWA.player.isActiveForChannel(channel.id) === true;
    }
    return !!(RAWA.state.currentChannel &&
      RAWA.state.currentChannel.id === channel.id);
  }

  function miniRow(channel, metaText, favorite) {
    var row = dom.row('mini-row', function () {
      openLiveTv({ channelId: channel.id });
    });
    row.appendChild(dom.el('span', 'mini-row__logo', dom.initial(channel.name)));

    var info = dom.el('span', 'mini-row__info');
    info.appendChild(dom.el('span', 'mini-row__name', channel.name));
    if (metaText) {
      info.appendChild(dom.el('span', 'mini-row__meta', metaText));
    }
    row.appendChild(info);

    if (favorite) {
      var badge = dom.el('span', 'mini-row__badge', '\u2605');
      badge.setAttribute('aria-label', t('common.favorites'));
      row.appendChild(badge);
    }
    if (isChannelPlaying(channel)) {
      row.className += ' mini-row--playing';
      row.appendChild(dom.el('span', 'mini-row__playing', t('player.live')));
    }
    return row;
  }

  function buildChannelSection(container, options) {
    var channels = options.channels;
    var section = dom.el('section', 'home-section home-column');
    section.appendChild(sectionHead(options.title, channels.length, options.actionLabel, options.onAction));

    var body = dom.el('div', 'home-section__body');
    if (!channels.length) {
      body.appendChild(dom.el('p', 'home-section__empty', options.emptyText));
    } else {
      var index;
      var limit = Math.min(channels.length, PREVIEW_COUNT);
      for (index = 0; index < limit; index++) {
        body.appendChild(miniRow(channels[index], options.metaFor(channels[index]), options.showFavorite));
      }
    }
    section.appendChild(body);
    container.appendChild(section);
    return section;
  }

  function buildColumns(container) {
    var columns = dom.el('div', 'home-columns');

    buildChannelSection(columns, {
      title: t('home.favorites'),
      channels: RAWA.state.getFavoriteChannels(),
      metaFor: function (channel) { return channel.category || ''; },
      showFavorite: false,
      actionLabel: t('common.viewAll'),
      onAction: function () { RAWA.router.navigate('favorites'); },
      emptyText: t('home.emptyFavorites')
    });

    buildChannelSection(columns, {
      title: t('home.recent'),
      channels: RAWA.state.getRecentChannels(),
      metaFor: function (channel) {
        return t('recent.watched', {
          when: RAWA.i18n.formatWhen(RAWA.state.getRecentTime(channel.id))
        });
      },
      showFavorite: false,
      actionLabel: t('common.viewAll'),
      onAction: function () { RAWA.router.navigate('recent'); },
      emptyText: t('home.emptyRecent')
    });

    container.appendChild(columns);
  }

  /* ---- categories ------------------------------------------------------- */

  function buildCategories(container) {
    var section = dom.el('section', 'home-section');
    section.appendChild(sectionHead(t('home.categories'), null, null, null));

    var body = dom.el('div', 'home-section__body home-section__body--chips');
    section.appendChild(body);

    var list = RAWA.categoryList.create({
      container: body,
      categories: RAWA.state.categories,
      variant: 'chips',
      activeId: 'all',
      favoritesCount: function () {
        return RAWA.state.getFavoriteChannels().length;
      },
      onSelect: function (categoryId) {
        openLiveTv({ categoryId: categoryId });
      }
    });
    lists.push(list);
    container.appendChild(section);
  }

  /* ---- screen lifecycle ------------------------------------------------- */

  function enter(container) {
    lists = [];
    heroAction = null;
    statusPanel = null;
    unsubscribers = [];

    buildHeader(container);

    var content = dom.el('div', 'screen__content home');
    container.appendChild(content);

    buildHero(content);
    buildColumns(content);
    buildCategories(content);

    unsubscribers.push(RAWA.events.on('state:playlistsChanged', updateStatusPanel));
  }

  function leave() {
    var index;
    for (index = 0; index < unsubscribers.length; index++) {
      unsubscribers[index]();
    }
    unsubscribers = [];
    for (index = 0; index < lists.length; index++) {
      lists[index].destroy();
    }
    lists = [];
    heroAction = null;
    statusPanel = null;
  }

  function focus() {
    if (!heroAction) {
      return false;
    }
    return RAWA.focusManager.focus(heroAction);
  }

  RAWA.router.register(SCREEN_ID, {
    title: t('screens.home.title'),
    enter: enter,
    leave: leave,
    focus: focus
  });
}(window));
