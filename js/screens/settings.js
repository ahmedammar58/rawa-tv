/* ==========================================================================
   RAWA TV — screens/settings.js
   الإعدادات (Section 3.6): playback preferences, interface preferences, app
   info and reset.

    Every row here changes real state: app.js applies the font-size level as
    soon as it changes, the overlay delay is read by player-overlay.js, and
    every change is persisted by app.js through services/storage.js. Rows
    cycle through their values with OK - a TV remote has no space for sliders
    or dropdowns.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA;
  var t = RAWA.i18n.t;
  var dom = RAWA.dom;
  var SCREEN_ID = 'settings';

  var DELAYS = [3000, 5000, 8000, 0];
  var ATTEMPTS = [1, 2, 3, 4, 5];
  var FONT_LEVELS = [1, 2, 3];

  var root = null;
  var rows = [];          // { refresh: function }
  var firstRow = null;

  /* ---- helpers ---------------------------------------------------------- */

  function nextInCycle(values, current) {
    var index;
    for (index = 0; index < values.length; index++) {
      if (values[index] === current) {
        return values[(index + 1) % values.length];
      }
    }
    return values[0];
  }

  function delayLabel(delay) {
    if (delay === 3000) {
      return t('settings.delay3');
    }
    if (delay === 5000) {
      return t('settings.delay5');
    }
    if (delay === 8000) {
      return t('settings.delay8');
    }
    return t('settings.delayNever');
  }

  function fontLabel(level) {
    if (level === 2) {
      return t('settings.fontSize2');
    }
    if (level === 3) {
      return t('settings.fontSize3');
    }
    return t('settings.fontSize1');
  }

  function onChange() {
    var index;
    for (index = 0; index < rows.length; index++) {
      rows[index].refresh();
    }
  }

  /* ---- rows ------------------------------------------------------------- */

  function settingRow(options) {
    var row = dom.button('settings__row', '', function () {
      RAWA.state.setSetting(options.key, options.next());
      onChange();
    });
    row.setAttribute('data-setting', options.key);

    var main = dom.el('span', 'settings__row-main');
    main.appendChild(dom.el('span', 'settings__label', options.label));
    if (options.hint) {
      main.appendChild(dom.el('span', 'settings__hint', options.hint));
    }
    row.appendChild(main);

    var value = dom.el('span', 'settings__value', '');
    row.appendChild(value);

    rows.push({
      refresh: function () {
        dom.setText(value, options.value());
      }
    });

    if (!firstRow) {
      firstRow = row;
    }
    return row;
  }

  function actionRow(options) {
    var row = dom.button('settings__row settings__row--action' +
      (options.danger ? ' settings__row--danger' : ''), '', options.onSelect);
    row.setAttribute('data-setting', options.key);

    var main = dom.el('span', 'settings__row-main');
    main.appendChild(dom.el('span', 'settings__label', options.label));
    if (options.hint) {
      main.appendChild(dom.el('span', 'settings__hint', options.hint));
    }
    row.appendChild(main);

    var value = dom.el('span', 'settings__value settings__value--action',
      options.valueLabel || '');
    row.appendChild(value);

    if (!firstRow) {
      firstRow = row;
    }
    return row;
  }

  function staticRow(label, value) {
    var row = dom.el('div', 'settings__row settings__row--static');
    var main = dom.el('span', 'settings__row-main');
    main.appendChild(dom.el('span', 'settings__label', label));
    row.appendChild(main);
    row.appendChild(dom.el('span', 'settings__value', value));
    return row;
  }

  function section(title) {
    var node = dom.el('section', 'settings__section');
    node.appendChild(dom.el('h2', 'settings__section-title', title));
    root.appendChild(node);
    return node;
  }

  /* ---- sections --------------------------------------------------------- */

  function buildPlayback() {
    var body = section(t('settings.playback'));

    body.appendChild(settingRow({
      key: 'overlayHideDelay',
      label: t('settings.overlayDelay'),
      hint: t('settings.overlayDelayHint'),
      value: function () {
        return delayLabel(RAWA.state.getSetting('overlayHideDelay'));
      },
      next: function () {
        return nextInCycle(DELAYS, RAWA.state.getSetting('overlayHideDelay'));
      }
    }));

    body.appendChild(settingRow({
      key: 'reconnectAttempts',
      label: t('settings.reconnect'),
      hint: t('settings.reconnectHint'),
      value: function () {
        return t('settings.attempts', { count: RAWA.state.getSetting('reconnectAttempts') });
      },
      next: function () {
        return nextInCycle(ATTEMPTS, RAWA.state.getSetting('reconnectAttempts'));
      }
    }));
  }

  function buildInterface() {
    var body = section(t('settings.interface'));

    body.appendChild(settingRow({
      key: 'fontSizeLevel',
      label: t('settings.fontSize'),
      hint: t('settings.fontSizeHint'),
      value: function () {
        return fontLabel(RAWA.state.getSetting('fontSizeLevel'));
      },
      next: function () {
        return nextInCycle(FONT_LEVELS, RAWA.state.getSetting('fontSizeLevel'));
      }
    }));
  }

  function buildInfo() {
    var body = section(t('settings.info'));

    body.appendChild(actionRow({
      key: 'managePlaylists',
      label: t('settings.managePlaylists'),
      onSelect: function () {
        RAWA.router.navigate('playlists');
      },
      valueLabel: ''
    }));

    body.appendChild(staticRow(t('settings.version'), RAWA.version || '1.0.0'));
  }

  function buildReset() {
    var body = section(t('settings.resetSection'));

    body.appendChild(actionRow({
      key: 'reset',
      label: t('settings.reset'),
      danger: true,
      onSelect: confirmReset,
      valueLabel: ''
    }));
  }

  function confirmReset() {
    RAWA.dialog.open({
      title: t('settings.resetTitle'),
      text: t('settings.resetText'),
      buttons: [
        { label: t('settings.reset'), kind: 'danger', value: 'reset' },
        { label: t('common.cancel'), kind: 'secondary', value: 'cancel' }
      ],
      onClose: function (value) {
        if (value !== 'reset') {
          return;
        }
        RAWA.state.resetSettings();
        onChange();
        RAWA.toast.show(t('settings.resetDone'), { kind: 'success', duration: 2500 });
        RAWA.focusManager.focus('[data-setting="reset"]');
      }
    });
  }

  /* ---- lifecycle -------------------------------------------------------- */

  function enter(container) {
    root = container;
    rows = [];
    firstRow = null;

    dom.setFullHeight(true);
    dom.clear(root);

    var header = dom.el('div', 'screen__header');
    var heading = dom.el('div', 'screen__heading');
    heading.appendChild(dom.el('h1', 'screen__title', t('screens.settings.title')));
    heading.appendChild(dom.el('p', 'screen__subtitle', t('screens.settings.subtitle')));
    header.appendChild(heading);
    root.appendChild(header);

    var content = dom.el('div', 'screen__content settings');
    root.appendChild(content);
    root = content;

    buildPlayback();
    buildInterface();
    buildInfo();
    buildReset();

    onChange();
  }

  function leave() {
    dom.setFullHeight(false);
    root = null;
    rows = [];
    firstRow = null;
  }

  function focus() {
    if (firstRow) {
      return RAWA.focusManager.focus(firstRow);
    }
    return false;
  }

  RAWA.router.register(SCREEN_ID, {
    title: t('screens.settings.title'),
    enter: enter,
    leave: leave,
    focus: focus
  });
}(window));
