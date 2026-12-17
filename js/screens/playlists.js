/* ==========================================================================
   RAWA TV — screens/playlists.js
   قوائم التشغيل (Section 3.6): the playlist list with status, plus the
   add / rename / refresh / delete actions.

   Adding asks for a name and then a URL through the on-screen keyboard, and
   validates the URL before anything is stored. The playlist service creates
   the entry, downloads and parses it, and reports loading/ready/failed; this
   screen re-renders from the state events without moving focus away from the
   card the viewer is on. Refresh, rename and delete also go through the
   service so an in-flight download is cancelled when its playlist is deleted.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA;
  var t = RAWA.i18n.t;
  var dom = RAWA.dom;
  var SCREEN_ID = 'playlists';

  var root = null;
  var listHost = null;
  var addButton = null;
  var unsubscribers = [];
  var rebuildTimer = null;
  var pendingRebuild = false;

  function trim(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/^\s+/, '')
      .replace(/\s+$/, '');
  }

  function isValidUrl(url) {
    return /^https?:\/\/[^\s]+\.[^\s]+/i.test(url);
  }

  /**
   * Local .m3u/.m3u8 import is a desktop-testing convenience. The TV has no
   * file picker (and no mouse to use one), so the button is hidden there.
   */
  function isDesktopBrowser() {
    return !(global.tizen || (global.webapis && global.webapis.avplay));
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

  /* ---- layout ----------------------------------------------------------- */

  function buildHeader() {
    var header = dom.el('div', 'screen__header');
    var heading = dom.el('div', 'screen__heading');

    heading.appendChild(dom.el('h1', 'screen__title', t('screens.playlists.title')));
    heading.appendChild(dom.el('p', 'screen__subtitle', t('screens.playlists.subtitle')));
    header.appendChild(heading);

    var actions = dom.el('div', 'screen__actions');
    addButton = dom.button('btn btn--primary', t('playlists.add'), function () {
      addPlaylist('');
    });
    actions.appendChild(addButton);
    if (isDesktopBrowser()) {
      actions.appendChild(dom.button('btn btn--secondary',
        t('playlists.importFile'), pickM3uFile));
    }
    header.appendChild(actions);

    root.appendChild(header);
  }

  function buildEmpty() {
    var empty = dom.el('div', 'screen__empty');
    empty.appendChild(dom.el('p', 'screen__empty-title', t('playlists.emptyTitle')));
    empty.appendChild(dom.el('p', 'screen__empty-text', t('playlists.emptyText')));
    empty.appendChild(dom.button('btn btn--primary screen__empty-action', t('playlists.add'), function () {
      addPlaylist('');
    }));
    return empty;
  }

  function buildCard(playlist) {
    var info = statusInfo(playlist.status);
    var count = RAWA.state.getChannelsByPlaylist(playlist.id).length;

    var card = dom.row('playlist-card', function () {
      openActions(playlist);
    });
    card.setAttribute('data-playlist-id', playlist.id);

    var main = dom.el('div', 'playlist-card__main');
    main.appendChild(dom.el('div', 'playlist-card__name', playlist.name));

    /* Status first, then the numbers: "جاهزة • 44 قناة • آخر تحديث …" reads
       as one sentence instead of scattering the badge across the row. */
    var meta = dom.el('div', 'playlist-card__meta');
    meta.appendChild(dom.el('span', 'status-badge status-badge--' + info.modifier, info.text));

    if (count) {
      meta.appendChild(dom.el('span', 'playlist-card__count',
        t('common.channelsCount', { count: count })));
    }
    meta.appendChild(dom.el('span', 'playlist-card__time', playlist.updatedAt
      ? t('playlists.lastUpdated', { time: RAWA.i18n.formatWhen(playlist.updatedAt) })
      : t('playlists.neverUpdated')));

    if (playlist.skipped) {
      meta.appendChild(dom.el('span', 'playlist-card__skipped',
        t('playlists.skipped', { count: playlist.skipped })));
    }
    main.appendChild(meta);

    if (playlist.status === 'failed' && playlist.error) {
      main.appendChild(dom.el('div', 'playlist-card__error', t(playlist.error)));
    } else if (playlist.status === 'pending') {
      main.appendChild(dom.el('div', 'playlist-card__notice', t('playlists.pendingNote')));
    }

    card.appendChild(main);
    return card;
  }

  /** Rebuild the screen from state. Does not move focus. */
  function build() {
    var playlists = RAWA.state.playlists;
    var index;

    dom.clear(root);
    buildHeader();

    listHost = dom.el('div', 'screen__content playlists');
    root.appendChild(listHost);

    if (!playlists.length) {
      listHost.appendChild(buildEmpty());
      return;
    }

    for (index = 0; index < playlists.length; index++) {
      listHost.appendChild(buildCard(playlists[index]));
    }
  }

  function focusPlaylist(playlistId) {
    var card = listHost.querySelector('[data-playlist-id="' + playlistId + '"]');
    if (card) {
      return RAWA.focusManager.focus(card);
    }
    return focusFirst();
  }

  function focusFirst() {
    var first = listHost.querySelector('[data-focusable]');
    if (first) {
      return RAWA.focusManager.focus(first);
    }
    if (addButton) {
      return RAWA.focusManager.focus(addButton);
    }
    return false;
  }

  /* ---- live state updates ----------------------------------------------- */

  function overlayOpen() {
    return !!((RAWA.dialog && RAWA.dialog.isOpen && RAWA.dialog.isOpen()) ||
      (RAWA.keyboard && RAWA.keyboard.isOpen && RAWA.keyboard.isOpen()));
  }

  function cancelRebuildTimer() {
    if (rebuildTimer) {
      global.clearTimeout(rebuildTimer);
      rebuildTimer = null;
    }
  }

  /** Rebuild from state while keeping focus/scroll on the same card. */
  function rebuildPreservingFocus() {
    var focused = RAWA.focusManager ? RAWA.focusManager.getCurrent() : null;
    var wasInRoot = !!(focused && root && root.contains(focused));
    var focusedPlaylistId = wasInRoot && focused.getAttribute
      ? focused.getAttribute('data-playlist-id')
      : null;
    var wasAddButton = !!(addButton && focused === addButton);
    var scrollTop = listHost ? listHost.scrollTop : 0;

    if (!root) {
      return;
    }
    build();
    if (listHost) {
      listHost.scrollTop = scrollTop;
    }

    if (overlayOpen()) {
      pendingRebuild = true;
      return;
    }
    if (focusedPlaylistId) {
      focusPlaylist(focusedPlaylistId);
    } else if (wasAddButton && addButton) {
      RAWA.focusManager.focus(addButton);
    } else if (wasInRoot) {
      focusFirst();
    }
  }

  function scheduleRebuild() {
    if (!root || rebuildTimer) {
      return;
    }
    rebuildTimer = global.setTimeout(function () {
      rebuildTimer = null;
      if (!root) {
        return;
      }
      if (overlayOpen()) {
        pendingRebuild = true;
        return;
      }
      pendingRebuild = false;
      rebuildPreservingFocus();
    }, 0);
  }

  function onOverlayClosed() {
    if (!pendingRebuild || !root || overlayOpen()) {
      return;
    }
    pendingRebuild = false;
    scheduleRebuild();
  }

  function subscribe() {
    unsubscribers.push(RAWA.events.on('state:playlistsChanged', scheduleRebuild));
    unsubscribers.push(RAWA.events.on('state:channelsChanged', scheduleRebuild));
    unsubscribers.push(RAWA.events.on('dialog:closed', onOverlayClosed));
    unsubscribers.push(RAWA.events.on('keyboard:closed', onOverlayClosed));
  }

  function unsubscribe() {
    var index;
    for (index = 0; index < unsubscribers.length; index++) {
      unsubscribers[index]();
    }
    unsubscribers = [];
    cancelRebuildTimer();
    pendingRebuild = false;
  }

  /* ---- add flow --------------------------------------------------------- */

  function defaultPlaylistName(fileName) {
    var name = String(fileName || 'imported.m3u').replace(/\.(m3u8?|txt)$/i, '');
    return name || 'imported.m3u';
  }

  function importM3uFile(file) {
    var reader;
    if (!file || !global.FileReader) {
      return;
    }
    reader = new global.FileReader();
    reader.onload = function () {
      var playlist = RAWA.playlistService.addFromText(
        defaultPlaylistName(file.name),
        String(reader.result || ''),
        file.name
      );
      if (!playlist) {
        return;
      }
      RAWA.toast.show(t('playlists.addSuccess', { name: playlist.name }), {
        kind: 'success',
        duration: 2500
      });
      cancelRebuildTimer();
      build();
      focusPlaylist(playlist.id);
    };
    reader.onerror = function () {
      RAWA.toast.error(t('errors.loadFailed'), 3000);
    };
    reader.readAsText(file);
  }

  function pickM3uFile() {
    var input = global.document.createElement('input');
    input.type = 'file';
    input.accept = '.m3u,.m3u8,text/plain,application/x-mpegURL,application/vnd.apple.mpegurl';
    input.style.display = 'none';
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
      if (file) {
        importM3uFile(file);
      }
    }, false);
    global.document.body.appendChild(input);
    input.click();
  }

  function addPlaylist(prefillName) {
    RAWA.keyboard.open({
      title: t('playlists.nameTitle'),
      hint: t('playlists.nameHint'),
      value: prefillName || '',
      kind: 'text',
      maxLength: 40,
      onSubmit: function (value) {
        var name = trim(value);
        if (!name) {
          RAWA.toast.error(t('errors.nameEmpty'));
          addPlaylist('');
          return;
        }
        askForUrl(name, '');
      }
    });
  }

  function askForUrl(name, prefillUrl) {
    RAWA.keyboard.open({
      title: t('playlists.urlTitle'),
      hint: t('playlists.urlHint'),
      value: prefillUrl || 'https://',
      kind: 'url',
      maxLength: 400,
      onSubmit: function (value) {
        var url = trim(value);
        if (!url) {
          RAWA.toast.error(t('errors.urlEmpty'));
          askForUrl(name, '');
          return;
        }
        if (!isValidUrl(url)) {
          RAWA.toast.error(t('errors.invalidUrl'));
          askForUrl(name, url);
          return;
        }
        var playlist = RAWA.playlistService.add(name, url);
        if (!playlist) {
          askForUrl(name, url);
          return;
        }
        RAWA.toast.show(t('playlists.addSuccess', { name: name }), {
          kind: 'success',
          duration: 2500
        });
        cancelRebuildTimer();
        build();
        focusPlaylist(playlist.id);
      }
    });
  }

  /* ---- row actions ------------------------------------------------------ */

  function openActions(playlist) {
    RAWA.dialog.open({
      title: t('playlists.actionsTitle'),
      text: t('playlists.actionsHint', { name: playlist.name }),
      wide: true,
      buttons: [
        { label: t('playlists.rename'), kind: 'secondary', value: 'rename' },
        { label: t('playlists.refresh'), kind: 'secondary', value: 'refresh' },
        { label: t('playlists.delete'), kind: 'danger', value: 'delete' },
        { label: t('common.close'), kind: 'secondary', value: 'close' }
      ],
      onClose: function (value) {
        /* Runs after the dialog has closed and released its focus trap, so
           opening the keyboard from here is safe. */
        if (value === 'rename') {
          renamePlaylist(playlist);
        } else if (value === 'refresh') {
          refreshPlaylist(playlist);
        } else if (value === 'delete') {
          confirmDelete(playlist);
        }
      }
    });
  }

  function renamePlaylist(playlist) {
    RAWA.keyboard.open({
      title: t('playlists.nameTitle'),
      hint: t('playlists.nameHint'),
      value: playlist.name,
      kind: 'text',
      maxLength: 40,
      onSubmit: function (value) {
        var name = trim(value);
        if (!name) {
          RAWA.toast.error(t('errors.nameEmpty'));
          renamePlaylist(playlist);
          return;
        }
        if (!RAWA.playlistService.rename(playlist.id, name)) {
          return;
        }
        RAWA.toast.show(t('playlists.renamed'), { kind: 'success', duration: 2000 });
        cancelRebuildTimer();
        build();
        focusPlaylist(playlist.id);
      }
    });
  }

  function refreshPlaylist(playlist) {
    if (RAWA.playlistService && typeof RAWA.playlistService.refresh === 'function') {
      RAWA.playlistService.refresh(playlist.id);
      return;
    }
    RAWA.toast.error(t('errors.loadFailed'), 3000);
    focusPlaylist(playlist.id);
  }

  function confirmDelete(playlist) {
    RAWA.dialog.open({
      title: t('playlists.deleteTitle'),
      text: t('playlists.deleteText', { name: playlist.name }),
      buttons: [
        { label: t('playlists.delete'), kind: 'danger', value: 'delete' },
        { label: t('common.cancel'), kind: 'secondary', value: 'cancel' }
      ],
      onClose: function (value) {
        if (value !== 'delete') {
          return;
        }
        RAWA.playlistService.remove(playlist.id);
        RAWA.toast.show(t('playlists.deleted'), { kind: 'info', duration: 2000 });
        cancelRebuildTimer();
        build();
        focusFirst();
      }
    });
  }

  /* ---- lifecycle -------------------------------------------------------- */

  function enter(container) {
    root = container;
    dom.setFullHeight(true);
    build();
    subscribe();
  }

  function leave() {
    unsubscribe();
    dom.setFullHeight(false);
    root = null;
    listHost = null;
    addButton = null;
  }

  function focus() {
    return focusFirst();
  }

  RAWA.router.register(SCREEN_ID, {
    title: t('screens.playlists.title'),
    enter: enter,
    leave: leave,
    focus: focus
  });
}(window));
