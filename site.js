/* ==========================================================
   NoiseGuard — site.js
   Hero skyline, community tabs, location + weather (Open-Meteo),
   optional local profile. Independent of the monitoring engine.
   ========================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn); };
  var setText = function (el, t) { if (el) el.textContent = t; };
  var safe = function (fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } };
  var store = {
    get: function (k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };
  var KEYS = { loc: 'noiseguard.location', prof: 'noiseguard.profile' };
  var NG = window.NG = window.NG || {};
  var t = function (k, v) {
    if (NG.t) return NG.t(k, v);
    return String(k).replace(/\{(\w+)\}/g, function (m, n) { return v && v[n] != null ? v[n] : m; });
  };

  /* ==========================================================
     HERO SKYLINE (generated once, same every visit)
     ========================================================== */
  function paintSkyline() {
    var far = $('#skyFar'), near = $('#skyNear'), win = $('#skyWin');
    if (!far || !near || !win) return;
    var NS = 'http://www.w3.org/2000/svg', seed = 11, BASE = 350;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    function mk(tag, a) {
      var e = document.createElementNS(NS, tag);
      for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) e.setAttribute(k, a[k]);
      return e;
    }
    function layer(g, minW, maxW, minH, maxH, lit) {
      var x = -8;
      while (x < 1210) {
        var w = Math.round(minW + rnd() * (maxW - minW));
        var h = Math.round(minH + rnd() * (maxH - minH));
        g.appendChild(mk('rect', { x: x, y: BASE - h, width: w, height: h }));
        if (lit) {
          var cols = Math.floor((w - 8) / 11), rows = Math.min(14, Math.floor((h - 16) / 15));
          for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
              if (rnd() < 0.17) {
                win.appendChild(mk('rect', {
                  x: x + 6 + c * 11, y: BASE - h + 10 + r * 15, width: 4, height: 6, rx: 1,
                  fill: rnd() < 0.7 ? '#ffd98a' : '#b8f2dc', opacity: (0.55 + rnd() * 0.4).toFixed(2)
                }));
              }
            }
          }
        }
        x += w + Math.round(rnd() * 6);
      }
    }
    layer(far, 40, 80, 110, 250, false);
    layer(near, 46, 96, 60, 170, true);
  }

  /* ==========================================================
     COMMUNITY TABS
     ========================================================== */
  function initTabs() {
    var tabs = $$('.segmented [data-form]');
    tabs.forEach(function (t) {
      on(t, 'click', function () {
        tabs.forEach(function (o) {
          var active = (o === t);
          o.setAttribute('aria-selected', active ? 'true' : 'false');
          var f = document.getElementById(o.getAttribute('data-form'));
          if (f) f.hidden = !active;
        });
      });
    });
  }

  /* ==========================================================
     LOCATION + WEATHER (Open-Meteo, free, no key)
     ========================================================== */
  var PRESETS = [
    { name: 'Phagwara', region: 'Punjab', lat: 31.2240, lon: 75.7708 },
    { name: 'Jalandhar', region: 'Punjab', lat: 31.3260, lon: 75.5762 },
    { name: 'Chandigarh', region: '', lat: 30.7333, lon: 76.7794 },
    { name: 'Delhi', region: '', lat: 28.6139, lon: 77.2090 },
    { name: 'Mumbai', region: 'Maharashtra', lat: 19.0760, lon: 72.8777 },
    { name: 'Bengaluru', region: 'Karnataka', lat: 12.9716, lon: 77.5946 },
    { name: 'Chennai', region: 'Tamil Nadu', lat: 13.0827, lon: 80.2707 },
    { name: 'Kolkata', region: 'West Bengal', lat: 22.5726, lon: 88.3639 },
    { name: 'Hyderabad', region: 'Telangana', lat: 17.3850, lon: 78.4867 }
  ];
  var W_URL = 'https://api.open-meteo.com/v1/forecast';
  var AQ_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
  var GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';

  var loc = store.get(KEYS.loc, null);
  if (!loc || !isFinite(loc.lat) || !isFinite(loc.lon) || !loc.name) loc = PRESETS[0];

  var wxReq = 0, wxLast = null, aqLast = null;

  function getJson(url) {
    return new Promise(function (resolve, reject) {
      var ctrl = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () { if (ctrl) ctrl.abort(); reject(new Error('timeout')); }, 9000);
      fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (d) { clearTimeout(t); resolve(d); })
        .catch(function (e) { clearTimeout(t); reject(e); });
    });
  }

  NG.getEnv = function () {
    var wx = null;
    if (wxLast && wxLast !== 'loading' && wxLast !== 'error') {
      wx = { t: Math.round(wxLast.temperature_2m), text: wxInfo(wxLast.weather_code, wxLast.is_day === 1)[0],
             aqi: (aqLast !== null && isFinite(aqLast)) ? Math.round(aqLast) : null };
    }
    return { place: locLabel(loc), wx: wx };
  };
  function locLabel(l) { return l.region ? l.name + ', ' + l.region : l.name; }
  NG.repaintWx = function () { try { paintWx(); } catch (e) { /* ignore */ } };
  function applyLoc() {
    setText($('#locName'), locLabel(loc));
    setText($('#heroLoc'), loc.name);
    $$('#locPresets button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-name') === loc.name ? 'true' : 'false');
    });
  }

  function wxInfo(code, isDay) {
    if (code === 0) return isDay ? ['Clear', 'i-sun'] : ['Clear', 'i-moon'];
    if (code === 1) return isDay ? ['Mostly clear', 'i-sun'] : ['Mostly clear', 'i-moon'];
    if (code === 2) return ['Partly cloudy', 'i-cloud'];
    if (code === 3) return ['Overcast', 'i-cloud'];
    if (code === 45 || code === 48) return ['Fog', 'i-fog'];
    if (code >= 51 && code <= 57) return ['Drizzle', 'i-rain'];
    if (code >= 61 && code <= 67) return ['Rain', 'i-rain'];
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['Snow', 'i-snow'];
    if (code >= 80 && code <= 82) return ['Showers', 'i-rain'];
    if (code >= 95) return ['Thunderstorm', 'i-storm'];
    return ['Weather', 'i-cloud'];
  }
  function aqiInfo(v) {
    if (v <= 50) return ['Good', 'good'];
    if (v <= 100) return ['Moderate', 'moderate'];
    if (v <= 150) return ['Unhealthy for sensitive groups', 'poor'];
    if (v <= 200) return ['Unhealthy', 'poor'];
    return ['Very unhealthy', 'bad'];
  }

  function paintWx() {
    var chip = $('#wxChip'), icon = $('#wxIcon use');
    if (!chip) return;
    if (!wxLast) return;
    if (wxLast === 'loading') {
      setText($('#wxTemp'), '--°C'); setText($('#wxText'), 'Loading');
      chip.title = t('Loading weather…'); return;
    }
    if (wxLast === 'error') {
      setText($('#wxTemp'), '--°C'); setText($('#wxText'), 'Unavailable');
      chip.title = t('Could not load weather. Click to try again.'); return;
    }
    var info = wxInfo(wxLast.weather_code, wxLast.is_day === 1);
    setText($('#wxTemp'), Math.round(wxLast.temperature_2m) + '°C');
    setText($('#wxText'), info[0]);
    if (icon) icon.setAttribute('href', '#' + info[1]);
    var tip = t('{w} in {place}. Humidity {h}%, wind {s} km/h.', { w: t(info[0]), place: loc.name, h: Math.round(wxLast.relative_humidity_2m), s: Math.round(wxLast.wind_speed_10m) });
    var aq = $('#wxAqi');
    if (aqLast !== null && isFinite(aqLast)) {
      var ai = aqiInfo(aqLast);
      if (aq) { aq.textContent = 'AQI ' + Math.round(aqLast); aq.setAttribute('data-aqi', ai[1]); aq.hidden = false; }
      tip += ' ' + t('Air quality (US AQI) {v}: {q}.', { v: Math.round(aqLast), q: t(ai[0]) });
    } else if (aq) aq.hidden = true;
    chip.title = tip + ' ' + t('Click to refresh.');
  }

  function loadWeather() {
    var id = ++wxReq;
    wxLast = 'loading'; aqLast = null; paintWx();
    var q = '?latitude=' + loc.lat + '&longitude=' + loc.lon;
    getJson(W_URL + q + '&current=temperature_2m,weather_code,is_day,relative_humidity_2m,wind_speed_10m&timezone=auto')
      .then(function (d) {
        if (id !== wxReq) return;
        if (!d || !d.current || !isFinite(d.current.temperature_2m)) throw new Error('bad data');
        wxLast = d.current; paintWx();
      })
      .catch(function () { if (id === wxReq) { wxLast = 'error'; paintWx(); } });
    getJson(AQ_URL + q + '&current=us_aqi&timezone=auto')
      .then(function (d) {
        if (id !== wxReq) return;
        aqLast = (d && d.current && isFinite(d.current.us_aqi)) ? d.current.us_aqi : null;
        if (wxLast && wxLast !== 'loading' && wxLast !== 'error') paintWx();
      })
      .catch(function () { /* AQI is optional */ });
  }

  function initLocation() {
    var btn = $('#locBtn'), panel = $('#locPanel'), wrap = $('#locWrap');
    var form = $('#locForm'), input = $('#locInput'), msg = $('#locMsg'), list = $('#locResults');
    if (!btn || !panel) return;

    function say(t) { setText(msg, t || ''); }
    function openPanel() {
      panel.hidden = false; btn.setAttribute('aria-expanded', 'true');
      say(''); if (list) list.textContent = '';
      if (input) { input.value = ''; setTimeout(function () { try { input.focus(); } catch (e) { /* ignore */ } }, 30); }
    }
    function closePanel() { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    function setLoc(l) {
      loc = l; store.set(KEYS.loc, l); applyLoc(); closePanel(); loadWeather();
    }

    on(btn, 'click', function () { if (panel.hidden) openPanel(); else closePanel(); });
    $$('[data-open-loc]').forEach(function (b) { on(b, 'click', function () { if (panel.hidden) openPanel(); }); });
    on(document, 'click', function (e) {
      if (panel.hidden) return;
      if (wrap && wrap.contains(e.target)) return;
      if (e.target.closest && e.target.closest('[data-open-loc]')) return;
      closePanel();
    });
    on(document, 'keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { closePanel(); btn.focus(); } });

    var pre = $('#locPresets');
    if (pre) {
      PRESETS.forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = p.name; b.setAttribute('data-name', p.name); b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', function () { setLoc(p); });
        pre.appendChild(b);
      });
    }

    on(form, 'submit', function (e) {
      e.preventDefault();
      var q = (input.value || '').trim();
      if (q.length < 2) { say('Type at least 2 letters.'); return; }
      say('Searching…'); if (list) list.textContent = '';
      getJson(GEO_URL + '?name=' + encodeURIComponent(q) + '&count=6&language=en&format=json')
        .then(function (d) {
          var res = (d && d.results) || [];
          if (!res.length) { say('No place found. Try another spelling.'); return; }
          say('Choose a place:');
          res.forEach(function (r) {
            var l = { name: r.name, region: r.admin1 || (r.country || ''), lat: +(+r.latitude).toFixed(4), lon: +(+r.longitude).toFixed(4) };
            var li = document.createElement('li'), b = document.createElement('button');
            b.type = 'button';
            b.appendChild(document.createTextNode(l.name));
            var sm = document.createElement('small');
            sm.textContent = [r.admin1, r.country].filter(Boolean).join(', ');
            b.appendChild(sm);
            b.addEventListener('click', function () { setLoc(l); });
            li.appendChild(b); list.appendChild(li);
          });
        })
        .catch(function () { say('Search needs an internet connection. Please try again.'); });
    });

    on($('#locGeo'), 'click', function () {
      if (!navigator.geolocation) { say('This browser cannot share your location.'); return; }
      say('Finding your location…');
      navigator.geolocation.getCurrentPosition(function (p) {
        setLoc({ name: 'My location', region: '', lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) });
      }, function (err) {
        say(err && err.code === 1 ? 'Location permission was denied. You can search or pick a city instead.' : 'Could not find your location. Please search or pick a city.');
      }, { timeout: 10000 });
    });

    on($('#wxChip'), 'click', loadWeather);
    applyLoc();
    loadWeather();
    setInterval(loadWeather, 10 * 60 * 1000);
  }

  /* ==========================================================
     OPTIONAL PROFILE (this device only)
     ========================================================== */
  function initProfile() {
    var dlg = $('#profDialog'), form = $('#profForm'), btn = $('#profBtn');
    if (!dlg || !form || !btn) return;
    var prof = store.get(KEYS.prof, null);
    if (prof && !prof.name) prof = null;

    function initials(n) {
      var p = String(n || '').trim().split(/\s+/).filter(Boolean);
      if (!p.length) return '';
      return (p[0].charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase();
    }
    function paint() {
      var has = !!prof;
      var ini = $('#profInit'), icon = $('.av-icon', btn), dAv = $('#dlgAvatar');
      if (ini) { ini.hidden = !has; ini.textContent = has ? initials(prof.name) : ''; }
      if (icon) icon.style.display = has ? 'none' : '';
      btn.setAttribute('aria-label', has ? t('Open profile of {name}', { name: prof.name }) : t('Create profile'));
      btn.title = has ? prof.name : t('Create your profile (optional)');
      setText($('#profTitle'), has ? 'Your profile' : 'Create your profile');
      setText($('#profSub'), has ? 'Saved on this device only.' : 'Optional. No password needed.');
      var rm = $('#profRemove'); if (rm) rm.hidden = !has;
      if (dAv) {
        if (has) { dAv.textContent = initials(prof.name); }
        else { dAv.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-user"/></svg>'; }
      }
      var eb = $('#heroEyebrow');
      if (eb) eb.textContent = has ? t('Welcome, {name}', { name: prof.name.split(/\s+/)[0] }) : 'Environmental technology project';
    }
    function openDlg() {
      var f = form.elements;
      f.name.value = prof ? prof.name : '';
      f.email.value = prof ? prof.email : '';
      f.city.value = prof && prof.city ? prof.city : (loc && loc.name !== 'My location' ? loc.name : '');
      f.role.value = prof && prof.role ? prof.role : 'Student';
      setText($('#profMsg'), ''); $('#profMsg').classList.remove('error');
      if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    }
    function closeDlg() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }

    on(btn, 'click', openDlg);
    on($('#profClose'), 'click', closeDlg);
    on(dlg, 'click', function (e) { if (e.target === dlg) closeDlg(); });

    on(form, 'submit', function (e) {
      e.preventDefault();
      var f = form.elements, msg = $('#profMsg');
      var name = f.name.value.trim(), email = f.email.value.trim().toLowerCase();
      function bad(t) { msg.textContent = t; msg.classList.add('error'); }
      if (name.length < 2) { bad('Please enter your name.'); f.name.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { bad('Please enter a valid email address.'); f.email.focus(); return; }
      var data = { name: name, email: email, city: f.city.value.trim(), role: f.role.value, created: (prof && prof.created) || new Date().toISOString() };
      if (!store.set(KEYS.prof, data)) { bad('Could not save. Browser storage may be blocked.'); return; }
      prof = data; paint(); closeDlg();
      document.dispatchEvent(new Event('ng:profile'));
    });

    on($('#profRemove'), 'click', function () {
      if (!window.confirm(t('Remove your profile from this device?'))) return;
      store.del(KEYS.prof); prof = null; paint(); closeDlg();
      document.dispatchEvent(new Event('ng:profile'));
    });
    paint();
    NG.repaintProfile = paint;
  }

  safe(paintSkyline);
  safe(initTabs);
  safe(initLocation);
  safe(initProfile);

  if (NG.onLang) NG.onLang(function () {
    safe(NG.repaintWx || function () {});
    safe(NG.repaintProfile || function () {});
  });
})();
