/* ==========================================================
   NoiseGuard — extras.js
   Theme, language buttons, welcome quotes, team details,
   history data tools, PDF report, Help page.
   Every part is guarded: one failure never stops the others.
   ========================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn); };
  var setText = function (el, v) { if (el) el.textContent = v; };
  var safe = function (fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } };
  var NG = window.NG = window.NG || {};
  var t = function (k, v) {
    if (NG.t) return NG.t(k, v);
    return String(k).replace(/\{(\w+)\}/g, function (m, n) { return v && v[n] != null ? v[n] : m; });
  };
  var locale = function () { return NG.locale ? NG.locale() : 'en-IN'; };
  var NS = 'http://www.w3.org/2000/svg';
  var store = {
    get: function (k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function icon(id) {
    var s = svgEl('svg', { 'class': 'ico', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    s.appendChild(svgEl('use', { href: '#' + id }));
    return s;
  }
  function fmt(v) { return isFinite(v) ? Number(v).toFixed(1) : '--'; }
  function fmtDur(ms) {
    var s = Math.floor((ms || 0) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return (h ? h + ':' : '') + p(m) + ':' + p(r);
  }

  /* ==========================================================
     THEME (dark / light)
     ========================================================== */
  var THEME_KEY = 'noiseguard.theme';
  function curTheme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function setTheme(th, remember) {
    document.documentElement.setAttribute('data-theme', th);
    if (remember) { try { localStorage.setItem(THEME_KEY, th); } catch (e) { /* ignore */ } }
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', th === 'light' ? '#f1f7f4' : '#07161a');
    paintPrefs();
    document.dispatchEvent(new Event('ng:theme'));
  }
  function paintPrefs() {
    var th = curTheme(), lg = NG.lang ? NG.lang() : 'en';
    $$('.js-theme').forEach(function (b) {
      var u = $('use', b); if (u) u.setAttribute('href', th === 'light' ? '#i-moon' : '#i-sun');
      var lab = th === 'light' ? t('Switch to dark mode') : t('Switch to light mode');
      b.setAttribute('aria-label', lab); b.title = lab;
    });
    $$('.js-lang button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lg ? 'true' : 'false');
    });
  }
  function buildPrefs() {
    $$('[data-prefs]').forEach(function (host) {
      host.textContent = '';
      var seg = el('div', 'lang-seg js-lang');
      seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Language');
      [['en', 'EN', 'English'], ['hi', 'हिं', 'हिन्दी']].forEach(function (x) {
        var b = el('button', '', x[1]);
        b.type = 'button'; b.setAttribute('data-lang', x[0]); b.setAttribute('data-no-i18n', ''); b.title = x[2];
        b.setAttribute('lang', x[0]);
        b.addEventListener('click', function () { if (NG.setLang) NG.setLang(x[0]); paintPrefs(); });
        seg.appendChild(b);
      });
      var tb = el('button', 'theme-btn js-theme');
      tb.type = 'button';
      tb.appendChild(icon('i-sun'));
      tb.addEventListener('click', function () { setTheme(curTheme() === 'light' ? 'dark' : 'light', true); });
      host.appendChild(seg); host.appendChild(tb);
    });
    paintPrefs();
    // follow the system until the visitor makes their own choice
    try {
      var mq = window.matchMedia('(prefers-color-scheme: light)');
      var h = function () {
        var saved = null; try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
        if (saved !== 'light' && saved !== 'dark') setTheme(mq.matches ? 'light' : 'dark', false);
      };
      if (mq.addEventListener) mq.addEventListener('change', h);
    } catch (e) { /* ignore */ }
  }

  /* ==========================================================
     WELCOME GREETING + QUOTES (24 original lines, shuffled)
     ========================================================== */
  var QUOTES = [
    ['A quieter street is a kinder street.', 'शांत गली, दयालु गली।'],
    ['What we measure, we can improve. What we ignore, grows louder.', 'जिसे हम नापते हैं, उसे सुधार सकते हैं; जिसे अनदेखा करते हैं, वह और बढ़ता है।'],
    ['Every decibel saved is a little more peace for someone.', 'बचाया गया हर डेसिबल किसी के लिए थोड़ी और शांति है।'],
    ['Good cities are not silent. They are considerate.', 'अच्छे शहर चुप नहीं होते, वे दूसरों का ख़याल रखते हैं।'],
    ['Listen first. Then act.', 'पहले सुनिए, फिर कदम उठाइए।'],
    ['Your ears work all day and all night. Give them a rest.', 'आपके कान दिन-रात काम करते हैं। उन्हें भी आराम दीजिए।'],
    ['A horn solves nothing that patience cannot.', 'जो बात धैर्य से सुलझ सकती है, उसे हॉर्न नहीं सुलझा सकता।'],
    ['Small habits make quiet neighbourhoods.', 'छोटी-छोटी आदतों से शांत मोहल्ले बनते हैं।'],
    ['Noise has no walls, so care must have none either.', 'शोर की कोई दीवार नहीं होती, इसलिए परवाह की भी कोई दीवार नहीं होनी चाहिए।'],
    ['Healthy minds need quiet corners.', 'स्वस्थ मन को शांत कोने चाहिए।'],
    ['Be the reason your street sleeps well tonight.', 'आज की रात आपकी गली चैन से सोए, इसकी वजह आप बनिए।'],
    ['Peace is a sound too. Make more of it.', 'शांति भी एक आवाज़ है। उसे और बढ़ाइए।'],
    ['Data turns a complaint into a plan.', 'आँकड़े शिकायत को योजना में बदल देते हैं।'],
    ['One honk less, one breath calmer.', 'एक हॉर्न कम, एक साँस ज़्यादा शांत।'],
    ['Sound should serve people, never stress them.', 'आवाज़ को लोगों की सेवा करनी चाहिए, उन्हें तनाव नहीं देना चाहिए।'],
    ['Birds are the city’s oldest residents. Let them be heard.', 'पक्षी शहर के सबसे पुराने निवासी हैं। उनकी आवाज़ को भी सुनाई देने दीजिए।'],
    ['Respect is the softest volume setting.', 'सम्मान सबसे धीमा वॉल्यूम है।'],
    ['A calm mind learns best. Protect it.', 'शांत मन सबसे अच्छा सीखता है। उसे बचाइए।'],
    ['Big change in a city begins with one careful measurement.', 'शहर में बड़ा बदलाव एक सावधानी से लिए गए माप से शुरू होता है।'],
    ['The student who measures today becomes the planner who decides tomorrow.', 'आज नापने वाला विद्यार्थी कल फ़ैसला लेने वाला योजनाकार बनता है।'],
    ['Turn the volume down. Turn the awareness up.', 'आवाज़ घटाइए, जागरूकता बढ़ाइए।'],
    ['Quiet around a hospital is a form of care.', 'अस्पताल के आसपास की शांति भी एक तरह की देखभाल है।'],
    ['Tomorrow’s cities will be judged by how they sound.', 'कल के शहरों को इस बात से परखा जाएगा कि वे कैसे सुनाई देते हैं।'],
    ['Start where you are. Measure what you hear. Improve what you can.', 'जहाँ हैं वहीं से शुरू कीजिए। जो सुनें, उसे नापिए। जो हो सके, उसे सुधारिए।']
  ];
  NG.quotes = QUOTES;
  var qOrder = [], qPos = 0, qTimer = 0, qPaused = false;
  function shuffle() {
    qOrder = QUOTES.map(function (_, i) { return i; });
    for (var i = qOrder.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), x = qOrder[i]; qOrder[i] = qOrder[j]; qOrder[j] = x;
    }
    qPos = 0;
  }
  function paintQuote() {
    var q = $('#wlQuote'); if (!q || !qOrder.length) return;
    var pair = QUOTES[qOrder[qPos]];
    var hi = NG.lang && NG.lang() === 'hi';
    q.textContent = hi ? pair[1] : pair[0];
    q.setAttribute('lang', hi ? 'hi' : 'en');
  }
  function nextQuote(instant) {
    var q = $('#wlQuote'); if (!q) return;
    qPos++;
    if (qPos >= qOrder.length) shuffle();
    if (instant || window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { paintQuote(); return; }
    q.classList.add('fade');
    setTimeout(function () { paintQuote(); q.classList.remove('fade'); }, 450);
  }
  function greeting() {
    var h = new Date().getHours();
    var g = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : h >= 17 && h < 22 ? 'Good evening' : 'Hello';
    var prof = store.get('noiseguard.profile', null);
    var name = prof && prof.name ? String(prof.name).trim().split(/\s+/)[0] : '';
    setText($('#wlHi'), name ? t(g) + ', ' + name : t(g));
  }
  function initWelcome() {
    if (!$('#welcome')) return;
    shuffle(); paintQuote(); greeting();
    on($('#wlNext'), 'click', function () { nextQuote(); restartTimer(); });
    var box = $('#welcome');
    on(box, 'mouseenter', function () { qPaused = true; });
    on(box, 'mouseleave', function () { qPaused = false; });
    on(box, 'focusin', function () { qPaused = true; });
    on(box, 'focusout', function () { qPaused = false; });
    function restartTimer() {
      clearInterval(qTimer);
      qTimer = setInterval(function () { if (!qPaused && !document.hidden) nextQuote(); }, 9000);
    }
    restartTimer();
    on(document, 'ng:profile', greeting);
  }

  /* ==========================================================
     TEAM / GUIDE DETAILS (from site-details.js)
     ========================================================== */
  function clean(v) { return typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, 200) : ''; }
  function getDetails() {
    var d = {};
    try { d = window.NOISEGUARD_DETAILS && typeof window.NOISEGUARD_DETAILS === 'object' ? window.NOISEGUARD_DETAILS : {}; } catch (e) { d = {}; }
    var members = [];
    try {
      if (Array.isArray(d.members)) d.members.slice(0, 4).forEach(function (m) {
        if (m && typeof m === 'object' && clean(m.name)) members.push({ name: clean(m.name), roll: clean(m.roll), role: clean(m.role) });
      });
    } catch (e) { members = []; }
    return {
      projectTitle: clean(d.projectTitle), university: clean(d.university), department: clean(d.department),
      submissionDate: clean(d.submissionDate), guideName: clean(d.guideName), guideDesignation: clean(d.guideDesignation),
      members: members, helpEmail: clean(d.helpEmail), helpFormLink: clean(d.helpFormLink)
    };
  }
  NG.details = getDetails;

  function renderTeam() {
    var box = $('#teamBox'), card = $('#teamCard'); if (!box) return;
    var d = getDetails();
    box.textContent = '';
    var guide = d.guideName ? d.guideName + (d.guideDesignation ? ', ' + d.guideDesignation : '') : '';
    var rows = [['Project title', d.projectTitle], ['University', d.university], ['Department', d.department], ['Submission date', d.submissionDate], ['Guide', guide]]
      .filter(function (r) { return r[1]; });
    if (!rows.length && !d.members.length) { if (card) card.hidden = true; return; }   // nothing filled: hide the whole card
    if (card) card.hidden = false;
    if (rows.length) {
      var dl = el('dl', 'det-grid');
      rows.forEach(function (r) {
        var wrap = el('div'); wrap.appendChild(el('dt', '', r[0]));
        var dd = el('dd', '', r[1]); dd.setAttribute('data-no-i18n', '');
        wrap.appendChild(dd); dl.appendChild(wrap);
      });
      box.appendChild(dl);
    }
    if (d.members.length) {
      box.appendChild(el('h3', 'sub', 'Team members'));
      var grid = el('div', 'member-grid');
      d.members.forEach(function (m) {
        var c = el('div', 'member'); c.setAttribute('data-no-i18n', '');
        c.appendChild(el('b', '', m.name));
        if (m.roll) c.appendChild(el('small', '', t('Roll no.') + ' ' + m.roll));
        if (m.role) c.appendChild(el('small', '', m.role));
        grid.appendChild(c);
      });
      box.appendChild(grid);
    }
  }
  function renderFootTeam() {
    var f = $('#footTeam'); if (!f) return;
    var d = getDetails();
    if (!d.members.length && !d.guideName) { f.textContent = ''; f.hidden = true; return; }
    f.hidden = false;
    var parts = [];
    if (d.members.length) parts.push(t('Project by {names}', { names: d.members.map(function (m) { return m.name; }).join(', ') }));
    if (d.guideName) parts.push(t('Guide: {name}', { name: d.guideName }));
    f.textContent = parts.join(' · ');
  }

  /* ==========================================================
     HISTORY DATA TOOLS
     ========================================================== */
  var DATA_KEYS = ['history', 'community', 'profile', 'calibration', 'location'];
  function dataMsg(txt, bad) {
    var m = $('#dataMsg'); if (!m) return;
    m.textContent = txt; m.classList.toggle('error', !!bad);
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function stamp() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;            // block spreadsheet formula injection
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function numOk(v, a, b) { return typeof v === 'number' && isFinite(v) && v >= a && v <= b; }
  function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
  var LEVEL_KEYS = ['quiet', 'moderate', 'elevated', 'high', 'veryhigh'];

  function sanitizeSession(r) {
    if (!r || typeof r !== 'object') return null;
    if (!numOk(r.avg, 0, 150) || !numOk(r.peak, 0, 150) || !numOk(r.min, 0, 150)) return null;
    var ts = new Date(r.ts); if (isNaN(ts.getTime())) return null;
    var lvl = LEVEL_KEYS.indexOf(r.level) >= 0 ? r.level : (NG.classify ? NG.classify(r.avg).key : 'moderate');
    var lab = NG.classify ? NG.classify(r.avg).label : str(r.status, 20);
    var out = {
      id: numOk(r.id, 0, 9e15) ? r.id : Date.now() + Math.floor(Math.random() * 1000),
      ts: ts.toISOString(), avg: r.avg, peak: r.peak, min: r.min,
      durationMs: numOk(r.durationMs, 0, 9e9) ? r.durationMs : 0,
      source: str(r.source, 40) || 'Not selected', context: str(r.context, 40) || 'Not selected',
      status: lab, level: lvl, place: str(r.place, 80), wx: null, spark: []
    };
    if (r.wx && typeof r.wx === 'object') out.wx = { t: numOk(r.wx.t, -90, 70) ? r.wx.t : null, text: str(r.wx.text, 30), aqi: numOk(r.wx.aqi, 0, 1000) ? r.wx.aqi : null };
    if (Array.isArray(r.spark)) out.spark = r.spark.slice(0, 80).filter(function (v) { return numOk(v, 0, 150); });
    return out;
  }
  function importData(obj) {
    if (!obj || obj.app !== 'noiseguard' || typeof obj.data !== 'object' || !obj.data) throw new Error('format');
    var d = obj.data, out = {};
    if (Array.isArray(d.history)) out.history = d.history.slice(0, 200).map(sanitizeSession).filter(Boolean);
    if (Array.isArray(d.community)) out.community = d.community.slice(0, 50).map(function (p) {
      if (!p || typeof p !== 'object' || !str(p.title, 1) || !str(p.text, 1)) return null;
      return { id: numOk(p.id, 0, 9e15) ? p.id : Date.now(), type: p.type === 'experience' ? 'experience' : 'idea', title: str(p.title, 80), area: str(p.area, 60), text: str(p.text, 400), ts: isNaN(new Date(p.ts)) ? new Date().toISOString() : new Date(p.ts).toISOString() };
    }).filter(Boolean);
    if (d.profile && typeof d.profile === 'object' && str(d.profile.name, 1)) out.profile = { name: str(d.profile.name, 60), email: str(d.profile.email, 100), city: str(d.profile.city, 60), role: str(d.profile.role, 40) || 'Student', created: new Date().toISOString() };
    if (numOk(d.calibration, -60, 60)) out.calibration = d.calibration;
    if (d.location && typeof d.location === 'object' && numOk(d.location.lat, -90, 90) && numOk(d.location.lon, -180, 180) && str(d.location.name, 1)) out.location = { name: str(d.location.name, 60), region: str(d.location.region, 60), lat: d.location.lat, lon: d.location.lon };
    return out;
  }
  function initData() {
    on($('#btnDlJson'), 'click', function () {
      var data = {};
      DATA_KEYS.forEach(function (k) { var v = store.get('noiseguard.' + k, null); if (v !== null) data[k] = v; });
      download('noiseguard-data-' + stamp() + '.json', JSON.stringify({ app: 'noiseguard', version: 1, exported: new Date().toISOString(), data: data }, null, 2), 'application/json');
      dataMsg(t('Your data was downloaded as a JSON file.'));
    });
    on($('#btnDlCsv'), 'click', function () {
      var list = NG.getHistory ? NG.getHistory() : [];
      if (!list.length) { dataMsg(t('There are no saved sessions to export yet.'), true); return; }
      var head = ['date_time', 'average_db', 'peak_db', 'minimum_db', 'duration_seconds', 'noise_source', 'location_context', 'status', 'place'];
      var rows = [head.join(',')].concat(list.map(function (r) {
        return [new Date(r.ts).toISOString(), fmt(r.avg), fmt(r.peak), fmt(r.min), Math.round((r.durationMs || 0) / 1000), r.source, r.context, r.status, r.place].map(csvCell).join(',');
      }));
      download('noiseguard-sessions-' + stamp() + '.csv', '﻿' + rows.join('\r\n'), 'text/csv;charset=utf-8');
      dataMsg(t('Sessions exported as a CSV file. It opens in Excel or Google Sheets.'));
    });
    var file = $('#fileImport');
    on($('#btnImport'), 'click', function () { if (file) file.click(); });
    on(file, 'change', function () {
      var f = file.files && file.files[0]; if (!f) return;
      if (f.size > 2 * 1024 * 1024) { dataMsg(t('That file is too large to be a NoiseGuard data file.'), true); file.value = ''; return; }
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var out = importData(JSON.parse(String(rd.result)));
          if (!window.confirm(t('Import this file? It will replace the data currently saved in this browser.'))) { file.value = ''; return; }
          DATA_KEYS.forEach(function (k) { try { localStorage.removeItem('noiseguard.' + k); } catch (e) { /* ignore */ } });
          Object.keys(out).forEach(function (k) { store.set('noiseguard.' + k, out[k]); });
          dataMsg(t('Data imported. Reloading…'));
          setTimeout(function () { location.reload(); }, 700);
        } catch (e) {
          dataMsg(t('This is not a valid NoiseGuard data file.'), true);
        }
        file.value = '';
      };
      rd.onerror = function () { dataMsg(t('This is not a valid NoiseGuard data file.'), true); };
      rd.readAsText(f);
    });
    on($('#btnWipe'), 'click', function () {
      if (!window.confirm(t('Delete ALL your NoiseGuard data from this browser (history, profile, posts, location, settings)? This cannot be undone.'))) return;
      try {
        Object.keys(localStorage).filter(function (k) { return k.indexOf('noiseguard.') === 0; }).forEach(function (k) { localStorage.removeItem(k); });
      } catch (e) { /* ignore */ }
      dataMsg(t('All your data was deleted. Reloading…'));
      setTimeout(function () { location.reload(); }, 700);
    });
  }

  /* ==========================================================
     REPORT (preview + print to PDF)
     ========================================================== */
  function detailsBlock(d) {
    var dl = el('dl', 'p-meta');
    function row(k, v) {
      if (!v) return;                       // empty details are left out
      var w = el('div'); w.appendChild(el('dt', '', t(k)));
      w.appendChild(el('dd', '', v)); dl.appendChild(w);
    }
    row('Project', d.projectTitle); row('University', d.university);
    row('Department', d.department); row('Submitted', d.submissionDate);
    row('Guide', d.guideName ? d.guideName + (d.guideDesignation ? ', ' + d.guideDesignation : '') : '');
    row('Team', d.members.map(function (m) { return m.name + (m.roll ? ' (' + m.roll + ')' : ''); }).join(', '));
    return dl.children.length ? dl : document.createDocumentFragment();
  }
  function sparkSvg(series) {
    var W = 700, H = 170, pl = 34, pr = 8, pt = 8, pb = 14, MIN = 30, MAX = 100;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': t('Estimated sound level over the session') });
    var y = function (v) { return pt + (H - pt - pb) * (1 - (Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)); };
    [30, 50, 70, 90].forEach(function (v) {
      svg.appendChild(svgEl('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v), stroke: '#d6e2de', 'stroke-width': 1 }));
      var tx = svgEl('text', { x: pl - 6, y: y(v) + 3, 'text-anchor': 'end', 'font-size': 10, fill: '#4b6462' }); tx.textContent = v; svg.appendChild(tx);
    });
    svg.appendChild(svgEl('line', { x1: pl, x2: W - pr, y1: y(75), y2: y(75), stroke: '#c2410c', 'stroke-width': 1, 'stroke-dasharray': '5 4' }));
    var lb = svgEl('text', { x: W - pr, y: y(75) - 4, 'text-anchor': 'end', 'font-size': 10, fill: '#c2410c' }); lb.textContent = t('Alert level 75'); svg.appendChild(lb);
    if (series && series.length > 1) {
      var pts = series.map(function (v, i) { return (pl + (W - pl - pr) * i / (series.length - 1)).toFixed(1) + ',' + y(v).toFixed(1); });
      svg.appendChild(svgEl('polygon', { points: pl + ',' + y(MIN) + ' ' + pts.join(' ') + ' ' + (W - pr) + ',' + y(MIN), fill: '#07805a', 'fill-opacity': 0.12 }));
      svg.appendChild(svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: '#07805a', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    }
    return svg;
  }
  function badge(levelKey, label) {
    var b = el('span', 'p-badge', label);
    var col = NG.levelColor ? NG.levelColor(levelKey) : '#07805a';
    b.style.color = {quiet:'#0a8a5f',moderate:'#5a8f12',elevated:'#a86d00',high:'#c2410c',veryhigh:'#c62828'}[levelKey] || col;
    return b;
  }
  function paperHead(p, title) {
    var head = el('div', 'p-head');
    var brand = el('div', 'p-brand');
    var logo = svgEl('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true' });
    [[5, 17, 10], [12, 11, 22], [19, 14, 16], [26, 8, 28]].forEach(function (b) { logo.appendChild(svgEl('rect', { x: b[0], y: b[1], width: 4, height: b[2], rx: 2 })); });
    brand.appendChild(logo);
    var bt = el('div'); bt.appendChild(el('b', '', 'NOISEGUARD')); bt.appendChild(el('span', '', t('Smart Urban Noise Monitoring System')));
    brand.appendChild(bt); head.appendChild(brand);
    head.appendChild(el('div', 'p-date', t('Generated on {date}', { date: new Date().toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' }) })));
    p.appendChild(head);
    var h1 = el('h1', '', title); p.appendChild(h1);
    return h1;
  }
  function kpi(label, value) {
    var k = el('div', 'p-kpi'); k.appendChild(el('small', '', t(label))); k.appendChild(el('b', '', value)); return k;
  }
  function paperFoot(p, isSample) {
    p.appendChild(el('div', 'p-note', t('NoiseGuard shows an estimated sound level from a device microphone. It is an educational prototype, not a calibrated professional sound-level meter, and the classification ranges are not legal limits. Results depend on the microphone, distance and surroundings.')));
    var f = el('div', 'p-foot');
    f.appendChild(el('span', '', 'NoiseGuard · ' + t('Educational prototype')));
    f.appendChild(el('span', '', t('Made in India')));
    p.appendChild(f);
  }
  function buildSessionPaper(r) {
    var d = getDetails(), p = el('div', 'paper');
    var h1 = paperHead(p, t('Noise Monitoring Report'));
    if (r.sample) h1.appendChild(el('span', 'p-stamp', t('SAMPLE DATA')));
    p.appendChild(el('p', 'p-sub', t('Estimated Sound Level, monitor and control summary')));
    p.appendChild(detailsBlock(d));

    p.appendChild(el('h2', '', t('Session summary')));
    var k = el('div', 'p-kpis');
    k.appendChild(kpi('Average', fmt(r.avg) + ' dB')); k.appendChild(kpi('Peak', fmt(r.peak) + ' dB'));
    k.appendChild(kpi('Minimum', fmt(r.min) + ' dB')); k.appendChild(kpi('Duration', fmtDur(r.durationMs)));
    p.appendChild(k);
    var meta = el('dl', 'p-meta'); meta.style.marginTop = '10px';
    function m(kk, vv) { var w = el('div'); w.appendChild(el('dt', '', t(kk))); var dd = el('dd'); if (vv instanceof Node) dd.appendChild(vv); else dd.textContent = vv; w.appendChild(dd); meta.appendChild(w); }
    var lv = NG.classify ? NG.classify(r.avg) : { key: r.level, label: r.status };
    m('Status', badge(lv.key, t(lv.label)));
    m('Date', new Date(r.ts).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }));
    m('Place', r.place ? (r.sample ? t(r.place) : r.place) : t('Not recorded'));
    var wx = r.wx ? (r.wx.t != null ? r.wx.t + '°C' : '') + (r.wx.text ? ', ' + t(r.wx.text) : '') + (r.wx.aqi != null ? ', AQI ' + r.wx.aqi : '') : t('Not recorded');
    m('Weather', wx);
    m('Noise source', t(r.source)); m('Location type', t(r.context));
    p.appendChild(meta);

    p.appendChild(el('h2', '', t('Level over time')));
    var ch = el('div', 'p-chart'); ch.appendChild(sparkSvg(r.spark)); p.appendChild(ch);

    p.appendChild(el('h2', '', t('Assessment')));
    p.appendChild(el('p', '', t('Overall status: {level}.', { level: t(lv.label) }) + ' ' + t(NG.recoNote ? NG.recoNote(r.avg, r.peak) : '')));
    var tips = NG.recoTips ? NG.recoTips(r.source, r.context) : [];
    p.appendChild(el('h2', '', t('Recommended control actions')));
    if (tips.length) { var ul = el('ul'); tips.forEach(function (x) { ul.appendChild(el('li', '', t(x))); }); p.appendChild(ul); }
    else p.appendChild(el('p', 'p-soon', t('Choose a noise source and a location in the assessment to get tailored actions.')));
    p.appendChild(el('p', '', t('Then re-monitor: measure again in a similar place and compare the average level with this session.')));
    paperFoot(p, r.sample);
    return p;
  }
  function buildSummaryPaper(list, isSample) {
    var d = getDetails(), p = el('div', 'paper');
    var h1 = paperHead(p, t('Noise Monitoring Summary'));
    if (isSample) h1.appendChild(el('span', 'p-stamp', t('SAMPLE DATA')));
    p.appendChild(el('p', 'p-sub', t('All saved sessions in this browser')));
    p.appendChild(detailsBlock(d));
    var n = list.length;
    p.appendChild(el('h2', '', t('Overview')));
    var k = el('div', 'p-kpis');
    k.appendChild(kpi('Saved sessions', String(n)));
    k.appendChild(kpi('Average of averages', n ? fmt(list.reduce(function (a, r) { return a + r.avg; }, 0) / n) + ' dB' : '--'));
    k.appendChild(kpi('Highest peak', n ? fmt(Math.max.apply(null, list.map(function (r) { return r.peak; }))) + ' dB' : '--'));
    k.appendChild(kpi('Last saved', n ? new Date(list[0].ts).toLocaleDateString(locale(), { dateStyle: 'medium' }) : '--'));
    p.appendChild(k);
    p.appendChild(el('h2', '', t('Sessions')));
    var tb = el('table'), thead = el('thead'), hr = el('tr');
    ['Date / time', 'Average', 'Peak', 'Minimum', 'Duration', 'Source', 'Location', 'Status'].forEach(function (h) { hr.appendChild(el('th', '', t(h))); });
    thead.appendChild(hr); tb.appendChild(thead);
    var tbody = el('tbody');
    list.slice(0, 20).forEach(function (r) {
      var tr = el('tr');
      [new Date(r.ts).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }), fmt(r.avg), fmt(r.peak), fmt(r.min), fmtDur(r.durationMs), t(r.source), t(r.context), t((NG.classify ? NG.classify(r.avg).label : r.status))]
        .forEach(function (c) { tr.appendChild(el('td', '', c)); });
      tbody.appendChild(tr);
    });
    tb.appendChild(tbody); p.appendChild(tb);
    if (n > 20) p.appendChild(el('p', 'p-sub', t('Showing the latest 20 sessions.')));
    paperFoot(p, isSample);
    return p;
  }
  var lastReport = null;
  function openReport(session, list, isSample) {
    lastReport = { session: session, list: list, isSample: isSample };
    var dlg = $('#reportDialog'), prev = $('#paperPrev');
    if (!dlg || !prev) return;
    prev.textContent = '';
    prev.appendChild(session ? buildSessionPaper(session) : buildSummaryPaper(list || [], !!isSample));
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
  }
  NG.openReport = openReport;
  function closeReport() { var dlg = $('#reportDialog'); if (dlg) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); } }
  function printReport() {
    if (!lastReport) return;
    var area = $('#printArea'); if (!area) return;
    area.textContent = '';
    area.appendChild(lastReport.session ? buildSessionPaper(lastReport.session) : buildSummaryPaper(lastReport.list || [], !!lastReport.isSample));
    document.body.classList.add('print-report');
    var done = function () { document.body.classList.remove('print-report'); area.textContent = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(function () { try { window.print(); } catch (e) { done(); } }, 60);
  }
  function initReport() {
    on($('#repClose'), 'click', closeReport);
    on($('#repDone'), 'click', closeReport);
    on($('#repPrint'), 'click', printReport);
    var dlg = $('#reportDialog');
    on(dlg, 'click', function (e) { if (e.target === dlg) closeReport(); });
  }

  /* ==========================================================
     HELP PAGE: system check + contact form
     ========================================================== */
  function browserName() {
    var u = navigator.userAgent || '';
    if (/Edg\//.test(u)) return 'Microsoft Edge'; if (/OPR\//.test(u)) return 'Opera';
    if (/Firefox\//.test(u)) return 'Firefox'; if (/Chrome\//.test(u)) return 'Chrome';
    if (/Safari\//.test(u)) return 'Safari'; return 'Unknown';
  }
  function sysInfo() {
    var storeOk = false;
    try { localStorage.setItem('noiseguard.__t', '1'); localStorage.removeItem('noiseguard.__t'); storeOk = true; } catch (e) { storeOk = false; }
    return [
      { label: 'Secure page (needed for the microphone)', ok: !!window.isSecureContext },
      { label: 'Microphone access is supported', ok: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) },
      { label: 'Audio engine (Web Audio) is supported', ok: !!(window.AudioContext || window.webkitAudioContext) },
      { label: 'Saving data in this browser works', ok: storeOk },
      { label: 'Internet connection', ok: navigator.onLine !== false, val: navigator.onLine !== false ? 'Online' : 'Offline' }
    ];
  }
  function runSys() {
    var ul = $('#sysList'); if (!ul) return;
    ul.textContent = '';
    var items = sysInfo(), allOk = true;
    items.forEach(function (it) {
      var li = el('li');
      var ic = icon(it.ok ? 'i-check' : 'i-alert'); ic.setAttribute('class', 'ico ' + (it.ok ? 'ok' : 'bad'));
      li.appendChild(ic); li.appendChild(el('span', '', it.label));
      li.appendChild(el('em', '', it.val || (it.ok ? 'Yes' : 'No')));
      if (!it.ok) allOk = false;
      ul.appendChild(li);
    });
    var bl = el('li'); bl.appendChild(icon('i-info')); bl.appendChild(el('span', '', 'Browser'));
    var em = el('em', '', browserName()); em.setAttribute('data-no-i18n', ''); bl.appendChild(em); ul.appendChild(bl);
    setText($('#sysSummary'), allOk ? 'Everything looks fine.' : 'Some checks failed. See the guide on this page.');
  }
  function techText() {
    return 'Browser: ' + browserName() + ' | Screen: ' + screen.width + 'x' + screen.height + ' | Language: ' + (navigator.language || '') +
      ' | Site language: ' + (NG.lang ? NG.lang() : 'en') + ' | Theme: ' + curTheme() + ' | Secure page: ' + (window.isSecureContext ? 'yes' : 'no') +
      ' | Online: ' + (navigator.onLine !== false ? 'yes' : 'no');
  }
  function initHelp() {
    runSys();
    on($('#btnSys'), 'click', runSys);
    var form = $('#helpForm'), msg = $('#helpMsg');
    if (!form) return;
    var d = getDetails();
    var link = $('#helpFormLink');
    if (link && /^https:\/\//i.test(d.helpFormLink)) { link.href = d.helpFormLink; link.hidden = false; }
    function say(txt, bad) { if (msg) { msg.textContent = txt; msg.classList.toggle('error', !!bad); } }
    function collect() {
      var f = form.elements;
      var name = f.name.value.trim(), email = f.email.value.trim(), message = f.message.value.trim();
      if (name.length < 2) { say(t('Please enter your name.'), true); f.name.focus(); return null; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say(t('Please enter a valid email address.'), true); f.email.focus(); return null; }
      if (message.length < 10) { say(t('Please describe the problem in a few words (at least 10 letters).'), true); f.message.focus(); return null; }
      var body = 'Name: ' + name + '\r\nEmail: ' + email + '\r\nIssue type: ' + f.type.value + '\r\n\r\n' + message;
      if (f.tech.checked) body += '\r\n\r\n--- System details ---\r\n' + techText();
      return { subject: 'NoiseGuard help: ' + f.type.value, body: body };
    }
    on(form, 'submit', function (e) {
      e.preventDefault();
      var c = collect(); if (!c) return;
      var to = getDetails().helpEmail;
      if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(to)) {
        say(t('The support email is not set up yet (updating soon). Please use “Copy message” and send it to the team directly.'), true); return;
      }
      say(t('Opening your email app. Please press Send there to finish.'));
      window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(c.subject) + '&body=' + encodeURIComponent(c.body.slice(0, 1800));
    });
    on($('#helpCopy'), 'click', function () {
      var c = collect(); if (!c) return;
      var text = c.subject + '\r\n\r\n' + c.body;
      var ok = function () { say(t('Message copied. You can paste it in an email or chat.')); };
      var fallback = function () {
        var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy') ? ok() : say(t('Could not copy. Please select and copy the text yourself.'), true); } catch (er) { say(t('Could not copy. Please select and copy the text yourself.'), true); }
        ta.remove();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
    });
  }

  /* ==========================================================
     INIT
     ========================================================== */
  safe(buildPrefs);
  safe(initWelcome);
  safe(renderTeam);
  safe(renderFootTeam);
  safe(initData);
  safe(initReport);
  safe(initHelp);
  safe(function () { if (NG.init) NG.init(); });
  safe(paintPrefs);

  if (NG.onLang) NG.onLang(function () {
    safe(paintPrefs); safe(paintQuote); safe(greeting);
    safe(renderTeam); safe(renderFootTeam); safe(runSys);
    safe(function () { var dlg = $('#reportDialog'); if (dlg && dlg.open && lastReport) openReport(lastReport.session, lastReport.list, lastReport.isSample); });
  });
})();
