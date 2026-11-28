/* ==========================================================
   NoiseGuard — app.js
   Live microphone monitoring uses real audio only (no fake values).
   The conceptual map/alert demo uses clearly labelled demo data.
   ========================================================== */
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn); };
  var setText = function (el, t) { if (el) el.textContent = t; };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var fmtDb = function (v) { return isFinite(v) ? v.toFixed(1) : '--'; };
  var fmtDur = function (ms) {
    var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return (h ? h + ':' : '') + p(m) + ':' + p(r);
  };
  var store = {
    get: function (k, fb) {
      try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    }
  };
  var KEYS = { history: 'noiseguard.history', cal: 'noiseguard.calibration', community: 'noiseguard.community' };
  var NG = window.NG = window.NG || {};
  // t() works even if the language files failed to load
  var t = function (k, v) {
    if (NG.t) return NG.t(k, v);
    return String(k).replace(/\{(\w+)\}/g, function (m, n) { return v && v[n] != null ? v[n] : m; });
  };
  var locale = function () { return NG.locale ? NG.locale() : 'en-IN'; };
  var cssVar = function (n, fb) {
    try { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || fb; } catch (e) { return fb; }
  };

  /* ---------- classification (prototype ranges, not legal limits) ---------- */
  var LEVELS = [
    { max: 50,       key: 'quiet',    label: 'Quiet' },
    { max: 65,       key: 'moderate', label: 'Moderate' },
    { max: 75,       key: 'elevated', label: 'Elevated' },
    { max: 85,       key: 'high',     label: 'High' },
    { max: Infinity, key: 'veryhigh', label: 'Very High' }
  ];
  var FALLBACK = { quiet: '#3ddc9f', moderate: '#a6d96a', elevated: '#f0b64a', high: '#ef7d4b', veryhigh: '#ef5b5b' };
  var classify = function (db) {
    for (var i = 0; i < LEVELS.length; i++) if (db < LEVELS[i].max) return LEVELS[i];
    return LEVELS[LEVELS.length - 1];
  };
  var levelColor = function (key) { return cssVar('--c-' + key, FALLBACK[key]); };
  var levelByKey = function (key) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].key === key) return LEVELS[i];
    return null;
  };
  var ALERT_DB = 75; // "High" starts here

  /* ==========================================================
     ROUTER (5 pages)
     ========================================================== */
  var VIEWS = ['home', 'monitor', 'history', 'learn', 'about', 'help'];
  var TITLES = { home: 'Home', monitor: 'Monitor & Control', history: 'History', learn: 'Learn', about: 'About', help: 'Help' };
  var curView = 'home';

  function showView(name) {
    if (VIEWS.indexOf(name) === -1) name = 'home';
    VIEWS.forEach(function (v) {
      var el = $('#view-' + v);
      if (el) el.hidden = (v !== name);
    });
    $$('[data-nav]').forEach(function (a) {
      var active = a.getAttribute('data-nav') === name;
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    curView = name;
    paintTitle();
    closeMenu();
    window.scrollTo(0, 0);
    if (name === 'history') renderHistory();
    if (name === 'monitor') requestAnimationFrame(sizeGraph);
  }
  function paintTitle() {
    document.title = 'NoiseGuard — ' + t(TITLES[curView]);
    setText($('#pageTitle'), t(TITLES[curView]));
  }
  function go(name) {
    if (location.hash.slice(1) === name) showView(name);
    else location.hash = name;
  }
  $$('[data-go]').forEach(function (el) {
    on(el, 'click', function (e) { e.preventDefault(); go(el.getAttribute('data-go')); });
  });
  on(window, 'hashchange', function () { showView(location.hash.slice(1)); });

  var navToggle = $('#navToggle'), scrim = $('#scrim');
  function paintToggle(open) {
    if (!navToggle) return;
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
  }
  function closeMenu() {
    document.body.classList.remove('menu-open');
    if (scrim) scrim.hidden = true;
    paintToggle(false);
  }
  on(navToggle, 'click', function () {
    var open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    if (scrim) scrim.hidden = !open;
    paintToggle(open);
  });
  on(scrim, 'click', closeMenu);
  on(document, 'keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  /* ==========================================================
     LIVE MONITOR ENGINE
     ========================================================== */
  var BASE = 100;        // prototype reference: dBFS + 100 -> "estimated dB"
  var SAMPLE_MS = 250;   // one reading every 250 ms
  var WINDOW = 120;      // graph shows the last 120 readings (30 s)
  var SEG = 28, MET_MIN = 30, MET_MAX = 100;

  var calOffset = Number(store.get(KEYS.cal, 0));
  if (!isFinite(calOffset)) calOffset = 0;

  var M = {
    state: 'ready',
    ctx: null, stream: null, src: null, analyser: null, buf: null,
    raf: 0, timer: 0,
    samples: [], sum: 0, peak: -Infinity, min: Infinity,
    accMs: 0, segStart: 0,
    powerSum: 0, powerN: 0, smooth: 0,
    peakSeg: 0, peakTs: 0,
    rawRecent: [], highRun: 0, lowRun: 0, alertShown: false,
    baseline: null, saved: false,
    sel: { source: null, context: null },
    segs: []
  };

  var STATE_TEXT = {
    ready: 'Microphone ready',
    requesting: 'Requesting microphone',
    active: 'Microphone active',
    live: 'Monitoring live',
    paused: 'Monitoring paused',
    denied: 'Microphone permission denied',
    nomic: 'No microphone found',
    unavailable: 'Microphone unavailable'
  };

  function hasSession() { return M.samples.length > 0 || M.accMs > 0; }
  function getDuration() { return M.accMs + (M.state === 'live' ? performance.now() - M.segStart : 0); }

  function setState(state, msg, isError) {
    M.state = state;
    var pill = $('#micState');
    if (pill) pill.setAttribute('data-state', state);
    setText($('#micStateText'), STATE_TEXT[state] || state);
    var box = $('#micMessage');
    if (box) {
      if (msg) { box.textContent = msg; box.hidden = false; box.classList.toggle('error', !!isError); }
      else { box.hidden = true; box.textContent = ''; }
    }
    updateButtons();
    renderStats();
  }

  function updateButtons() {
    var s = M.state, sess = hasSession();
    var start = $('#btnStart'), pause = $('#btnPause'), resume = $('#btnResume'), reset = $('#btnReset');
    var errored = (s === 'denied' || s === 'nomic' || s === 'unavailable');
    var showResume = (s === 'paused') || (errored && sess);
    var showStart = (s === 'ready' || s === 'requesting' || (errored && !sess));
    if (start) { start.hidden = !showStart; start.disabled = (s === 'requesting'); }
    if (resume) resume.hidden = !showResume;
    if (pause) pause.hidden = !(s === 'live' || s === 'active');
    if (reset) reset.disabled = !(sess || s === 'live');
  }

  /* ----- meter ----- */
  function buildMeter() {
    var m = $('#meter');
    if (!m) return;
    m.textContent = '';
    M.segs = [];
    for (var i = 0; i < SEG; i++) {
      var s = document.createElement('span');
      s.className = 'seg ' + (i < SEG * 0.55 ? 'g' : i < SEG * 0.8 ? 'y' : 'r');
      m.appendChild(s); // CSS column-reverse puts index 0 at the bottom
      M.segs.push(s);
    }
  }
  function updateMeter(db, idle) {
    if (!M.segs.length) return;
    var lit = idle ? 0 : Math.round(clamp((db - MET_MIN) / (MET_MAX - MET_MIN), 0, 1) * SEG);
    var now = performance.now();
    if (lit >= M.peakSeg) { M.peakSeg = lit; M.peakTs = now; }
    else if (now - M.peakTs > 700) { M.peakSeg = Math.max(lit, M.peakSeg - 1); M.peakTs = now - 580; }
    if (idle) M.peakSeg = 0;
    for (var i = 0; i < M.segs.length; i++) {
      M.segs[i].classList.toggle('on', i < lit);
      M.segs[i].classList.toggle('peak', i === M.peakSeg - 1 && i >= lit);
    }
  }

  /* ----- graph ----- */
  var graphEl = null;
  function sizeGraph() {
    graphEl = $('#graph');
    if (!graphEl) return;
    var r = graphEl.getBoundingClientRect();
    if (!r.width) return;
    var dpr = window.devicePixelRatio || 1;
    graphEl.width = Math.round(r.width * dpr);
    graphEl.height = Math.round(r.height * dpr);
    drawGraph();
  }
  function drawGraph() {
    var c = graphEl || (graphEl = $('#graph'));
    if (!c || !c.getContext || !c.width) return;
    var ctx = c.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var w = c.width / dpr, h = c.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var padL = 34, padR = 10, padT = 10, padB = 10;
    var gw = w - padL - padR, gh = h - padT - padB;
    var MIN = 30, MAX = 100;
    var y = function (db) { return padT + gh * (1 - (clamp(db, MIN, MAX) - MIN) / (MAX - MIN)); };

    var gGrid = cssVar('--g-grid', 'rgba(255,255,255,0.07)'), gLabel = cssVar('--g-label', 'rgba(148,170,165,0.9)');
    var gMint = cssVar('--mint', '#3ddc9f'), gThr = cssVar('--g-thr', 'rgba(239,125,75,0.5)');
    ctx.font = '11px Inter, "Noto Sans Devanagari", sans-serif';
    ctx.textBaseline = 'middle';
    [30, 50, 70, 90].forEach(function (v) {
      ctx.strokeStyle = gGrid;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, y(v)); ctx.lineTo(w - padR, y(v)); ctx.stroke();
      ctx.fillStyle = gLabel;
      ctx.textAlign = 'right';
      ctx.fillText(String(v), padL - 8, y(v));
    });
    // alert threshold
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = gThr;
    ctx.beginPath(); ctx.moveTo(padL, y(ALERT_DB)); ctx.lineTo(w - padR, y(ALERT_DB)); ctx.stroke();
    ctx.setLineDash([]);

    var data = M.samples.slice(-WINDOW);
    if (!data.length) {
      ctx.fillStyle = gLabel;
      ctx.textAlign = 'center';
      ctx.fillText(t('The graph appears when monitoring starts'), padL + gw / 2, padT + gh / 2);
      return;
    }
    var off = WINDOW - data.length;
    var X = function (i) { return padL + gw * ((off + i) / (WINDOW - 1)); };

    var grad = ctx.createLinearGradient(0, padT, 0, padT + gh);
    grad.addColorStop(0, 'rgba(61,220,159,0.30)');
    grad.addColorStop(1, 'rgba(61,220,159,0)');
    ctx.beginPath();
    ctx.moveTo(X(0), y(MIN));
    data.forEach(function (v, i) { ctx.lineTo(X(i), y(v)); });
    ctx.lineTo(X(data.length - 1), y(MIN));
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    data.forEach(function (v, i) { if (i === 0) ctx.moveTo(X(i), y(v)); else ctx.lineTo(X(i), y(v)); });
    ctx.strokeStyle = gMint;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    var last = data[data.length - 1];
    ctx.beginPath();
    ctx.arc(X(data.length - 1), y(last), 4, 0, Math.PI * 2);
    ctx.fillStyle = levelColor(classify(last).key);
    ctx.fill();
  }
  on(window, 'resize', sizeGraph);

  /* ----- stats & text ----- */
  function renderStats() {
    var n = M.samples.length;
    var cur = n ? M.samples[n - 1] : NaN;
    var avg = n ? M.sum / n : NaN;
    var dur = fmtDur(getDuration());
    var lvl = n ? classify(cur) : null;

    setText($('#curDb'), fmtDb(cur));
    setText($('#stAvg'), fmtDb(avg));
    setText($('#stPeak'), n ? fmtDb(M.peak) : '--');
    setText($('#stMin'), n ? fmtDb(M.min) : '--');
    setText($('#stDur'), dur);

    var lab = $('#curLabel');
    if (lab) {
      if (lvl) { lab.textContent = lvl.label; lab.setAttribute('data-level', lvl.key); }
      else { lab.textContent = M.state === 'requesting' ? 'Starting…' : 'Not monitoring'; lab.setAttribute('data-level', 'idle'); }
    }

    // compare with previous saved session (re-monitor)
    var cmp = $('#compareLine');
    if (cmp) {
      if (M.baseline && n) {
        var d = avg - M.baseline.avg;
        cmp.textContent = t('Previous saved session average: {prev} dB. This session: {cur} dB ({diff} dB).', { prev: fmtDb(M.baseline.avg), cur: fmtDb(avg), diff: (d > 0 ? '+' : '') + d.toFixed(1) });
        cmp.hidden = false;
      } else if (M.baseline) {
        cmp.textContent = t('Re-monitoring. Previous saved session average: {prev} dB.', { prev: fmtDb(M.baseline.avg) });
        cmp.hidden = false;
      } else cmp.hidden = true;
    }

    // Home preview card
    var hs = $('#hpStatus');
    setText($('#hpLevel'), fmtDb(cur));
    setText($('#hpAvg'), n ? fmtDb(avg) + ' dB' : '--');
    setText($('#hpPeak'), n ? fmtDb(M.peak) + ' dB' : '--');
    setText($('#hpDur'), n ? dur : '--');
    if (hs) {
      if (!n) { hs.textContent = 'Waiting for monitoring'; hs.setAttribute('data-level', 'idle'); }
      else {
        hs.textContent = (M.state === 'live' ? '' : t('Paused') + ' · ') + t(lvl.label);
        hs.setAttribute('data-level', lvl.key);
      }
    }
  }

  /* ----- microphone ----- */
  function readPower() {
    var a = M.analyser, b = M.buf, i, s = 0;
    if (a.getFloatTimeDomainData) a.getFloatTimeDomainData(b);
    else {
      var u = new Uint8Array(a.fftSize);
      a.getByteTimeDomainData(u);
      for (i = 0; i < b.length; i++) b[i] = (u[i] - 128) / 128;
    }
    for (i = 0; i < b.length; i++) s += b[i] * b[i];
    return s / b.length; // mean power (RMS squared)
  }
  function rawDb(power) {
    var rms = Math.sqrt(Math.max(power, 1e-10));
    return 20 * Math.log10(rms) + BASE; // relative estimate before calibration
  }

  function stopStream() {
    cancelAnimationFrame(M.raf);
    clearInterval(M.timer);
    M.raf = 0; M.timer = 0;
    try { if (M.src) M.src.disconnect(); } catch (e) { /* ignore */ }
    try { if (M.stream) M.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ }
    try { if (M.ctx && M.ctx.state !== 'closed') M.ctx.close(); } catch (e) { /* ignore */ }
    M.ctx = M.stream = M.src = M.analyser = M.buf = null;
  }

  function handleMicError(err) {
    var n = (err && err.name) || '';
    if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') {
      setState('denied', 'Microphone access was blocked. Click the lock or site-settings icon near the address bar, allow the microphone for this page, then press Start again.', true);
    } else if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') {
      setState('nomic', 'No microphone was found. Connect or enable a microphone, then try again.', true);
    } else if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') {
      setState('unavailable', 'The microphone is busy or cannot be opened. It may be in use by another app. Close that app and try again.', true);
    } else {
      setState('unavailable', err && err.message ? t('The microphone could not be started ({detail}). Please try again.', { detail: err.message }) : 'The microphone could not be started. Please try again.', true);
    }
    if (hasSession()) showAssessment();
  }

  function onTrackEnded() {
    if (M.state !== 'live') return;
    M.accMs += performance.now() - M.segStart;
    stopStream();
    updateMeter(0, true);
    setState('unavailable', 'The microphone was disconnected. Reconnect it and press Resume.', true);
    showAssessment();
  }

  function openMic() {
    if (M.state === 'requesting' || M.state === 'live') return Promise.resolve();
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !AC) {
      setState('unavailable', 'This browser cannot access the microphone. Use a recent Chrome, Edge, Firefox or Safari, and open this page from https or localhost.', true);
      return Promise.resolve();
    }
    setState('requesting', 'Please choose “Allow” when your browser asks for microphone access.');
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    }).then(function (stream) {
      try {
        var ctx = new AC();
        var go = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
        return go.then(function () {
          var src = ctx.createMediaStreamSource(stream);
          var an = ctx.createAnalyser();
          an.fftSize = 2048;
          an.smoothingTimeConstant = 0;
          src.connect(an); // not connected to speakers, so no feedback
          M.ctx = ctx; M.stream = stream; M.src = src; M.analyser = an;
          M.buf = new Float32Array(an.fftSize);
          stream.getAudioTracks().forEach(function (t) { t.addEventListener('ended', onTrackEnded); });
          beginLive();
        });
      } catch (e) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        throw e;
      }
    }).catch(handleMicError);
  }

  function beginLive() {
    hideAlert();
    var asmt = $('#assessment'); if (asmt) asmt.hidden = true;
    M.saved = false;
    M.segStart = performance.now();
    M.powerSum = 0; M.powerN = 0; M.smooth = MET_MIN; M.highRun = 0; M.lowRun = 0;
    setState('live', 'Listening. Make some sound to see the meter react.');
    loop();
    M.timer = setInterval(takeSample, SAMPLE_MS);
  }

  function loop() {
    if (M.state !== 'live' || !M.analyser) return;
    var p = readPower();
    M.powerSum += p; M.powerN++;
    var db = clamp(rawDb(p) + calOffset, 0, 120);
    M.smooth += (db - M.smooth) * (db > M.smooth ? 0.5 : 0.12);
    updateMeter(M.smooth, false);
    M.raf = requestAnimationFrame(loop);
  }

  function takeSample() {
    if (M.state !== 'live' || !M.powerN) { renderStats(); return; }
    var raw = rawDb(M.powerSum / M.powerN);
    M.powerSum = 0; M.powerN = 0;
    M.rawRecent.push(raw);
    if (M.rawRecent.length > 8) M.rawRecent.shift();
    var db = clamp(raw + calOffset, 0, 120);
    M.samples.push(db);
    M.sum += db;
    if (db > M.peak) M.peak = db;
    if (db < M.min) M.min = db;
    renderStats();
    drawGraph();
    checkAlert(db);
  }

  function pauseMon() {
    if (M.state !== 'live') return;
    M.accMs += performance.now() - M.segStart;
    stopStream(); // releases the microphone while paused
    updateMeter(0, true);
    setState('paused', 'Monitoring paused. The microphone is released. Assess this session below, or press Resume.');
    drawGraph();
    showAssessment();
  }

  function resumeMon() {
    if (M.state === 'live' || M.state === 'requesting') return;
    openMic();
  }

  function clearSession() {
    M.samples = []; M.sum = 0; M.peak = -Infinity; M.min = Infinity;
    M.accMs = 0; M.rawRecent = [];
    M.sel = { source: null, context: null };
    M.saved = false;
    hideAlert();
    var a = $('#assessment'); if (a) a.hidden = true;
    var sm = $('#saveMsg'); setText(sm, '');
    refreshChoices();
    renderReco();
  }

  function resetMon() {
    stopStream();
    clearSession();
    M.baseline = null;
    updateMeter(0, true);
    setState('ready');
    drawGraph();
  }

  /* ----- alert (live) ----- */
  function checkAlert(db) {
    if (db >= ALERT_DB) {
      M.lowRun = 0; M.highRun++;
      if (M.highRun >= 3 && !M.alertShown) {
        M.alertShown = true;
        M.alertDb = db;
        paintAlert();
        var b = $('#alertBanner'); if (b) b.hidden = false;
      }
    } else {
      M.highRun = 0; M.lowRun++;
      if (M.lowRun >= 8 && M.alertShown) hideAlert();
    }
  }
  function paintAlert() {
    if (!M.alertShown || !isFinite(M.alertDb)) return;
    setText($('#alertText'), t('Current estimate is {db} dB ({level}). Recommended response: pause, select the noise source and place, and follow the control suggestions. This is a prototype threshold, not a legal limit.', { db: fmtDb(M.alertDb), level: t(classify(M.alertDb).label) }));
  }
  function hideAlert() {
    M.alertShown = false; M.highRun = 0; M.lowRun = 0;
    var b = $('#alertBanner'); if (b) b.hidden = true;
  }
  on($('#alertClose'), 'click', function () { var b = $('#alertBanner'); if (b) b.hidden = true; });

  /* ----- calibration ----- */
  function renderCal() {
    setText($('#calInfo'), calOffset ? t('Saved offset: {off} dB (this device and browser only).', { off: (calOffset > 0 ? '+' : '') + calOffset.toFixed(1) }) : 'No offset saved. Readings are uncalibrated estimates.');
  }
  on($('#btnCal'), 'click', function () {
    var inp = $('#calRef'), info = $('#calInfo');
    var ref = inp ? parseFloat(inp.value) : NaN;
    if (!isFinite(ref) || ref < 20 || ref > 130) { setText(info, 'Enter a reference reading between 20 and 130 dB.'); return; }
    if (M.state !== 'live' || M.rawRecent.length < 4) { setText(info, 'Start monitoring first and let it run for a few seconds next to your reference meter.'); return; }
    var mean = M.rawRecent.reduce(function (a, b) { return a + b; }, 0) / M.rawRecent.length;
    calOffset = clamp(ref - mean, -60, 60);
    store.set(KEYS.cal, calOffset);
    renderCal();
    setText(info, t('Offset saved: {off} dB. It applies to new readings only.', { off: (calOffset > 0 ? '+' : '') + calOffset.toFixed(1) }));
  });
  on($('#btnCalReset'), 'click', function () {
    calOffset = 0; store.set(KEYS.cal, 0); renderCal();
  });

  /* ==========================================================
     SESSION ASSESSMENT + RECOMMENDATIONS
     ========================================================== */
  var SOURCES = ['Traffic', 'Honking', 'Construction', 'Industry', 'Commercial activity', 'Loud event', 'Residential activity', 'Other'];
  var CONTEXTS = ['Residential area', 'Traffic junction', 'Construction area', 'Commercial area', 'School', 'Hospital / sensitive zone', 'Industrial area', 'Public space', 'Other'];

  var SOURCE_TIPS = {
    'Traffic': ['Improve traffic flow and signal timing at congested points.', 'Reduce unnecessary engine idling, for example at long red lights.', 'Manage crowded areas with better lane use and parking rules.', 'Consider suitable barriers or green buffers where practical.'],
    'Honking': ['Place awareness signs that discourage unnecessary horn use.', 'Improve traffic movement so drivers have less reason to honk.', 'Run short awareness campaigns with drivers and schools.'],
    'Construction': ['Keep machines and tools well maintained.', 'Use temporary noise barriers around the site where practical.', 'Schedule the loudest work for suitable hours.', 'Review operating hours, especially near homes.'],
    'Industry': ['Maintain machinery regularly, since worn parts are louder.', 'Use acoustic enclosures or barriers around noisy equipment.', 'Monitor the site boundary to see what reaches neighbours.'],
    'Commercial activity': ['Manage amplified sound and review loudspeaker use.', 'Plan delivery, loading and closing-time activity to reduce peaks.', 'Agree simple volume rules with nearby shops.'],
    'Loud event': ['Place speakers carefully and point them away from homes.', 'Control amplification levels during the event.', 'Avoid high-volume sound near sensitive areas and in late hours.'],
    'Residential activity': ['Remind residents about quiet hours.', 'Encourage responsible use of music, appliances and vehicles.', 'Build community awareness through simple notices.'],
    'Other': ['Note when the noise happens and how long it lasts.', 'Measure again at different times of day to see the pattern.', 'Share your findings with the local committee or authority.']
  };
  var CONTEXT_TIPS = {
    'Residential area': ['Promote quiet hours and neighbour awareness.', 'Trees and hedges can soften sound, though they do not remove it.'],
    'Traffic junction': ['Review signal timing and crossing flow.', 'Use signage and enforcement against unnecessary horn use.'],
    'Construction area': ['Ask for a simple noise-control plan from the site.', 'Keep people and homes as far from machines as possible.'],
    'Commercial area': ['Set shared guidelines for sound from shops and markets.', 'Manage vehicle loading to quieter times.'],
    'School': ['Prioritise quiet around classrooms during teaching hours.', 'Reduce nearby traffic and honking, especially at drop-off and pick-up.'],
    'Hospital / sensitive zone': ['Treat this as a priority area for noise reduction.', 'Put up no-horn and silence-zone signs and reduce nearby traffic sources.'],
    'Industrial area': ['Check boundary levels against local rules.', 'Separate noisy activity from nearby homes where possible.'],
    'Public space': ['Set clear rules for amplified sound.', 'Use planting and layout to create quieter corners.'],
    'Other': ['Compare this place with a quieter reference place nearby.']
  };

  function buildChoices(containerSel, items, key) {
    var box = $(containerSel);
    if (!box) return;
    box.textContent = '';
    items.forEach(function (label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice';
      b.textContent = label;
      b.setAttribute('data-value', label);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        M.sel[key] = label;
        refreshChoices();
        renderReco();
      });
      box.appendChild(b);
    });
  }
  function refreshChoices() {
    $$('#sourceOpts .choice').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-value') === M.sel.source ? 'true' : 'false'); });
    $$('#contextOpts .choice').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-value') === M.sel.context ? 'true' : 'false'); });
  }

  function assessText() {
    var n = M.samples.length, avg = M.sum / n, lvl = classify(avg);
    var text = t('Session paused. Average {avg} dB, peak {peak} dB over {dur}. Overall status: {level}.', { avg: fmtDb(avg), peak: fmtDb(M.peak), dur: fmtDur(getDuration()), level: t(lvl.label) });
    if (M.baseline) {
      var d = avg - M.baseline.avg;
      var cmp = Math.abs(d) < 0.5 ? t('about the same') : (d < 0 ? t('{n} dB lower', { n: Math.abs(d).toFixed(1) }) : t('{n} dB higher', { n: d.toFixed(1) }));
      text += ' ' + t('Compared with the previous saved session ({prev} dB), the average is {cmp}. Keep the microphone position and conditions similar when comparing.', { prev: fmtDb(M.baseline.avg), cmp: cmp });
    }
    return text;
  }
  function showAssessment() {
    var box = $('#assessment');
    if (!box || !M.samples.length) return;
    setText($('#asSummary'), assessText());
    box.hidden = false;
    renderReco();
    if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function recoNote(avg, peak) {
    if (peak >= 85 || avg >= ALERT_DB) return 'This session reached high levels, so treat this place as a priority for action.';
    if (avg < 50) return 'Levels were low in this session. Keep observing at busier times of day.';
    return 'Levels were moderate to elevated. Try the actions below, then measure again.';
  }
  function recoTips(source, context) {
    return (SOURCE_TIPS[source] || []).concat(CONTEXT_TIPS[context] || []);
  }
  NG.recoNote = recoNote;
  NG.recoTips = recoTips;
  NG.levelColor = levelColor;
  NG.classify = function (db) { var l = classify(db); return { key: l.key, label: l.label }; };

  function renderReco() {
    var hint = $('#recoHint'), content = $('#recoContent');
    if (!hint || !content) return;
    if (!M.sel.source || !M.sel.context || !M.samples.length) {
      content.hidden = true; hint.hidden = false; return;
    }
    var avg = M.sum / M.samples.length;
    setText($('#recoTitle'), t('Recommendations: {source} · {context}', { source: t(M.sel.source), context: t(M.sel.context) }));
    setText($('#recoNote'), recoNote(avg, M.peak));
    var list = $('#recoList');
    if (list) {
      list.textContent = '';
      recoTips(M.sel.source, M.sel.context).forEach(function (tip) {
        var li = document.createElement('li'); li.textContent = tip; list.appendChild(li);
      });
    }
    hint.hidden = true; content.hidden = false;
  }

  function buildSpark(arr) {
    var N = 60, out = [], i;
    if (arr.length <= N) return arr.map(function (v) { return Math.round(v * 10) / 10; });
    var step = arr.length / N;
    for (i = 0; i < N; i++) {
      var a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step)), sum = 0, c = 0;
      for (var j = a; j < b && j < arr.length; j++) { sum += arr[j]; c++; }
      out.push(Math.round((sum / c) * 10) / 10);
    }
    return out;
  }
  function envNow() {
    try { return NG.getEnv ? NG.getEnv() : { place: '', wx: null }; } catch (e) { return { place: '', wx: null }; }
  }
  function currentSession() {
    if (!M.samples.length) return null;
    var n = M.samples.length, avg = M.sum / n, env = envNow();
    return {
      id: Date.now(), ts: new Date().toISOString(),
      avg: avg, peak: M.peak, min: M.min, durationMs: getDuration(),
      source: M.sel.source || 'Not selected', context: M.sel.context || 'Not selected',
      status: classify(avg).label, level: classify(avg).key,
      place: env.place || '', wx: env.wx || null, spark: buildSpark(M.samples)
    };
  }
  NG.currentSession = currentSession;

  function saveSession(thenRemonitor) {
    var msg = $('#saveMsg');
    if (!M.samples.length) { setText(msg, 'Nothing to save yet. Monitor for a few seconds first.'); return; }
    if (!M.saved) {
      var rec = currentSession();
      var list = store.get(KEYS.history, []);
      if (!Array.isArray(list)) list = [];
      list.unshift(rec);
      if (!store.set(KEYS.history, list.slice(0, 200))) { setText(msg, 'Could not save. Browser storage may be blocked.'); return; }
      M.baseline = { avg: rec.avg };
      M.saved = true;
    }
    if (thenRemonitor) {
      clearSession();
      setText($('#saveMsg'), '');
      openMic();
    } else {
      setText(msg, 'Session saved to History.');
    }
  }

  /* ==========================================================
     HISTORY
     ========================================================== */
  function sampleSessions() {
    var DAY = 86400000, now = Date.now();
    function series(seed, avg, lo, hi) {
      var out = [], x = seed;
      for (var i = 0; i < 60; i++) {
        x = (x * 1664525 + 1013904223) >>> 0;
        var v = avg + ((x / 4294967296) - 0.5) * (hi - lo) * 0.9 + Math.sin(i / 6 + seed) * (hi - lo) * 0.12;
        out.push(Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10);
      }
      return out;
    }
    var defs = [
      { n: 1, d: 1, h: 19, avg: 52.4, peak: 68.1, min: 41.0, dur: 492000, src: 'Residential activity', ctx: 'Residential area' },
      { n: 2, d: 2, h: 9,  avg: 78.6, peak: 91.2, min: 64.3, dur: 615000, src: 'Honking', ctx: 'Traffic junction' },
      { n: 3, d: 4, h: 11, avg: 38.5, peak: 47.9, min: 33.1, dur: 340000, src: 'Other', ctx: 'School' },
      { n: 4, d: 6, h: 15, avg: 83.9, peak: 96.4, min: 70.2, dur: 720000, src: 'Construction', ctx: 'Construction area' }
    ];
    return defs.map(function (o) {
      var dt = new Date(now - o.d * DAY); dt.setHours(o.h, 20, 0, 0);
      var lv = classify(o.avg);
      return { id: 'sample-' + o.n, sample: true, ts: dt.toISOString(), avg: o.avg, peak: o.peak, min: o.min, durationMs: o.dur,
        source: o.src, context: o.ctx, status: lv.label, level: lv.key, place: 'Sample location', wx: null,
        spark: series(o.n * 7, o.avg, o.min, o.peak) };
    });
  }
  NG.sampleSessions = sampleSessions;

  function realHistory() {
    var list = store.get(KEYS.history, []);
    return Array.isArray(list) ? list : [];
  }
  NG.getHistory = realHistory;

  function renderSummary(list) {
    var n = list.length;
    setText($('#hsCount'), String(n));
    setText($('#hsAvg'), n ? fmtDb(list.reduce(function (a, r) { return a + r.avg; }, 0) / n) : '--');
    setText($('#hsPeak'), n ? fmtDb(Math.max.apply(null, list.map(function (r) { return r.peak; }))) : '--');
    setText($('#hsLast'), n ? new Date(list[0].ts).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : '--');
  }

  function renderHistory() {
    var body = $('#histBody'), empty = $('#histEmpty'), table = $('#histTable'), sn = $('#histSampleNote');
    if (!body) return;
    var real = realHistory();
    renderSummary(real);
    var list = real.length ? real : sampleSessions();
    var showingSamples = !real.length;
    body.textContent = '';
    if (empty) empty.hidden = true;
    if (sn) sn.hidden = !showingSamples;
    if (table) table.hidden = false;
    list.forEach(function (r) {
      var tr = document.createElement('tr');
      var cells = [
        new Date(r.ts).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }),
        fmtDb(r.avg) + ' dB', fmtDb(r.peak) + ' dB', fmtDb(r.min) + ' dB',
        fmtDur(r.durationMs || 0), r.source || '-', r.context || '-'
      ];
      cells.forEach(function (txt, i) {
        var td = document.createElement('td');
        td.textContent = txt;
        if (i === 0 && r.sample) {
          var tag = document.createElement('span'); tag.className = 'tag-sample'; tag.textContent = 'Sample';
          td.appendChild(tag);
        }
        tr.appendChild(td);
      });
      var tdS = document.createElement('td');
      var pill = document.createElement('span');
      var lv = levelByKey(r.level);
      pill.className = 'pill'; pill.setAttribute('data-level', r.level || 'idle'); pill.textContent = lv ? lv.label : (r.status || '-');
      tdS.appendChild(pill); tr.appendChild(tdS);
      var tdX = document.createElement('td');
      var box = document.createElement('div'); box.className = 'row-actions';
      var rep = document.createElement('button');
      rep.type = 'button'; rep.className = 'post-remove rep'; rep.textContent = 'Report';
      rep.addEventListener('click', function () { if (NG.openReport) NG.openReport(r); });
      box.appendChild(rep);
      if (!r.sample) {
        var del = document.createElement('button');
        del.type = 'button'; del.className = 'post-remove'; del.textContent = 'Remove';
        del.addEventListener('click', function () {
          store.set(KEYS.history, realHistory().filter(function (x) { return x.id !== r.id; }));
          renderHistory();
        });
        box.appendChild(del);
      }
      tdX.appendChild(box); tr.appendChild(tdX);
      body.appendChild(tr);
    });
  }
  NG.renderHistory = renderHistory;
  on($('#btnClearHist'), 'click', function () {
    var list = realHistory();
    if (!list.length) return;
    if (!window.confirm(t('Delete all saved sessions from this browser?'))) return;
    store.set(KEYS.history, []);
    renderHistory();
  });
  on($('#btnSummary'), 'click', function () {
    var real = realHistory();
    if (NG.openReport) NG.openReport(null, real.length ? real : sampleSessions(), !real.length);
  });

  /* ==========================================================
     COMMUNITY VOICES (localStorage prototype)
     ========================================================== */
  var SAMPLE_POSTS = [
    { type: 'idea', title: 'Silence-zone boards near hospitals', area: 'Hospital zone', text: 'Simple no-horn boards at the gate and on the approach road can reduce unnecessary honking near patient wards.' },
    { type: 'idea', title: 'Green buffer along busy roads', area: 'Residential colony', text: 'Dense hedges and trees do not remove traffic noise, but they soften it and make the area feel calmer.' },
    { type: 'experience', title: 'Moved event speakers away from the library', area: 'College campus', text: 'We asked the organisers to turn the speakers away from the library side. The estimated level dropped and students could study.' }
  ];

  function renderFeed() {
    var feed = $('#feed');
    if (!feed) return;
    var mine = store.get(KEYS.community, []);
    if (!Array.isArray(mine)) mine = [];
    feed.textContent = '';
    var all = mine.map(function (p) { return { p: p, own: true }; })
      .concat(SAMPLE_POSTS.map(function (p) { return { p: p, own: false }; }));
    all.forEach(function (item) {
      var p = item.p;
      var card = document.createElement('article'); card.className = 'post';
      var top = document.createElement('div'); top.className = 'post-top';
      var type = document.createElement('span'); type.className = 'post-type';
      type.textContent = p.type === 'experience' ? 'Experience' : 'Idea';
      top.appendChild(type);
      if (item.own) {
        var rm = document.createElement('button');
        rm.type = 'button'; rm.className = 'post-remove'; rm.textContent = 'Remove';
        rm.addEventListener('click', function () {
          var cur = store.get(KEYS.community, []);
          store.set(KEYS.community, (Array.isArray(cur) ? cur : []).filter(function (x) { return x.id !== p.id; }));
          renderFeed();
        });
        top.appendChild(rm);
      } else {
        var tag = document.createElement('span'); tag.className = 'post-tag'; tag.textContent = 'Sample';
        top.appendChild(tag);
      }
      var h = document.createElement('h4'); h.textContent = p.title;
      if (item.own) { h.setAttribute('data-no-i18n', ''); }
      var w = document.createElement('div'); w.className = 'where';
      w.textContent = p.area + (item.own && p.ts ? ' · ' + new Date(p.ts).toLocaleDateString(locale()) : '');
      var tx = document.createElement('p'); tx.textContent = p.text;
      if (item.own) { tx.setAttribute('data-no-i18n', ''); w.setAttribute('data-no-i18n', ''); }
      card.appendChild(top); card.appendChild(h); card.appendChild(w); card.appendChild(tx);
      feed.appendChild(card);
    });
  }

  function bindPostForm(formSel, msgSel, type) {
    var form = $(formSel), msg = $(msgSel);
    if (!form) return;
    on(form, 'submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      var title = (f.title.value || '').trim(), area = (f.area.value || '').trim(), text = (f.text.value || '').trim();
      if (!title || !area || !text) {
        if (msg) { msg.textContent = 'Please fill in all fields.'; msg.classList.add('error'); }
        return;
      }
      var list = store.get(KEYS.community, []);
      if (!Array.isArray(list)) list = [];
      list.unshift({ id: Date.now(), type: type, title: title, area: area, text: text, ts: new Date().toISOString() });
      var ok = store.set(KEYS.community, list.slice(0, 50));
      if (msg) {
        msg.classList.toggle('error', !ok);
        msg.textContent = ok ? 'Added to the feed below (saved in this browser only).' : 'Could not save. Browser storage may be blocked.';
      }
      if (ok) { form.reset(); renderFeed(); }
    });
  }

  /* ==========================================================
     CONCEPTUAL DEMONSTRATION MAP (demo data only)
     ========================================================== */
  NG.renderFeed = renderFeed;
  var DEMO = [
    { id: 'res',  name: 'Residential Area',         x: 110, y: 150, base: 52, high: 79, source: 'Residential activity',   action: 'Promote quiet hours and responsible music and appliance use.' },
    { id: 'traf', name: 'Traffic Junction',         x: 300, y: 170, base: 72, high: 91, source: 'Traffic and honking',    action: 'Improve signal timing and discourage unnecessary horn use.' },
    { id: 'cons', name: 'Construction Area',        x: 505, y: 150, base: 78, high: 92, source: 'Construction machinery', action: 'Use temporary barriers, maintain equipment and review working hours.' },
    { id: 'comm', name: 'Commercial Area',          x: 420, y: 310, base: 66, high: 86, source: 'Loudspeakers and deliveries', action: 'Manage amplified sound and schedule deliveries to quieter times.' },
    { id: 'hosp', name: 'Hospital / Sensitive Zone', x: 150, y: 310, base: 44, high: 80, source: 'Nearby traffic and horns', action: 'Prioritise silence-zone signs and reduce nearby traffic sources.' }
  ];
  var demo = { readings: {}, selected: 'res', next: 0, log: [] };
  var NS = 'http://www.w3.org/2000/svg';

  function demoReset() {
    DEMO.forEach(function (d) { demo.readings[d.id] = d.base; });
    demo.next = 0; demo.log = []; demo.alert = null;
    var a = $('#demoAlert'); if (a) a.hidden = true;
    renderDemo();
  }
  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function renderDemo() {
    var g = $('#mapPoints');
    if (!g) return;
    g.textContent = '';
    DEMO.forEach(function (d) {
      var lvl = classify(demo.readings[d.id]), lc = levelColor(lvl.key);
      var pt = svgEl('g', { 'class': 'map-point' + (d.id === demo.selected ? ' selected' : '') + (lvl.key === 'high' || lvl.key === 'veryhigh' ? ' pulse' : ''), tabindex: '0', role: 'button', 'aria-label': t('{name}, demonstration reading {v} dB, {level}', { name: t(d.name), v: demo.readings[d.id], level: t(lvl.label) }) });
      pt.appendChild(svgEl('circle', { 'class': 'ring', cx: d.x, cy: d.y, r: 12, stroke: lc }));
      pt.appendChild(svgEl('circle', { 'class': 'sel', cx: d.x, cy: d.y, r: 19 }));
      pt.appendChild(svgEl('circle', { 'class': 'core', cx: d.x, cy: d.y, r: 9, fill: lc }));
      var label = svgEl('text', { x: d.x, y: d.y + 32, 'text-anchor': 'middle', 'class': 'map-label' });
      label.textContent = d.name;
      pt.appendChild(label);
      var pick = function () { demo.selected = d.id; renderDemo(); };
      pt.addEventListener('click', pick);
      pt.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      g.appendChild(pt);
    });
    renderDemoDetail();
    renderLog();
  }
  function renderDemoDetail() {
    var box = $('#demoDetail');
    if (!box) return;
    var d = DEMO.filter(function (x) { return x.id === demo.selected; })[0] || DEMO[0];
    var v = demo.readings[d.id], lvl = classify(v);
    box.textContent = '';
    var h = document.createElement('h3'); h.textContent = d.name;
    var r = document.createElement('div'); r.className = 'reading';
    r.appendChild(document.createTextNode(v + ' dB '));
    var sm = document.createElement('small'); sm.textContent = 'demo reading'; r.appendChild(sm);
    var pill = document.createElement('span'); pill.className = 'pill'; pill.setAttribute('data-level', lvl.key); pill.textContent = lvl.label;
    var dl = document.createElement('dl');
    [['Possible source', d.source], ['Recommended action', d.action]].forEach(function (pair) {
      var dt = document.createElement('dt'); dt.textContent = pair[0];
      var dd = document.createElement('dd'); dd.textContent = pair[1];
      dl.appendChild(dt); dl.appendChild(dd);
    });
    box.appendChild(h); box.appendChild(r); box.appendChild(pill); box.appendChild(dl);
  }
  function renderLog() {
    var ul = $('#eventLog');
    if (!ul) return;
    ul.textContent = '';
    if (!demo.log.length) {
      var li = document.createElement('li'); li.className = 'empty';
      li.textContent = 'No events yet. Press “Simulate High Noise”.';
      ul.appendChild(li); return;
    }
    demo.log.forEach(function (e) {
      var li = document.createElement('li');
      var b = document.createElement('b'); b.textContent = 'Alert · ';
      li.appendChild(b);
      li.appendChild(document.createTextNode(t('{time} · {name} · {v} dB. Response: {action}', { time: e.time, name: t(e.name), v: e.value, action: t(e.action) })));
      ul.appendChild(li);
    });
  }
  function paintDemoAlert() {
    var d = demo.alert;
    if (!d) return;
    setText($('#demoAlertText'), t('{name} reached {v} dB (demonstration data). Recommended response: {action}', { name: t(d.name), v: d.high, action: t(d.action) }));
  }
  function demoSimulate() {
    var d = DEMO[demo.next % DEMO.length];
    demo.next++;
    demo.readings[d.id] = d.high;
    demo.selected = d.id;
    demo.log.unshift({ time: new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }), name: d.name, value: d.high, action: d.action });
    if (demo.log.length > 8) demo.log.pop();
    demo.alert = d;
    paintDemoAlert();
    var a = $('#demoAlert'); if (a) a.hidden = false;
    renderDemo();
  }

  /* ==========================================================
     INIT (each part is guarded so one missing element cannot break the app)
     ========================================================== */
  function safe(fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } }

  safe(buildMeter);
  safe(function () { buildChoices('#sourceOpts', SOURCES, 'source'); buildChoices('#contextOpts', CONTEXTS, 'context'); });
  safe(renderCal);
  safe(renderFeed);
  safe(function () { bindPostForm('#ideaForm', '#ideaMsg', 'idea'); bindPostForm('#expForm', '#expMsg', 'experience'); });
  safe(demoReset);
  safe(function () { updateMeter(0, true); setState('ready'); });
  safe(sizeGraph);

  on($('#btnStart'), 'click', function () {
    if (!hasSession()) clearSession(); // fresh session; keeps baseline for re-monitor comparison
    openMic();
  });
  on($('#btnResume'), 'click', resumeMon);
  on($('#btnPause'), 'click', pauseMon);
  on($('#btnReset'), 'click', resetMon);
  on($('#btnSave'), 'click', function () { saveSession(false); });
  on($('#btnSaveRe'), 'click', function () { saveSession(true); });
  on($('#btnSim'), 'click', demoSimulate);
  on($('#btnSimReset'), 'click', demoReset);

  on(window, 'beforeunload', stopStream);

  /* language / theme changes: repaint text that was built from templates */
  function repaintAll() {
    safe(paintTitle);
    safe(function () { paintToggle(document.body.classList.contains('menu-open')); });
    safe(renderStats);
    safe(renderCal);
    safe(paintAlert);
    safe(paintDemoAlert);
    safe(renderDemo);
    safe(renderFeed);
    safe(function () { if (curView === 'history') renderHistory(); });
    safe(function () { var box = $('#assessment'); if (box && !box.hidden && M.samples.length) { setText($('#asSummary'), assessText()); renderReco(); } });
  }
  if (NG.onLang) NG.onLang(repaintAll);
  on(document, 'ng:theme', function () { safe(drawGraph); safe(renderDemo); });
  on($('#btnReport'), 'click', function () {
    var cur = currentSession();
    if (cur && NG.openReport) NG.openReport(cur);
  });

  safe(function () { showView(location.hash.slice(1) || 'home'); });
})();
