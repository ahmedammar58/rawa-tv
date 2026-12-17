/* ==========================================================================
   RAWA TV — components/category-list.js
   Categories with channel counts (Section 3.7). "الكل" and "المفضلة" are
   always first, because they are the two answers a viewer needs most often:
   everything, or the channels they picked themselves.

   Two variants share the same data and behaviour:
     column -> the right-hand column of Live TV
     chips  -> the compact wrap grid on Home
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  /**
   * Create a category list.
   * @param {Object} options
   *   container {HTMLElement}
   *   categories {Array} [{ id, name, count }]
   *   activeId {string} 'all' | 'favorites' | category name
   *   variant {string} 'column' | 'chips'
   *   onSelect {Function} (categoryId)
   *   showAll {boolean} default true
   *   showFavorites {boolean} default true
   * @returns {Object} api { update, setActive, getElement, destroy }
   */
  function create(options) {
    var opts = options || {};
    var container = opts.container;
    var categories = (opts.categories || []).slice();
    var variant = opts.variant === 'chips' ? 'chips' : 'column';
    var activeId = opts.activeId || 'all';
    var root = null;
    var items = {};

    if (!container) {
      throw new Error('categoryList.create: container is required');
    }

    function totalCount() {
      var total = 0;
      var index;
      for (index = 0; index < categories.length; index++) {
        total += categories[index].count || 0;
      }
      return total;
    }

    function buildEntries() {
      var entries = [];
      if (opts.showAll !== false) {
        entries.push({ id: 'all', name: t('common.all'), count: totalCount() });
      }
      if (opts.showFavorites !== false) {
        entries.push({
          id: 'favorites',
          name: t('common.favorites'),
          count: typeof opts.favoritesCount === 'function'
            ? opts.favoritesCount()
            : 0
        });
      }
      return entries.concat(categories);
    }

    function createItem(entry) {
      var item = document.createElement('div');
      item.className = 'category-item category-item--' + variant + ' focusable';
      item.setAttribute('data-focusable', '');
      item.setAttribute('tabindex', '-1');
      item.setAttribute('data-category-id', entry.id);
      item.setAttribute('role', 'button');

      var name = document.createElement('span');
      name.className = 'category-item__name';
      name.textContent = entry.name;
      item.appendChild(name);

      var count = document.createElement('span');
      count.className = 'category-item__count';
      count.textContent = String(entry.count || 0);
      item.appendChild(count);

      item.addEventListener('click', function (event) {
        if (event.preventDefault) {
          event.preventDefault();
        }
        setActive(entry.id);
        if (typeof opts.onSelect === 'function') {
          opts.onSelect(entry.id);
        }
        return false;
      }, false);

      if (entry.id === activeId) {
        item.className += ' is-active';
        item.setAttribute('aria-current', 'true');
      }

      items[entry.id] = item;
      return item;
    }

    function render() {
      var entries = buildEntries();
      var index;
      clearNode(root);
      items = {};
      for (index = 0; index < entries.length; index++) {
        root.appendChild(createItem(entries[index]));
      }
    }

    function setActive(categoryId) {
      var id;
      activeId = categoryId;
      for (id in items) {
        if (Object.prototype.hasOwnProperty.call(items, id)) {
          if (id === categoryId) {
            if (items[id].className.indexOf('is-active') === -1) {
              items[id].className += ' is-active';
            }
            items[id].setAttribute('aria-current', 'true');
          } else {
            items[id].className = items[id].className
              .replace(/\s*is-active\s*/g, ' ')
              .replace(/\s+$/, '');
            items[id].removeAttribute('aria-current');
          }
        }
      }
      return true;
    }

    /** Replace the categories and redraw, keeping the active id if present. */
    function update(nextCategories) {
      categories = (nextCategories || []).slice();
      render();
    }

    function destroy() {
      clearNode(root);
      if (root.parentNode) {
        root.parentNode.removeChild(root);
      }
      items = {};
    }

    root = document.createElement('div');
    root.className = 'category-list category-list--' + variant;
    root.setAttribute('role', 'list');
    container.appendChild(root);
    render();

    return {
      update: update,
      setActive: setActive,
      getActive: function () {
        return activeId;
      },
      getElement: function () {
        return root;
      },
      destroy: destroy
    };
  }

  RAWA.categoryList = {
    create: create
  };
}(window));
