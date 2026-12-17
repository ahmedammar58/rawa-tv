/* ==========================================================================
   RAWA TV — core/dom.js
   Small DOM helpers shared by all screens.

   Why this file exists: Section 3 keeps the structure fixed, and this module
   is a deliberate, minimal addition. Every screen needs the same three things
   (create an element with a class and text, create a focusable button, empty
   a node), and repeating ~30 lines of element plumbing across seven screens
   is exactly the kind of duplication that turns into inconsistent focus
   attributes later. One helper keeps every focusable in the app identical.

   ES5 only, no innerHTML with data, so user/playlist text can never be
   interpreted as markup.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};

  /** Create an element: dom.el('div', 'my-class', 'text'). */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = text;
    }
    return node;
  }

  /**
   * Mark a node as reachable by the remote.
   * data-focusable drives focus-manager.js; tabindex="-1" keeps the browser
   * from inserting it into its own (unused, unpredictable) tab order.
   */
  function focusable(node) {
    if (!node) {
      return node;
    }
    node.setAttribute('data-focusable', '');
    node.setAttribute('tabindex', '-1');
    return node;
  }

  /** Create a focusable <button>. */
  function button(className, text, onClick) {
    var node = document.createElement('button');
    node.type = 'button';
    node.className = (className ? className + ' ' : '') + 'focusable';
    focusable(node);
    node.textContent = text || '';
    if (typeof onClick === 'function') {
      node.addEventListener('click', function (event) {
        if (event.preventDefault) {
          event.preventDefault();
        }
        onClick(event);
        return false;
      }, false);
    }
    return node;
  }

  /** Create a focusable <div> (used for rows that are not real buttons). */
  function row(className, onClick) {
    var node = el('div', (className ? className + ' ' : '') + 'focusable');
    focusable(node);
    if (typeof onClick === 'function') {
      node.addEventListener('click', function (event) {
        if (event.preventDefault) {
          event.preventDefault();
        }
        onClick(event);
        return false;
      }, false);
    }
    return node;
  }

  function clear(node) {
    if (!node) {
      return;
    }
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function setText(node, text) {
    if (node) {
      node.textContent = text === undefined || text === null ? '' : String(text);
    }
  }

  /**
   * Switch the screen container between a scrolling page (Home) and a fixed
   * full-height layout where only an inner column scrolls (list screens).
   * Full-height screens keep their header visible while the list moves, which
   * is what makes a long channel list feel stable.
   */
  var FULL_CLASS = 'screen-container--full';

  function setFullHeight(on) {
    var container = document.getElementById('screen-container');
    if (!container) {
      return;
    }
    if (on) {
      if (container.className.indexOf(FULL_CLASS) === -1) {
        container.className += ' ' + FULL_CLASS;
      }
    } else {
      container.className = container.className
        .replace(new RegExp('\\s*' + FULL_CLASS + '\\s*', 'g'), ' ')
        .replace(/\s+$/, '');
      container.scrollTop = 0;
    }
  }

  /**
   * First visible character of a name, used by the logo fallback. Handles
   * Latin and Arabic the same way; the CSS keeps it on a single line.
   */
  function initial(name) {
    var text = String(name === null || name === undefined ? '' : name).replace(/^\s+/, '');
    return text ? text.charAt(0).toUpperCase() : '?';
  }

  RAWA.dom = {
    el: el,
    focusable: focusable,
    button: button,
    row: row,
    clear: clear,
    setText: setText,
    setFullHeight: setFullHeight,
    initial: initial
  };
}(window));
