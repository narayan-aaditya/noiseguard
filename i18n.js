/* ==========================================================
   NoiseGuard — i18n.js  (English / Hindi engine)
   - Plain text on the page is translated by exact English match
     (dictionary lives in hi.js).
   - Text added later by other scripts is translated automatically.
   - Text with inline markup uses data-i18n-html="id".
   - Anything inside data-no-i18n is never touched.
   If the dictionary is missing, the site simply stays in English.
   ========================================================== */
(function () {
  'use strict';
  var LS = 'noiseguard.lang';
  var HI = {}, HI_HTML = {};
  var lang = 'en';
  try { if (localStorage.getItem(LS) === 'hi') lang = 'hi'; } catch (e) { /* ignore */ }
  var listeners = [];

  var NG = window.NG = window.NG || {};

  function tpl(s, v) {
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] != null ? v[k] : m; });
  }
  NG.t = function (key, vars) {
    var s = key;
    if (lang === 'hi' && Object.prototype.hasOwnProperty.call(HI, key)) s = HI[key];
    return vars ? tpl(s, vars) : s;
  };
  NG.lang = function () { return lang; };
  NG.locale = function () { return lang === 'hi' ? 'hi-IN' : 'en-IN'; };
  NG.addDict = function (dict, html) {
    var k;
    for (k in dict) if (Object.prototype.hasOwnProperty.call(dict, k)) HI[k] = dict[k];
    for (k in (html || {})) if (Object.prototype.hasOwnProperty.call(html, k)) HI_HTML[k] = html[k];
  };
  NG.onLang = function (fn) { listeners.push(fn); };
  NG.dictSize = function () { return Object.keys(HI).length; };

  var nodeRec = new WeakMap(), attrRec = new WeakMap(), htmlRec = new WeakMap();
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

  function blocked(el) {
    return !!(el && el.closest && el.closest('[data-no-i18n],[data-i18n-html],script,style,textarea'));
  }

  function trText(node) {
    var cur = node.nodeValue, rec = nodeRec.get(node), en;
    if (!rec && lang === 'en') return;
    en = (rec && cur === rec.shown) ? rec.en : cur;
    var core = en.trim();
    if (!core) return;
    if (blocked(node.parentNode)) return;
    var hi = (lang === 'hi' && Object.prototype.hasOwnProperty.call(HI, core)) ? HI[core] : undefined;
    var shown = hi === undefined ? en : en.replace(core, function () { return hi; });
    if (cur !== shown) node.nodeValue = shown;
    nodeRec.set(node, { en: en, shown: shown });
  }

  function trAttrs(el) {
    if (!el.getAttribute) return;
    var rec = attrRec.get(el) || {};
    ATTRS.forEach(function (a) {
      var cur = el.getAttribute(a);
      if (cur == null) return;
      var r = rec[a], en = (r && cur === r.shown) ? r.en : cur;
      if (!r && lang === 'en') return;
      var core = en.trim();
      var hi = (lang === 'hi' && core && Object.prototype.hasOwnProperty.call(HI, core)) ? HI[core] : undefined;
      var shown = hi === undefined ? en : hi;
      if (cur !== shown) el.setAttribute(a, shown);
      rec[a] = { en: en, shown: shown };
    });
    attrRec.set(el, rec);
  }

  function trHtml(el) {
    var id = el.getAttribute('data-i18n-html');
    var r = htmlRec.get(el);
    if (!r) { r = { en: el.innerHTML }; htmlRec.set(el, r); }
    var want = (lang === 'hi' && HI_HTML[id]) ? HI_HTML[id] : r.en;
    if (el.innerHTML !== want) el.innerHTML = want;
  }

  function apply(root) {
    root = root || document.body;
    if (!root) return;
    if (root.nodeType === 3) { trText(root); return; }
    if (root.nodeType !== 1) return;
    var list = [], n;
    if (root.matches && root.matches('[data-i18n-html]')) trHtml(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    while ((n = w.nextNode())) list.push(n);
    list.forEach(trText);
    trAttrs(root);
    Array.prototype.forEach.call(root.querySelectorAll('[placeholder],[aria-label],[title],[alt]'), trAttrs);
    Array.prototype.forEach.call(root.querySelectorAll('[data-i18n-html]'), trHtml);
  }
  NG.apply = apply;

  var observing = false;
  function observe() {
    if (observing || !window.MutationObserver || !document.body) return;
    observing = true;
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === 'characterData') trText(m.target);
        else Array.prototype.forEach.call(m.addedNodes, function (n) {
          if (n.nodeType === 3) trText(n);
          else if (n.nodeType === 1) apply(n);
        });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  NG.setLang = function (l) {
    l = (l === 'hi') ? 'hi' : 'en';
    if (l === lang) return;
    lang = l;
    try { localStorage.setItem(LS, l); } catch (e) { /* ignore */ }
    document.documentElement.lang = l;
    apply(document.body);
    listeners.forEach(function (fn) { try { fn(l); } catch (e) { if (window.console) console.error(e); } });
  };

  NG.init = function () {
    document.documentElement.lang = lang;
    apply(document.body);
    observe();
  };
  // runs after hi.js has loaded the dictionary (hi.js calls NG.init)
  if (document.readyState !== 'loading') { /* init is triggered by hi.js */ }
})();
