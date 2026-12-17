/* ==========================================================================
   RAWA TV — components/dialog.js
   Confirmation / information dialog that traps remote focus until closed.
   Back is handled by app.js: while a dialog is open, Back closes it instead
   of leaving the screen (Section 8 of RAWA-TV.md).
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  var container = null;
  var dialogEl = null;
  var options = null;
  var open = false;

  function createButton(button, index) {
    var element = document.createElement('button');
    element.type = 'button';
    element.className = 'btn focusable' +
      (button.kind === 'primary' ? ' btn--primary' : ' btn--secondary');
    element.setAttribute('data-focusable', '');
    element.setAttribute('tabindex', '-1');
    element.setAttribute('data-dialog-button', String(index));
    element.textContent = button.label;
    element.addEventListener('click', function (event) {
      if (event.preventDefault) {
        event.preventDefault();
      }
      selectButton(index);
      return false;
    });
    return element;
  }

  function selectButton(index) {
    var activeOptions = options;
    var button = activeOptions && activeOptions.buttons ? activeOptions.buttons[index] : null;
    var keepOpen = false;

    if (!button) {
      close();
      return;
    }
    if (typeof button.onSelect === 'function') {
      try {
        keepOpen = button.onSelect() === false;
      } catch (error) {
        if (global.console && global.console.error) {
          global.console.error('[dialog] button handler failed: ' + error.message);
        }
      }
    }
    // A handler may have opened another dialog; do not close that one.
    if (options !== activeOptions) {
      return;
    }
    if (!keepOpen) {
      close(button.value);
    }
  }

  function build() {
    var backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';
    container.appendChild(backdrop);

    dialogEl = document.createElement('div');
    dialogEl.className = 'dialog' + (options.wide ? ' dialog--wide' : '');
    dialogEl.setAttribute('role', 'dialog');
    dialogEl.setAttribute('aria-modal', 'true');

    var header = document.createElement('div');
    header.className = 'dialog__header';
    var title = document.createElement('h2');
    title.className = 'dialog__title';
    title.textContent = options.title || '';
    header.appendChild(title);
    dialogEl.appendChild(header);

    if (options.text) {
      var body = document.createElement('div');
      body.className = 'dialog__body';
      body.textContent = options.text;
      dialogEl.appendChild(body);
    }

    var footer = document.createElement('div');
    footer.className = 'dialog__footer';
    var buttons = options.buttons || [{ label: t('common.ok'), kind: 'primary' }];
    for (var index = 0; index < buttons.length; index++) {
      footer.appendChild(createButton(buttons[index], index));
    }
    dialogEl.appendChild(footer);

    container.appendChild(dialogEl);
    dialogEl.setAttribute('aria-label', options.title || t('dialog.closeLabel'));
  }

  /**
   * Open the dialog.
   * @param {Object} dialogOptions
   *   { title, text, buttons: [{ label, kind, onSelect, value }] }
   * @returns {Object} handle with close().
   */
  function show(dialogOptions) {
    var opts = dialogOptions || {};

    if (open) {
      close();
    }

    container = document.getElementById('dialog-container');
    if (!container) {
      throw new Error('dialog: #dialog-container missing');
    }

    options = {
      title: opts.title || '',
      text: opts.text || '',
      /* wide: used for dialogs with more than two actions (playlist
         rename / refresh / delete), where a narrow footer would overflow. */
      wide: opts.wide === true,
      onClose: typeof opts.onClose === 'function' ? opts.onClose : null,
      buttons: opts.buttons && opts.buttons.length
        ? opts.buttons
        : [{ label: t('common.ok'), kind: 'primary' }]
    };

    container.innerHTML = '';
    build();
    container.hidden = false;
    open = true;

    if (RAWA.focusManager) {
      RAWA.focusManager.setTrap(container);
    }
    if (RAWA.events) {
      RAWA.events.emit('dialog:opened', { title: options.title });
    }

    return { close: close };
  }

  function close(value) {
    if (!open) {
      return false;
    }
    open = false;
    if (container) {
      container.hidden = true;
      container.innerHTML = '';
    }
    dialogEl = null;
    if (RAWA.focusManager) {
      RAWA.focusManager.releaseTrap();
    }
    if (RAWA.events) {
      RAWA.events.emit('dialog:closed', { value: value });
    }
    var onClose = options ? options.onClose : null;
    options = null;
    if (typeof onClose === 'function') {
      try {
        onClose(value);
      } catch (error) {
        if (global.console && global.console.error) {
          global.console.error('[dialog] onClose failed: ' + error.message);
        }
      }
    }
    return true;
  }

  function isOpen() {
    return open;
  }

  RAWA.dialog = {
    open: show,
    close: close,
    isOpen: isOpen
  };
}(window));
