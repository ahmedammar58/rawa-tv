/* ==========================================================================
   RAWA TV — core/focus-manager.js
   The heart of remote navigation.

   Design: focusable elements are declared in markup with the `data-focusable`
   attribute. Movement is decided geometrically inside the active scope, so
   layouts can change per screen without re-registering anything:
     1. Prefer the nearest focusable in the pressed visual direction.
     2. If there is none, move to the nearest neighbouring zone (sidebar,
        screen area, player). This is what makes the RTL layout natural:
        sidebar sits on the right, so RIGHT goes back to it and LEFT goes
        forward into the content.
     3. A trapped scope (dialog / keyboard) can never be left with arrows.

   Guarantees: focus is always on a visible element, the focused element is
   scrolled into view, and the .is-focused class is always applied alongside
   real DOM focus so older engines cannot leave the user without a marker.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var ATTR = 'data-focusable';
  var FOCUS_CLASS = 'is-focused';
  var SCROLL_PADDING = 12;

  /** Containers that participate as navigation zones, in DOM priority order. */
  var ZONE_DEFS = [
    { id: 'dialog', selector: '#dialog-container' },
    { id: 'keyboard', selector: '#keyboard-container' },
    { id: 'sidebar', selector: '#sidebar' },
    { id: 'screen', selector: '#screen-container' },
    { id: 'player', selector: '#player-container' }
  ];

  var state = {
    current: null,
    scope: null,      // trapped container, or null
    restoreTarget: null,
    lastInZone: {},
    initialized: false,
    syncing: false
  };

  /* ---- helpers ---------------------------------------------------------- */

  function hasFocusAttr(element) {
    return !!(element && element.getAttribute && element.hasAttribute(ATTR));
  }

  function isVisible(element) {
    if (!element || element.nodeType !== 1) {
      return false;
    }
    if (!document.documentElement.contains(element)) {
      return false;
    }
    if (element.disabled === true || element.getAttribute('aria-disabled') === 'true') {
      return false;
    }
    var rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) {
      return false;
    }
    return element.getClientRects().length > 0;
  }

  function queryFocusables(root) {
    var found = (root || document).querySelectorAll('[' + ATTR + ']');
    var visible = [];
    var index;
    for (index = 0; index < found.length; index++) {
      if (isVisible(found[index])) {
        visible.push(found[index]);
      }
    }
    return visible;
  }

  function centerOf(rect) {
    return {
      x: rect.left + (rect.width / 2),
      y: rect.top + (rect.height / 2)
    };
  }

  function getZones() {
    var zones = [];
    var index;
    var element;
    var rect;
    for (index = 0; index < ZONE_DEFS.length; index++) {
      element = document.querySelector(ZONE_DEFS[index].selector);
      if (!element) {
        continue;
      }
      if (element.hidden) {
        continue;
      }
      rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) {
        continue;
      }
      zones.push({
        id: ZONE_DEFS[index].id,
        element: element,
        rect: rect
      });
    }
    return zones;
  }

  function zoneIdOf(element) {
    var index;
    var zoneElement;
    for (index = 0; index < ZONE_DEFS.length; index++) {
      zoneElement = document.querySelector(ZONE_DEFS[index].selector);
      if (zoneElement && zoneElement.contains(element)) {
        return ZONE_DEFS[index].id;
      }
    }
    return 'unknown';
  }

  function findScroller(element) {
    var node = element.parentNode;
    var style;
    while (node && node.nodeType === 1) {
      if (global.getComputedStyle) {
        style = global.getComputedStyle(node);
        if (style && (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            node.scrollHeight > node.clientHeight + 1) {
          return node;
        }
      }
      node = node.parentNode;
    }
    return null;
  }

  /** Keep the focused row fully visible inside its scrolling container. */
  function ensureVisible(element) {
    var scroller = findScroller(element);
    var elementRect;
    var scrollerRect;
    if (!scroller) {
      return;
    }
    elementRect = element.getBoundingClientRect();
    scrollerRect = scroller.getBoundingClientRect();

    if (elementRect.top < scrollerRect.top + SCROLL_PADDING) {
      scroller.scrollTop = scroller.scrollTop - (scrollerRect.top - elementRect.top) - SCROLL_PADDING;
    } else if (elementRect.bottom > scrollerRect.bottom - SCROLL_PADDING) {
      scroller.scrollTop = scroller.scrollTop + (elementRect.bottom - scrollerRect.bottom) + SCROLL_PADDING;
    }
  }

  function setFocusedClass(element, active) {
    if (!element) {
      return;
    }
    if (element.classList) {
      if (active) {
        element.classList.add(FOCUS_CLASS);
      } else {
        element.classList.remove(FOCUS_CLASS);
      }
      return;
    }
    // Fallback for engines without classList.
    if (active) {
      if (element.className.indexOf(FOCUS_CLASS) === -1) {
        element.className = element.className ? element.className + ' ' + FOCUS_CLASS : FOCUS_CLASS;
      }
    } else {
      element.className = (' ' + element.className + ' ')
        .replace(' ' + FOCUS_CLASS + ' ', ' ')
        .replace(/^\s+|\s+$/g, '');
    }
  }

  /* ---- geometry --------------------------------------------------------- */

  /**
   * Nearest focusable in one visual direction. The secondary axis is
   * weighted so a row of cards does not jump diagonally.
   */
  function findInDirection(current, candidates, direction) {
    var currentRect = current.getBoundingClientRect();
    var currentCenter = centerOf(currentRect);
    var best = null;
    var bestScore = Infinity;
    var index;
    var candidate;
    var rect;
    var center;
    var deltaX;
    var deltaY;
    var primary;
    var secondary;
    var score;

    for (index = 0; index < candidates.length; index++) {
      candidate = candidates[index];
      if (candidate === current) {
        continue;
      }
      rect = candidate.getBoundingClientRect();
      center = centerOf(rect);
      deltaX = center.x - currentCenter.x;
      deltaY = center.y - currentCenter.y;

      primary = 0;
      secondary = 0;
      if (direction === 'left') {
        primary = -deltaX;
        secondary = Math.abs(deltaY);
      } else if (direction === 'right') {
        primary = deltaX;
        secondary = Math.abs(deltaY);
      } else if (direction === 'up') {
        primary = -deltaY;
        secondary = Math.abs(deltaX);
      } else if (direction === 'down') {
        primary = deltaY;
        secondary = Math.abs(deltaX);
      }

      // The candidate must lie in the requested direction.
      if (primary <= 1) {
        continue;
      }
      // Reject elements that are mostly beside rather than ahead.
      if (secondary > primary * 3) {
        continue;
      }

      score = primary + (secondary * 1.5);
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    return best;
  }

  /** Pick the candidate in a target zone closest on the perpendicular axis. */
  function nearestInZone(zone, direction, currentRect) {
    var candidates = queryFocusables(zone.element);
    var currentCenter = centerOf(currentRect);
    var best = null;
    var bestDistance = Infinity;
    var index;
    var center;
    var distance;

    if (!candidates.length) {
      return null;
    }

    // Prefer the remembered element of that zone when it is still around.
    var remembered = state.lastInZone[zone.id];
    var rememberedIndex = candidates.indexOf(remembered);
    if (rememberedIndex !== -1) {
      return remembered;
    }

    for (index = 0; index < candidates.length; index++) {
      center = centerOf(candidates[index].getBoundingClientRect());
      distance = (direction === 'left' || direction === 'right')
        ? Math.abs(center.y - currentCenter.y)
        : Math.abs(center.x - currentCenter.x);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = candidates[index];
      }
    }
    return best || candidates[0];
  }

  /**
   * Zone-to-zone fallback. Zones are compared by their edges so the RTL
   * sidebar (right) and content (left) naturally take LEFT/RIGHT presses.
   */
  function findInNeighbourZone(current, direction) {
    var zones = getZones();
    var currentZoneId = zoneIdOf(current);
    var currentZone = null;
    var index;
    var zone;
    var currentRect;

    for (index = 0; index < zones.length; index++) {
      if (zones[index].id === currentZoneId) {
        currentZone = zones[index];
      }
    }
    if (!currentZone) {
      return null;
    }
    currentRect = currentZone.rect;

    var bestZone = null;
    var bestGap = Infinity;
    var gap;

    for (index = 0; index < zones.length; index++) {
      zone = zones[index];
      if (zone.id === currentZoneId) {
        continue;
      }
      gap = Infinity;

      if (direction === 'left' && zone.rect.right <= currentRect.left + 4) {
        gap = currentRect.left - zone.rect.right;
      } else if (direction === 'right' && zone.rect.left >= currentRect.right - 4) {
        gap = zone.rect.left - currentRect.right;
      } else if (direction === 'up' && zone.rect.bottom <= currentRect.top + 4) {
        gap = currentRect.top - zone.rect.bottom;
      } else if (direction === 'down' && zone.rect.top >= currentRect.bottom - 4) {
        gap = zone.rect.top - currentRect.bottom;
      }

      if (gap !== Infinity && gap < bestGap) {
        bestGap = gap;
        bestZone = zone;
      }
    }

    if (!bestZone) {
      return null;
    }
    return nearestInZone(bestZone, direction, current.getBoundingClientRect());
  }

  /* ---- public behaviour ------------------------------------------------- */

  function focusElement(element) {
    if (!isVisible(element)) {
      return false;
    }
    if (state.current && state.current !== element) {
      setFocusedClass(state.current, false);
    }
    state.current = element;
    setFocusedClass(element, true);
    try {
      element.focus();
    } catch (error) {
      // Engines without programmatic focus are handled by the class + scroll.
    }
    ensureVisible(element);
    state.lastInZone[zoneIdOf(element)] = element;
    if (RAWA.events) {
      RAWA.events.emit('focus:changed', {
        element: element,
        zoneId: zoneIdOf(element)
      });
    }
    return true;
  }

  function focus(selectorOrElement) {
    var element = selectorOrElement;
    if (typeof selectorOrElement === 'string') {
      element = document.querySelector(selectorOrElement);
    }
    if (!element || !hasFocusAttr(element)) {
      return false;
    }
    return focusElement(element);
  }

  /** Focus the first focusable of a zone (used when entering a screen). */
  function focusZone(zoneId) {
    var index;
    var zoneElement = null;
    var candidates;
    for (index = 0; index < ZONE_DEFS.length; index++) {
      if (ZONE_DEFS[index].id === zoneId) {
        zoneElement = document.querySelector(ZONE_DEFS[index].selector);
      }
    }
    if (!zoneElement) {
      return false;
    }
    candidates = queryFocusables(zoneElement);
    if (!candidates.length) {
      return false;
    }
    return focusElement(candidates[0]);
  }

  /** Focus the first element of the active scope; falls back to the sidebar. */
  function focusFirst() {
    var candidates = queryFocusables(state.scope || document);
    if (candidates.length) {
      return focusElement(candidates[0]);
    }
    return focusZone('sidebar');
  }

  function move(direction) {
    var current = isVisible(state.current) ? state.current : null;
    var candidates;
    var target;

    if (!current) {
      return focusFirst();
    }

    candidates = queryFocusables(state.scope || document);
    target = findInDirection(current, candidates, direction);

    if (!target && !state.scope) {
      target = findInNeighbourZone(current, direction);
    }

    if (!target) {
      return false;
    }
    return focusElement(target);
  }

  /** Re-validate focus after a screen re-renders. */
  function refresh() {
    if (!isVisible(state.current)) {
      return focusFirst();
    }
    setFocusedClass(state.current, true);
    ensureVisible(state.current);
    return true;
  }

  /** Confine arrow navigation to a container (dialogs, keyboards). */
  function setTrap(container, options) {
    var opts = options || {};
    state.restoreTarget = isVisible(state.current) ? state.current : null;
    state.scope = container || null;
    if (opts.focusFirst !== false) {
      var candidates = queryFocusables(state.scope);
      if (candidates.length) {
        focusElement(candidates[0]);
      }
    }
  }

  /** Release the trap and restore the previous focus when possible. */
  function releaseTrap() {
    var restore = state.restoreTarget;
    state.scope = null;
    state.restoreTarget = null;
    if (isVisible(restore)) {
      focusElement(restore);
      return true;
    }
    return focusFirst();
  }

  function isTrapped() {
    return !!state.scope;
  }

  function getCurrent() {
    return state.current;
  }

  function clear() {
    if (state.current) {
      setFocusedClass(state.current, false);
    }
    state.current = null;
  }

  function onFocusIn(event) {
    var target = event.target;
    if (state.syncing || !hasFocusAttr(target)) {
      return;
    }
    if (target === state.current) {
      return;
    }
    if (!isVisible(target)) {
      return;
    }
    state.syncing = true;
    focusElement(target);
    state.syncing = false;
  }

  function init() {
    if (state.initialized) {
      return;
    }
    document.addEventListener('focusin', onFocusIn, true);
    state.initialized = true;
  }

  function destroy() {
    document.removeEventListener('focusin', onFocusIn, true);
    clear();
    state.initialized = false;
    state.scope = null;
    state.restoreTarget = null;
    state.lastInZone = {};
  }

  RAWA.focusManager = {
    init: init,
    destroy: destroy,
    move: move,
    focus: focus,
    focusFirst: focusFirst,
    focusZone: focusZone,
    refresh: refresh,
    setTrap: setTrap,
    releaseTrap: releaseTrap,
    isTrapped: isTrapped,
    getCurrent: getCurrent,
    clear: clear,
    isVisible: isVisible
  };
}(window));
