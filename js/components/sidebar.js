/* ==========================================================================
   RAWA TV — components/sidebar.js
   Main navigation: brand block + the 7 destinations. Always present, always
   reachable, and the visual anchor of the RTL layout (it sits on the right).

   The favourites and recent items carry a live count, which tells a viewer
   whether there is anything new to look at without leaving the current
   screen.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  var ITEMS = [
    { id: 'home', labelKey: 'nav.home', badge: null },
    { id: 'live-tv', labelKey: 'nav.liveTv', badge: null },
    { id: 'favorites', labelKey: 'nav.favorites', badge: 'favorites' },
    { id: 'recent', labelKey: 'nav.recent', badge: 'recent' },
    { id: 'playlists', labelKey: 'nav.playlists', badge: null },
    { id: 'search', labelKey: 'nav.search', badge: null },
    { id: 'settings', labelKey: 'nav.settings', badge: null }
  ];

  var root = null;
  var links = {};
  var badges = {};
  var footer = null;
  var activeId = null;
  var unsubscribers = [];

  function createBrand() {
    var brand = document.createElement('div');
    brand.className = 'sidebar-brand';

    var logo = document.createElement('img');
    logo.className = 'sidebar-brand__logo';
    logo.src = 'icon.png';
    logo.alt = t('sidebar.logoAlt');
    brand.appendChild(logo);

    var name = document.createElement('div');
    name.className = 'sidebar-brand__name';
    name.textContent = t('sidebar.brand');
    brand.appendChild(name);

    var version = document.createElement('div');
    version.className = 'sidebar-brand__version';
    version.textContent = t('sidebar.version', { version: RAWA.version || '1.0.0' });
    brand.appendChild(version);

    return brand;
  }

  function createItem(item) {
    var listItem = document.createElement('li');
    listItem.className = 'sidebar-nav__item';

    var link = document.createElement('a');
    link.className = 'sidebar-nav__link focusable';
    link.href = '#';
    link.setAttribute('data-focusable', '');
    link.setAttribute('tabindex', '-1');
    link.setAttribute('data-screen', item.id);
    link.setAttribute('role', 'link');

    var label = document.createElement('span');
    label.className = 'sidebar-nav__label';
    label.textContent = t(item.labelKey);
    link.appendChild(label);

    if (item.badge) {
      var badge = document.createElement('span');
      badge.className = 'sidebar-nav__badge';
      badge.textContent = '0';
      badge.hidden = true;
      link.appendChild(badge);
      badges[item.badge] = badge;
    }

    link.addEventListener('click', function (event) {
      if (event.preventDefault) {
        event.preventDefault();
      }
      RAWA.router.navigate(item.id);
      return false;
    });

    listItem.appendChild(link);
    links[item.id] = link;
    return listItem;
  }

  function build() {
    var brand;
    var nav;
    var list;
    var index;

    root.innerHTML = '';
    root.setAttribute('aria-label', t('sidebar.mainMenu'));

    brand = createBrand();
    root.appendChild(brand);

    nav = document.createElement('nav');
    nav.className = 'sidebar-nav';
    list = document.createElement('ul');
    list.className = 'sidebar-nav__list';

    for (index = 0; index < ITEMS.length; index++) {
      list.appendChild(createItem(ITEMS[index]));
    }

    nav.appendChild(list);
    root.appendChild(nav);

    footer = document.createElement('div');
    footer.className = 'sidebar-footer';
    root.appendChild(footer);

    updateBadges();
    updateFooter();
  }

  function setBadge(name, count, ariaKey) {
    var badge = badges[name];
    if (!badge) {
      return;
    }
    if (!count) {
      badge.hidden = true;
      badge.textContent = '';
      return;
    }
    badge.hidden = false;
    badge.textContent = String(count);
    if (ariaKey) {
      badge.setAttribute('aria-label', t(ariaKey, { count: count }));
    }
  }

  function updateBadges() {
    setBadge('favorites', RAWA.state.getFavoriteChannels().length, 'sidebar.favoritesBadge');
    setBadge('recent', RAWA.state.getRecentChannels().length, 'sidebar.recentBadge');
  }

  function updateFooter() {
    if (!footer) {
      return;
    }
    footer.innerHTML = '';
    footer.appendChild(document.createTextNode(t('sidebar.brand')));
  }

  function setActive(screenId) {
    var id;
    if (screenId === activeId) {
      return;
    }
    for (id in links) {
      if (Object.prototype.hasOwnProperty.call(links, id)) {
        if (id === screenId) {
          links[id].setAttribute('aria-current', 'true');
        } else {
          links[id].removeAttribute('aria-current');
        }
      }
    }
    activeId = screenId;
  }

  function init(element) {
    if (!element) {
      throw new Error('sidebar.init: container not found');
    }
    root = element;
    build();

    unsubscribers.push(RAWA.events.on('router:changed', function (payload) {
      setActive(payload.screenId);
    }));
    unsubscribers.push(RAWA.events.on('state:favoritesChanged', updateBadges));
    unsubscribers.push(RAWA.events.on('state:recentChanged', updateBadges));
    unsubscribers.push(RAWA.events.on('state:dataLoaded', function () {
      updateBadges();
      updateFooter();
    }));
  }

  function destroy() {
    var index;
    for (index = 0; index < unsubscribers.length; index++) {
      unsubscribers[index]();
    }
    unsubscribers = [];
    links = {};
    badges = {};
    root = null;
    footer = null;
    activeId = null;
  }

  RAWA.sidebar = {
    init: init,
    destroy: destroy,
    setActive: setActive,
    updateBadges: updateBadges,
    items: ITEMS
  };
}(window));
