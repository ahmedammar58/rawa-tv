/* ==========================================================================
   RAWA TV — components/loader.js
   One loading indicator for app boot, playlist loading and chunked-parsing
   progress (Section 3.7). The markup lives in index.html; this module only
   drives its state so several callers cannot race each other's DOM.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};
  var t = RAWA.i18n.t;

  var root = null;
  var textEl = null;
  var progressWrap = null;
  var progressBar = null;
  var visible = false;

  function cache() {
    if (root && document.documentElement.contains(root)) {
      return true;
    }
    root = document.getElementById('loader');
    textEl = document.getElementById('loader-text');
    progressWrap = document.getElementById('loader-progress');
    progressBar = document.getElementById('loader-progress-bar');
    return !!root;
  }

  function setText(text) {
    if (!cache() || !textEl) {
      return;
    }
    textEl.textContent = text || '';
  }

  /**
   * Show the loader.
   * @param {string} text Message; defaults to the generic loading string.
   */
  function show(text) {
    if (!cache()) {
      return;
    }
    root.hidden = false;
    root.className = 'loader';
    setText(text || t('common.loading'));
    visible = true;
  }

  function hide() {
    if (!cache()) {
      return;
    }
    root.hidden = true;
    root.className = 'loader';
    visible = false;
    setProgress(null);
  }

  /**
   * Show determinate progress; pass null to hide the bar.
   * @param {number|null} ratio 0..1
   */
  function setProgress(ratio) {
    if (!cache()) {
      return;
    }
    if (ratio === null || ratio === undefined || isNaN(ratio)) {
      if (progressWrap) {
        progressWrap.hidden = true;
      }
      if (progressBar) {
        progressBar.style.width = '0%';
      }
      return;
    }
    var percent = Math.max(0, Math.min(1, ratio)) * 100;
    if (progressWrap) {
      progressWrap.hidden = false;
    }
    if (progressBar) {
      progressBar.style.width = percent.toFixed(1) + '%';
    }
  }

  /**
   * Show a failure in the loader. Kept visible until hide() so the message
   * cannot disappear before it is read.
   */
  function error(text) {
    if (!cache()) {
      return;
    }
    root.hidden = false;
    root.className = 'loader loader--error';
    setText(text || t('errors.loadFailed'));
    setProgress(null);
    visible = true;
  }

  function isVisible() {
    return visible;
  }

  RAWA.loader = {
    show: show,
    hide: hide,
    setText: setText,
    setProgress: setProgress,
    error: error,
    isVisible: isVisible
  };
}(window));
