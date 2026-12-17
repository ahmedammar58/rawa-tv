/* ==========================================================================
   RAWA TV — components/on-screen-keyboard.js
   Remote-friendly keyboard (Section 3.7). TV text input is unreliable, so the
   app never asks the user to type with the system IME: every character is a
   focusable key.

   Modes are chosen by the caller:
     'text'   Arabic + English + numbers (names)
     'search' Arabic + English (channel search)
     'url'    English + numbers/URL symbols, plus an "https://" shortcut

   The keyboard traps focus (like a dialog) and Back cancels it. A printable
   character from a real keyboard is accepted as a convenience for development,
   but nothing in the UI depends on that path.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  /* Standard Arabic layout plus the hamza forms people actually need when
     typing channel names (أخبار, إم بي سي, آفاق). Search also folds these
     forms, so a missing hamza is not a dead end. */
  var AR_ROWS = [
    ['\u0636', '\u0635', '\u062B', '\u0642', '\u0641', '\u063A', '\u0639', '\u0647', '\u062E', '\u062D', '\u062C', '\u062F', '\u0630'],
    ['\u0634', '\u0633', '\u064A', '\u0628', '\u0644', '\u0627', '\u062A', '\u0646', '\u0645', '\u0643', '\u0637'],
    ['\u0626', '\u0621', '\u0624', '\u0631', '\u0644\u0627', '\u0649', '\u0629', '\u0648', '\u0632', '\u0638'],
    ['\u0623', '\u0625', '\u0622', '\u0644\u0623', '\u0644\u0625']
  ];

  var EN_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm']
  ];

  /* Numbers plus the URL punctuation listed in Section 3.7, followed by the
     few extra characters a query string needs. */
  var NUM_ROWS = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    [':', '/', '.', '-', '_', '?', '=', '&'],
    ['@', '%', '+', '#', '~', '*', '(', ')']
  ];

  var MODES_BY_KIND = {
    text: ['ar', 'en', 'num'],
    search: ['ar', 'en'],
    url: ['en', 'num']
  };

  var MODE_LABELS = {
    ar: 'keyboard.modeAr',
    en: 'keyboard.modeEn',
    num: 'keyboard.modeNum'
  };

  var state = {
    open: false,
    value: '',
    mode: 'ar',
    shift: false,
    kind: 'text',
    maxLength: 0,
    options: null,
    root: null,
    fieldText: null,
    modesBar: null,
    keysArea: null,
    actionsArea: null
  };

  var escapeHandler = null;

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function availableModes() {
    return MODES_BY_KIND[state.kind] || MODES_BY_KIND.text;
  }

  /* ---- value handling --------------------------------------------------- */

  function notifyChange() {
    if (state.options && typeof state.options.onChange === 'function') {
      state.options.onChange(state.value);
    }
  }

  function appendText(text) {
    if (state.maxLength && (state.value.length + text.length) > state.maxLength) {
      return;
    }
    state.value += text;
    renderField();
    notifyChange();
  }

  function backspace() {
    if (!state.value.length) {
      return;
    }
    state.value = state.value.substring(0, state.value.length - 1);
    renderField();
    notifyChange();
  }

  function clearValue() {
    if (!state.value.length) {
      return;
    }
    state.value = '';
    renderField();
    notifyChange();
  }

  function renderField() {
    if (!state.fieldText) {
      return;
    }
    var empty = !state.value.length;
    var text = document.createElement('span');
    text.className = 'keyboard__value' + (empty ? ' is-empty' : '');
    text.textContent = empty ? t('keyboard.placeholder') : state.value;
    clearNode(state.fieldText);
    state.fieldText.appendChild(text);

    var caret = document.createElement('span');
    caret.className = 'keyboard__caret';
    state.fieldText.appendChild(caret);

    if (state.options && state.options.onChange) {
      /* Keep the newest characters visible when the value is long. */
      state.fieldText.scrollLeft = 0;
    }
  }

  /* ---- keys ------------------------------------------------------------- */

  function keyLabel(value) {
    if (state.mode === 'en' && state.shift) {
      return value.toUpperCase();
    }
    return value;
  }

  function insert(value) {
    appendText(state.mode === 'en' && state.shift ? value.toUpperCase() : value);
  }

  function createKey(label, cssClass, onActivate) {
    var key = document.createElement('button');
    key.type = 'button';
    key.className = 'keyboard__key focusable' + (cssClass ? ' ' + cssClass : '');
    key.setAttribute('data-focusable', '');
    key.setAttribute('tabindex', '-1');
    key.textContent = label;
    key.addEventListener('click', function (event) {
      if (event.preventDefault) {
        event.preventDefault();
      }
      onActivate();
      return false;
    }, false);
    return key;
  }

  function buildLetterRow(values) {
    var row = document.createElement('div');
    row.className = 'keyboard__row';
    var index;
    for (index = 0; index < values.length; index++) {
      (function (value) {
        row.appendChild(createKey(keyLabel(value), 'keyboard__key--letter', function () {
          insert(value);
        }));
      }(values[index]));
    }
    return row;
  }

  function buildModesBar() {
    var modes = availableModes();
    var index;
    clearNode(state.modesBar);
    for (index = 0; index < modes.length; index++) {
      (function (mode) {
        var button = createKey(t(MODE_LABELS[mode]), 'keyboard__mode', function () {
          if (state.mode === mode) {
            return;
          }
          state.mode = mode;
          state.shift = false;
          renderModesBar();
          renderKeys();
          renderActions();
          focusFirstKey();
        });
        if (mode === state.mode) {
          button.className += ' is-active';
        }
        state.modesBar.appendChild(button);
      }(modes[index]));
    }
  }

  function buildKeysArea() {
    var rows = state.mode === 'ar' ? AR_ROWS : (state.mode === 'en' ? EN_ROWS : NUM_ROWS);
    var index;
    clearNode(state.keysArea);
    for (index = 0; index < rows.length; index++) {
      state.keysArea.appendChild(buildLetterRow(rows[index]));
    }
  }

  function buildActionsArea() {
    var row = document.createElement('div');
    row.className = 'keyboard__row keyboard__row--actions';
    clearNode(state.actionsArea);

    row.appendChild(createKey(t('keyboard.space'), 'keyboard__key--wide', function () {
      appendText(' ');
    }));
    row.appendChild(createKey(t('keyboard.backspace'), 'keyboard__key--wide', backspace));
    row.appendChild(createKey(t('keyboard.clear'), 'keyboard__key--wide', clearValue));

    if (state.mode === 'en') {
      row.appendChild(createKey(t('keyboard.shift'), 'keyboard__key--wide' +
        (state.shift ? ' is-active' : ''), function () {
        state.shift = !state.shift;
        renderKeys();
        renderActions();
        focusFirstKey();
      }));
    }
    if (state.kind === 'url') {
      row.appendChild(createKey(t('keyboard.urlPrefix'), 'keyboard__key--wide', function () {
        appendText('https://');
      }));
    }
    state.actionsArea.appendChild(row);
  }

  function renderModesBar() {
    buildModesBar();
  }

  function renderKeys() {
    buildKeysArea();
  }

  function renderActions() {
    buildActionsArea();
  }

  function focusFirstKey() {
    if (!RAWA.focusManager || !state.keysArea) {
      return;
    }
    var first = state.keysArea.querySelector('[data-focusable]');
    if (first) {
      RAWA.focusManager.focus(first);
    }
  }

  /* ---- structure -------------------------------------------------------- */

  function buildHeader() {
    var header = document.createElement('div');
    header.className = 'keyboard__header';

    var heading = document.createElement('div');
    heading.className = 'keyboard__heading';

    var title = document.createElement('div');
    title.className = 'keyboard__title';
    title.textContent = state.options.title || t('keyboard.title');
    heading.appendChild(title);

    if (state.options.hint) {
      var hint = document.createElement('div');
      hint.className = 'keyboard__hint';
      hint.textContent = state.options.hint;
      heading.appendChild(hint);
    }
    header.appendChild(heading);

    var field = document.createElement('div');
    field.className = 'keyboard__input-display';
    field.setAttribute('role', 'textbox');
    field.setAttribute('aria-label', state.options.title || t('keyboard.title'));
    if (state.kind === 'url') {
      field.setAttribute('dir', 'ltr');
    }
    state.fieldText = field;
    header.appendChild(field);

    return header;
  }

  function buildFooter() {
    var footer = document.createElement('div');
    footer.className = 'keyboard__footer';

    /* "تم" first: in RTL that puts the confirming action on the right, the
       position the eye and the thumb reach first. */
    var done = createKey(t('keyboard.done'), 'keyboard__key--done keyboard__key--wide', function () {
      submit();
    });
    var cancel = createKey(t('keyboard.cancel'), 'keyboard__key--cancel keyboard__key--wide', function () {
      close(true);
    });
    footer.appendChild(done);
    footer.appendChild(cancel);
    return footer;
  }

  function build(options) {
    var container = document.getElementById('keyboard-container');
    var backdrop;
    var keyboard;

    if (!container) {
      throw new Error('keyboard: #keyboard-container missing');
    }
    container.innerHTML = '';

    backdrop = document.createElement('div');
    backdrop.className = 'keyboard-backdrop';
    container.appendChild(backdrop);

    keyboard = document.createElement('div');
    keyboard.className = 'keyboard';
    keyboard.setAttribute('role', 'dialog');
    keyboard.setAttribute('aria-modal', 'true');
    keyboard.setAttribute('aria-label', options.title || t('keyboard.title'));

    keyboard.appendChild(buildHeader());

    state.modesBar = document.createElement('div');
    state.modesBar.className = 'keyboard__modes';
    keyboard.appendChild(state.modesBar);

    state.keysArea = document.createElement('div');
    state.keysArea.className = 'keyboard__layout';
    keyboard.appendChild(state.keysArea);

    state.actionsArea = document.createElement('div');
    state.actionsArea.className = 'keyboard__actions';
    keyboard.appendChild(state.actionsArea);

    keyboard.appendChild(buildFooter());

    container.appendChild(keyboard);
    container.hidden = false;
    state.root = container;

    renderModesBar();
    renderKeys();
    renderActions();
    renderField();

    if (RAWA.focusManager) {
      RAWA.focusManager.setTrap(container);
    }
    focusFirstKey();
  }

  /* ---- physical keyboard (development convenience) ---------------------- */

  function onKeyDown(event) {
    var key = event.key;
    if (!state.open || !key || key.length !== 1) {
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    if (event.preventDefault) {
      event.preventDefault();
    }
    if (event.stopPropagation) {
      event.stopPropagation();
    }
    appendText(key);
  }

  /* ---- lifecycle -------------------------------------------------------- */

  /**
   * Open the keyboard.
   * @param {Object} options
   *   title     {string} translated title
   *   hint      {string} translated hint shown under the title
   *   value     {string} initial value
   *   kind      {string} 'text' | 'search' | 'url'
   *   maxLength {number} optional limit
   *   onChange  {Function} (value) live updates while typing
   *   onSubmit  {Function} (value) on "تم"
   *   onCancel  {Function} on Back / "إلغاء"
   * @returns {Object} handle { close }
   */
  function open(options) {
    var opts = options || {};
    var modes;

    if (state.open) {
      close(true);
    }

    state.options = opts;
    state.value = typeof opts.value === 'string' ? opts.value : '';
    state.kind = MODES_BY_KIND[opts.kind] ? opts.kind : 'text';
    state.maxLength = typeof opts.maxLength === 'number' ? opts.maxLength : 0;
    state.shift = false;
    state.mode = (opts.kind === 'url') ? 'en' : 'ar';

    modes = availableModes();
    if (modes.indexOf(state.mode) === -1) {
      state.mode = modes[0];
    }

    state.open = true;
    build(state.options);

    if (!escapeHandler) {
      escapeHandler = onKeyDown;
      document.addEventListener('keydown', escapeHandler, true);
    }

    if (RAWA.events) {
      RAWA.events.emit('keyboard:opened', { kind: state.kind });
    }
    return { close: function () { close(true); } };
  }

  function submit() {
    var value = state.value;
    var onSubmit = state.options ? state.options.onSubmit : null;
    close(false);
    if (typeof onSubmit === 'function') {
      onSubmit(value);
    }
  }

  /**
   * Close the keyboard.
   * @param {boolean} cancelled True to call onCancel.
   */
  function close(cancelled) {
    var onCancel;

    if (!state.open) {
      return false;
    }
    state.open = false;
    onCancel = state.options ? state.options.onCancel : null;

    if (state.root) {
      state.root.hidden = true;
      state.root.innerHTML = '';
    }
    state.fieldText = null;
    state.modesBar = null;
    state.keysArea = null;
    state.actionsArea = null;
    state.options = null;

    if (escapeHandler) {
      document.removeEventListener('keydown', escapeHandler, true);
      escapeHandler = null;
    }
    if (RAWA.focusManager) {
      RAWA.focusManager.releaseTrap();
    }
    if (RAWA.events) {
      RAWA.events.emit('keyboard:closed', { cancelled: !!cancelled });
    }
    if (cancelled && typeof onCancel === 'function') {
      onCancel();
    }
    return true;
  }

  function isOpen() {
    return state.open;
  }

  RAWA.keyboard = {
    open: open,
    close: close,
    isOpen: isOpen,
    getValue: function () {
      return state.value;
    }
  };
}(window));
