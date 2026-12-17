/* ==========================================================================
   RAWA TV — components/channel-list.js
   Virtualised channel list (Section 3.7): only the rows around the viewport
   are in the DOM, so a playlist with thousands of channels costs the same as
   one with ten. Section 9 requires this, and this TV engine has no Web
   Workers and a slow renderer, so DOM count is the budget that matters.

   How the window works
   --------------------
   Rows are normal-flow elements between two spacers whose heights stand in
   for the rows that are not rendered, so the scrollbar always reflects the
   real list. Every row keeps a constant pitch, which means the absolute
   offset of row N is N * pitch whatever the window is: the list can re-render
   and keep both the scroll position and the focused row in place.

   The window re-centres when focus gets within `overscan` rows of a rendered
   edge, which guarantees the next arrow press always has a rendered row to
   move to. Re-focusing after a re-render is guarded so it cannot recurse.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  /* Row height (96px) + its margin (8px) from tokens.css, i.e.
     --channel-row-pitch. Kept as a number because the spacers need it
     synchronously before layout; if the token changes, change this too. */
  var DEFAULT_PITCH = 104;

  function letterFor(name) {
    var text = String(name === null || name === undefined ? '' : name)
      .replace(/^\s+/, '')
      .replace(/\s+$/, '');
    if (!text) {
      return '?';
    }
    return text.charAt(0).toUpperCase();
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  /**
   * Create a channel list.
   * @param {Object} options
   *   container  {HTMLElement} where the list is appended
   *   channels   {Array} channels to show
   *   onSelect   {Function} (channel) on OK / click
   *   emptyText  {string} translated text for the empty state
   *   rowAction  {Object?} { label, onActivate, className }
   *   isFavorite {Function?} (channel) -> boolean
   *   isPlaying  {Function?} (channel) -> boolean
   *   getMeta    {Function?} (channel) -> string extra meta text
   *   getNumber  {Function?} (channel) -> number
   *   pitch      {number?} row pitch in px
   * @returns {Object} list api
   */
  function create(options) {
    var opts = options || {};
    var container = opts.container;
    var channels = (opts.channels || []).slice();
    var pitch = opts.pitch || DEFAULT_PITCH;
    var overscan = typeof opts.overscan === 'number' ? opts.overscan : 3;
    var rowAction = opts.rowAction || null;

    var root = null;
    var topSpacer = null;
    var bottomSpacer = null;
    var rows = {};          // index -> element (only the rendered window)
    var start = 0;
    var end = 0;
    var anchor = 0;
    var rebinding = false;
    var destroyed = false;
    var emptyText = opts.emptyText || '';
    var emptyTitle = opts.emptyTitle || t('errors.emptyPlaylist');

    if (!container) {
      throw new Error('channelList.create: container is required');
    }

    /* ---- predicates ---------------------------------------------------- */

    function isFavorite(channel) {
      if (typeof opts.isFavorite === 'function') {
        return opts.isFavorite(channel) === true;
      }
      return !!(RAWA.state && RAWA.state.isFavorite(channel.id));
    }

    function isPlaying(channel) {
      if (typeof opts.isPlaying === 'function') {
        return opts.isPlaying(channel) === true;
      }
      if (RAWA.player && typeof RAWA.player.isActiveForChannel === 'function') {
        return RAWA.player.isActiveForChannel(channel.id) === true;
      }
      return !!(RAWA.state && RAWA.state.currentChannel &&
        RAWA.state.currentChannel.id === channel.id);
    }

    function numberFor(channel, index) {
      if (typeof opts.getNumber === 'function') {
        var value = opts.getNumber(channel, index);
        return value || null;
      }
      return RAWA.state ? RAWA.state.getChannelNumber(channel.id) : null;
    }

    /* ---- row markup ---------------------------------------------------- */

    function paintLogo(wrap, channel) {
      clearNode(wrap);
      if (channel.logo) {
        var img = document.createElement('img');
        img.className = 'channel-item__logo-image';
        img.setAttribute('alt', '');
        /* Lazy by construction: the <img> only exists for rendered rows, so a
           scroll through 5000 channels never fires 5000 requests. */
        img.onerror = function () {
          img.onerror = null;
          clearNode(wrap);
          paintLogoLetter(wrap, channel);
        };
        img.src = channel.logo;
        wrap.appendChild(img);
        return;
      }
      paintLogoLetter(wrap, channel);
    }

    function paintLogoLetter(wrap, channel) {
      var letter = document.createElement('span');
      letter.className = 'channel-item__logo-letter';
      letter.textContent = letterFor(channel.name);
      wrap.appendChild(letter);
    }

    function paintBadges(badges, channel) {
      clearNode(badges);
      if (isPlaying(channel)) {
        var playing = document.createElement('span');
        playing.className = 'channel-item__badge channel-item__badge--playing';
        playing.textContent = t('player.live');
        badges.appendChild(playing);
      }
      if (isFavorite(channel)) {
        var favorite = document.createElement('span');
        favorite.className = 'channel-item__badge channel-item__badge--favorite';
        favorite.setAttribute('aria-label', t('common.favorites'));
        favorite.textContent = '\u2605';
        badges.appendChild(favorite);
      }
      if (rowAction) {
        var action = document.createElement('button');
        action.type = 'button';
        action.className = 'channel-item__action btn btn--secondary btn--sm focusable' +
          (rowAction.className ? ' ' + rowAction.className : '');
        action.setAttribute('data-focusable', '');
        action.setAttribute('tabindex', '-1');
        action.textContent = typeof rowAction.label === 'function'
          ? rowAction.label(channel)
          : rowAction.label;
        action.addEventListener('click', function (event) {
          if (event.preventDefault) {
            event.preventDefault();
          }
          if (event.stopPropagation) {
            event.stopPropagation();
          }
          if (typeof rowAction.onActivate === 'function') {
            rowAction.onActivate(channel);
          }
          return false;
        }, false);
        badges.appendChild(action);
      }
    }

    function paintRow(row, channel, index) {
      row.setAttribute('data-channel-index', String(index));
      row.setAttribute('data-channel-id', channel.id);

      var logo = row.firstChild;
      var number = logo.nextSibling;
      var info = number.nextSibling;
      var badges = info.nextSibling;

      paintLogo(logo, channel);

      var channelNumber = numberFor(channel, index);
      number.textContent = channelNumber ? String(channelNumber) : '';
      number.className = 'channel-item__number' + (channelNumber ? '' : ' is-empty');

      var name = info.firstChild;
      name.textContent = channel.name || '';

      var meta = name.nextSibling;
      clearNode(meta);
      if (channel.category) {
        var category = document.createElement('span');
        category.className = 'channel-item__category';
        category.textContent = channel.category;
        meta.appendChild(category);
      }
      if (typeof opts.getMeta === 'function') {
        var extra = opts.getMeta(channel);
        if (extra) {
          var extraEl = document.createElement('span');
          extraEl.className = 'channel-item__meta-extra';
          extraEl.textContent = extra;
          meta.appendChild(extraEl);
        }
      }
      meta.className = 'channel-item__meta' + (meta.firstChild ? '' : ' is-empty');

      paintBadges(badges, channel);

      /* Rebuilt from scratch, but the focus marker is owned by the focus
         manager: keep it so a status repaint cannot orphan the ring. */
      var focusClass = (row.classList && row.classList.contains('is-focused')) ? ' is-focused' : '';
      row.className = 'channel-item focusable' +
        (isPlaying(channel) ? ' channel-item--playing' : '') + focusClass;
    }

    function createRow(channel, index) {
      var row = document.createElement('div');
      row.className = 'channel-item focusable';
      row.setAttribute('data-focusable', '');
      row.setAttribute('tabindex', '-1');
      row.setAttribute('role', 'listitem');

      row.appendChild(document.createElement('div')).className = 'channel-item__logo';
      row.appendChild(document.createElement('span')).className = 'channel-item__number';

      var info = document.createElement('div');
      info.className = 'channel-item__info';
      info.appendChild(document.createElement('div')).className = 'channel-item__name';
      info.appendChild(document.createElement('div')).className = 'channel-item__meta';
      row.appendChild(info);

      row.appendChild(document.createElement('div')).className = 'channel-item__badges';

      row.addEventListener('click', function (event) {
        if (event.preventDefault) {
          event.preventDefault();
        }
        if (typeof opts.onSelect === 'function') {
          opts.onSelect(channel, index);
        }
        return false;
      }, false);

      paintRow(row, channel, index);
      return row;
    }

    /* ---- windowing ----------------------------------------------------- */

    function viewportRows() {
      var height = root.clientHeight;
      if (!height || height < 1) {
        /* Before the first layout pass, assume a typical TV column. */
        return 8;
      }
      return Math.max(3, Math.ceil(height / pitch));
    }

    function renderEmpty() {
      var empty = document.createElement('div');
      empty.className = 'channel-list__empty screen__empty';

      var title = document.createElement('p');
      title.className = 'screen__empty-title';
      title.textContent = emptyTitle;
      empty.appendChild(title);

      if (emptyText) {
        var text = document.createElement('p');
        text.className = 'screen__empty-text';
        text.textContent = emptyText;
        empty.appendChild(text);
      }
      root.appendChild(empty);
    }

    /** Render the window around `focusIndex` (or the current anchor). */
    function render(focusIndex) {
      var scrollTop = root.scrollTop;
      var visible;
      var span;
      var index;

      clearNode(root);
      rows = {};

      if (!channels.length) {
        start = 0;
        end = 0;
        topSpacer = null;
        bottomSpacer = null;
        renderEmpty();
        return;
      }

      visible = viewportRows();
      span = visible + (overscan * 2);

      start = (typeof focusIndex === 'number' ? focusIndex : anchor) - Math.floor(visible / 2) - overscan;
      if (start < 0) {
        start = 0;
      }
      end = start + span;
      if (end > channels.length) {
        end = channels.length;
        start = Math.max(0, end - span);
      }

      topSpacer = document.createElement('div');
      topSpacer.className = 'channel-list__spacer';
      topSpacer.style.height = (start * pitch) + 'px';
      root.appendChild(topSpacer);

      for (index = start; index < end; index++) {
        var row = createRow(channels[index], index);
        rows[index] = row;
        root.appendChild(row);
      }

      bottomSpacer = document.createElement('div');
      bottomSpacer.className = 'channel-list__spacer';
      bottomSpacer.style.height = ((channels.length - end) * pitch) + 'px';
      root.appendChild(bottomSpacer);

      /* Rebuilding collapses the scroll height for a moment, which clamps
         scrollTop to 0. Restoring it is exact because every row keeps its
         absolute offset (N * pitch) regardless of where the window starts. */
      if (scrollTop) {
        root.scrollTop = scrollTop;
      }
    }

    /**
     * Re-render the window around `index` and put real focus back on that row.
     * Guarded so the resulting focus:changed event cannot re-enter.
     */
    function rebind(index) {
      if (rebinding || destroyed) {
        return false;
      }
      rebinding = true;
      anchor = index;
      render(index);
      var row = rows[index];
      if (row && RAWA.focusManager) {
        RAWA.focusManager.focus(row);
      }
      rebinding = false;
      return true;
    }

    function onFocusChanged(payload) {
      var element = payload && payload.element;
      var index;
      var nearTop;
      var nearBottom;

      if (destroyed || rebinding || !element || !root.contains(element)) {
        return;
      }
      index = Number(element.getAttribute('data-channel-index'));
      if (!element.hasAttribute('data-channel-index') || isNaN(index)) {
        return;
      }

      anchor = index;
      nearTop = index < start + overscan;
      nearBottom = index >= end - overscan;

      if ((nearTop && start > 0) || (nearBottom && end < channels.length)) {
        rebind(index);
      }
    }

    /* ---- public api ---------------------------------------------------- */

    function focusIndex(index) {
      var row;
      if (!channels.length) {
        return false;
      }
      if (index < 0) {
        index = 0;
      }
      if (index >= channels.length) {
        index = channels.length - 1;
      }
      anchor = index;
      row = rows[index];
      if (!row) {
        render(index);
        row = rows[index];
      }
      if (!row || !RAWA.focusManager) {
        return false;
      }
      return RAWA.focusManager.focus(row);
    }

    function focusChannel(channelId) {
      var index = -1;
      var i;
      for (i = 0; i < channels.length; i++) {
        if (channels[i].id === channelId) {
          index = i;
          break;
        }
      }
      if (index === -1) {
        return false;
      }
      return focusIndex(index);
    }

    /** Replace the channel collection and redraw. */
    function update(nextChannels) {
      var focused = RAWA.focusManager ? RAWA.focusManager.getCurrent() : null;
      var wasInside = !!(focused && root.contains(focused));
      channels = (nextChannels || []).slice();
      if (anchor >= channels.length) {
        anchor = Math.max(0, channels.length - 1);
      }
      render(anchor);

      if (wasInside && channels.length) {
        focusIndex(anchor);
      }
    }

    /** Repaint favourite / playing marks without rebuilding the list. */
    function refreshStatus() {
      var index;
      for (index in rows) {
        if (Object.prototype.hasOwnProperty.call(rows, index)) {
          paintRow(rows[index], channels[Number(index)], Number(index));
        }
      }
    }

    function getChannels() {
      return channels.slice();
    }

    function destroy() {
      destroyed = true;
      if (unsubscribeFocus) {
        unsubscribeFocus();
        unsubscribeFocus = null;
      }
      clearNode(root);
      if (root.parentNode) {
        root.parentNode.removeChild(root);
      }
      rows = {};
    }

    function build() {
      root = document.createElement('div');
      root.className = 'channel-list';
      root.setAttribute('role', 'list');
      container.appendChild(root);
      render(0);
      return root;
    }

    var unsubscribeFocus = null;
    build();
    if (RAWA.events) {
      unsubscribeFocus = RAWA.events.on('focus:changed', onFocusChanged);
    }

    return {
      update: update,
      refreshStatus: refreshStatus,
      focusIndex: focusIndex,
      focusChannel: focusChannel,
      getChannels: getChannels,
      /** Change the empty-state wording (e.g. per category or per query). */
      setEmptyText: function (text, title) {
        emptyText = text || '';
        emptyTitle = title || emptyTitle;
        if (!channels.length) {
          clearNode(root);
          renderEmpty();
        }
      },
      getElement: function () {
        return root;
      },
      getRenderedRange: function () {
        return { start: start, end: end, total: channels.length };
      },
      destroy: destroy
    };
  }

  RAWA.channelList = {
    create: create,
    DEFAULT_PITCH: DEFAULT_PITCH
  };
}(window));
