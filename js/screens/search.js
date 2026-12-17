/* ==========================================================================
   RAWA TV — screens/search.js
   البحث (Section 3.6): on-screen keyboard + live results.

   The search field is a focus target, not an <input>: pressing OK opens the
   on-screen keyboard, and results update on every key press while it is open
   (the keyboard is a bottom sheet, so the results stay visible above it).
   Pressing "تم" closes the keyboard and moves focus into the results, so the
   viewer never has to hunt for the list.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA;
  var t = RAWA.i18n.t;
  var dom = RAWA.dom;
  var SCREEN_ID = 'search';
  var MIN_QUERY = 2;

  var root = null;
  var content = null;
  var fieldText = null;
  var countLabel = null;
  var resultsHost = null;
  var channelList = null;
  var query = '';

  /* ---- markup ----------------------------------------------------------- */

  function buildHeader() {
    var header = dom.el('div', 'screen__header');
    var heading = dom.el('div', 'screen__heading');
    heading.appendChild(dom.el('h1', 'screen__title', t('screens.search.title')));
    heading.appendChild(dom.el('p', 'screen__subtitle', t('screens.search.subtitle')));
    header.appendChild(heading);
    root.appendChild(header);
  }

  function buildField() {
    var field = dom.row('search__field', openKeyboard);
    field.setAttribute('role', 'button');
    field.setAttribute('aria-label', t('search.field'));

    fieldText = dom.el('div', 'search__field-text', '');
    field.appendChild(fieldText);

    field.appendChild(dom.el('div', 'search__field-hint', t('search.hint')));
    content.appendChild(field);
  }

  function renderField() {
    dom.clear(fieldText);
    if (query) {
      fieldText.appendChild(dom.el('span', 'search__value', query));
    } else {
      fieldText.appendChild(dom.el('span', 'search__placeholder', t('search.placeholder')));
    }
  }

  function buildCountRow() {
    var row = dom.el('div', 'search__count-row');
    countLabel = dom.el('span', 'search__count', '');
    row.appendChild(countLabel);
    content.appendChild(row);
  }

  function buildHintBlock() {
    var empty = dom.el('div', 'screen__empty search__empty');
    empty.appendChild(dom.el('p', 'screen__empty-title', t('search.emptyQueryTitle')));
    empty.appendChild(dom.el('p', 'screen__empty-text', t('search.emptyQueryText')));
    return empty;
  }

  /* ---- results ---------------------------------------------------------- */

  function renderResults() {
    var results;

    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    dom.clear(resultsHost);

    if (query.length < MIN_QUERY) {
      dom.setText(countLabel, '');
      resultsHost.appendChild(buildHintBlock());
      return;
    }

    results = RAWA.state.searchChannels(query);
    dom.setText(countLabel, results.length ? t('search.resultsCount', { count: results.length }) : '');

    if (!results.length) {
      resultsHost.appendChild(buildEmptyResults());
      return;
    }

    channelList = RAWA.channelList.create({
      container: resultsHost,
      channels: results,
      onSelect: function (channel) {
        RAWA.router.navigate('live-tv', { channelId: channel.id });
      }
    });
  }

  function buildEmptyResults() {
    var empty = dom.el('div', 'screen__empty');
    empty.appendChild(dom.el('p', 'screen__empty-title', t('search.noResultsTitle')));
    empty.appendChild(dom.el('p', 'screen__empty-text', t('search.noResultsText', { query: query })));
    return empty;
  }

  /**
   * Apply a new query string.
   * @param {string} value New query.
   * @param {boolean} takeFocus Move focus into the results when true (after
   *   the keyboard was submitted).
   */
  function setQuery(value, takeFocus) {
    query = String(value === null || value === undefined ? '' : value)
      .replace(/\s+$/, '');
    renderField();
    renderResults();
    if (takeFocus && channelList) {
      channelList.focusIndex(0);
    }
  }

  /* ---- keyboard --------------------------------------------------------- */

  function openKeyboard() {
    RAWA.keyboard.open({
      title: t('search.keyboardTitle'),
      hint: t('search.hint'),
      value: query,
      kind: 'search',
      maxLength: 40,
      onChange: function (value) {
        setQuery(value, false);
      },
      onSubmit: function (value) {
        setQuery(value, true);
        if (!channelList) {
          /* Nothing to focus: keep the field reachable. */
          RAWA.focusManager.focus('.search__field');
        }
      }
    });
  }

  /* ---- lifecycle -------------------------------------------------------- */

  function enter(container) {
    root = container;
    dom.clear(root);
    dom.setFullHeight(true);

    buildHeader();

    content = dom.el('div', 'screen__content search');
    root.appendChild(content);

    buildField();
    buildCountRow();

    resultsHost = dom.el('div', 'search__results');
    content.appendChild(resultsHost);

    renderField();
    renderResults();
  }

  function leave() {
    dom.setFullHeight(false);
    if (channelList) {
      channelList.destroy();
      channelList = null;
    }
    root = null;
    content = null;
    fieldText = null;
    countLabel = null;
    resultsHost = null;
  }

  function focus() {
    return RAWA.focusManager.focus(root.querySelector('.search__field'));
  }

  RAWA.router.register(SCREEN_ID, {
    title: t('screens.search.title'),
    enter: enter,
    leave: leave,
    focus: focus
  });
}(window));
