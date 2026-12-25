// Project 04 — Secure 3D Live Weather Dashboard
// CONTINUOUS auto-cycling 3D photo background (never stops)
// + snaps once to live weather on city search, then keeps cycling

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  var FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
  var LAST_CITY_KEY = 'skyline.continuous3d.lastCity';
  var MIN_SEARCH_INTERVAL_MS = 1000;
  var FETCH_TIMEOUT_MS = 10000;
  var AUTO_CYCLE_MS = 4500; // changes every 4.5s continuously

  var form = document.getElementById('search-form');
  var input = document.getElementById('city-input');
  var button = document.getElementById('search-btn');
  var statusEl = document.getElementById('status');
  var resultsEl = document.getElementById('results');
  var currentCityEl = document.getElementById('current-city');
  var currentCountryEl = document.getElementById('current-country');
  var currentTempEl = document.getElementById('current-temp');
  var currentLabelEl = document.getElementById('current-label');
  var currentRangeEl = document.getElementById('current-range');
  var currentIconEl = document.getElementById('current-icon');
  var forecastGrid = document.getElementById('forecast-grid');
  var toastEl = document.getElementById('toast');

  var bgStage = document.getElementById('bg-stage');
  var bgBack = document.getElementById('bg-back');
  var bgMainA = document.getElementById('bg-main-a');
  var bgMainB = document.getElementById('bg-main-b');
  var bgActiveLabel = document.getElementById('bg-active-label');
  var bgWarning = document.getElementById('bg-warning');
  var btnAutoWeather = document.getElementById('btn-auto-weather');
  var sceneChipsWrap = document.getElementById('scene-chips');
  var fxCanvas = document.getElementById('fx-canvas');
  var bgFlash = document.getElementById('bg-flash');

  var inFlight = false;
  var lastSearchAt = 0;
  var lastWeatherCode = null;

  // 1 = Sunrise, 2 = Snow Street, 3 = Snow Forest, 4 = Lightning Storm
  var SCENES = [
    { url: 'Image/1.jpg', title: 'Sunrise Clouds', fx: 'clear', glowA: 'rgba(251, 146, 60, 0.42)', glowB: 'rgba(56, 189, 248, 0.32)' },
    { url: 'Image/2.jpg', title: 'Snow Street', fx: 'snow', glowA: 'rgba(148, 197, 255, 0.42)', glowB: 'rgba(226, 232, 240, 0.3)' },
    { url: 'Image/3.jpg', title: 'Snow Forest Sunset', fx: 'rain', glowA: 'rgba(251, 113, 133, 0.42)', glowB: 'rgba(251, 191, 36, 0.34)' },
    { url: 'Image/4.jpg', title: 'Lightning Storm', fx: 'storm', glowA: 'rgba(139, 92, 246, 0.46)', glowB: 'rgba(59, 130, 246, 0.4)' }
  ];

  var sceneReady = [false, false, false, false];
  var activeSceneIndex = 0;
  var activeBgLayer = 'a';
  var autoCycleTimer = null;

  function safeStorageGet(key) { try { return localStorage.getItem(key) || ''; } catch (e) { return ''; } }
  function safeStorageSet(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }

  function sanitizeCityInput(raw) {
    if (typeof raw !== 'string') return '';
    var s = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (s.length > 80) s = s.slice(0, 80);
    return s;
  }

  function isValidLatLon(lat, lon) {
    return typeof lat === 'number' && typeof lon === 'number' && isFinite(lat) && isFinite(lon) &&
      lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
  }

  async function secureFetchJson(url) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, FETCH_TIMEOUT_MS);
    try {
      var res = await fetch(url, { method: 'GET', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, String(attrs[k]));
      }
    }
    return el;
  }

  function createWeatherIcon(kind) {
    var svg = svgEl('svg', { viewBox: '0 0 48 48', width: '36', height: '36', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    function path(d) { svg.appendChild(svgEl('path', { d: d })); }
    function circle(cx, cy, r, fill) {
      var a = { cx: cx, cy: cy, r: r };
      if (fill) { a.fill = 'currentColor'; a.stroke = 'none'; }
      svg.appendChild(svgEl('circle', a));
    }
    if (kind === 'clear') { circle(24, 24, 8); path('M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4'); }
    else if (kind === 'partly') { circle(18, 18, 6); path('M18 6v4M6 18h4M9 9l3 3'); path('M16 34h20a6 6 0 0 0 0-12 8 8 0 0 0-15-2 6 6 0 0 0-5 14z'); }
    else if (kind === 'cloudy') { path('M14 34h22a6 6 0 0 0 0-12 8 8 0 0 0-15-2 6 6 0 0 0-7 14z'); }
    else if (kind === 'fog') { path('M10 20h28M8 26h32M12 32h24M16 38h16'); }
    else if (kind === 'drizzle') { path('M14 28h22a6 6 0 0 0 0-12 8 8 0 0 0-15-2 6 6 0 0 0-7 14z'); path('M18 34v2M24 34v3M30 34v2'); }
    else if (kind === 'rain') { path('M14 26h22a6 6 0 0 0 0-12 8 8 0 0 0-15-2 6 6 0 0 0-7 14z'); path('M18 32l-2 6M26 32l-2 6M34 32l-2 6'); }
    else if (kind === 'snow') { path('M14 26h22a6 6 0 0 0 0-12 8 8 0 0 0-15-2 6 6 0 0 0-7 14z'); circle(18, 34, 1.5, true); circle(24, 36, 1.5, true); circle(30, 34, 1.5, true); circle(21, 40, 1.5, true); circle(27, 40, 1.5, true); }
    else if (kind === 'thunder') { path('M14 26h22a6 6 0 0 0 0-12 8 8 0 0 0-15-2 6 6 0 0 0-7 14z'); path('M26 28l-4 8h5l-2 6 7-9h-5l3-5z'); }
    else { path('M14 34h22a6 6 0 0 0 0-12 8 8 0 0 0-15-2 6 6 0 0 0-7 14z'); }
    return svg;
  }

  var WEATHER_CODES = {
    0: { label: 'Clear sky', icon: 'clear', scene: 0 },
    1: { label: 'Mainly clear', icon: 'partly', scene: 0 },
    2: { label: 'Partly cloudy', icon: 'partly', scene: 0 },
    3: { label: 'Overcast', icon: 'cloudy', scene: 2 },
    45: { label: 'Fog', icon: 'fog', scene: 0 },
    48: { label: 'Freezing fog', icon: 'fog', scene: 0 },
    51: { label: 'Light drizzle', icon: 'drizzle', scene: 2 },
    53: { label: 'Drizzle', icon: 'drizzle', scene: 2 },
    55: { label: 'Dense drizzle', icon: 'drizzle', scene: 2 },
    56: { label: 'Freezing drizzle', icon: 'drizzle', scene: 2 },
    57: { label: 'Freezing drizzle', icon: 'drizzle', scene: 2 },
    61: { label: 'Light rain', icon: 'rain', scene: 2 },
    63: { label: 'Rain', icon: 'rain', scene: 2 },
    65: { label: 'Heavy rain', icon: 'rain', scene: 2 },
    66: { label: 'Freezing rain', icon: 'rain', scene: 2 },
    67: { label: 'Freezing rain', icon: 'rain', scene: 2 },
    71: { label: 'Light snow', icon: 'snow', scene: 1 },
    73: { label: 'Snow', icon: 'snow', scene: 1 },
    75: { label: 'Heavy snow', icon: 'snow', scene: 1 },
    77: { label: 'Snow grains', icon: 'snow', scene: 1 },
    80: { label: 'Rain showers', icon: 'rain', scene: 2 },
    81: { label: 'Rain showers', icon: 'rain', scene: 2 },
    82: { label: 'Heavy showers', icon: 'rain', scene: 2 },
    85: { label: 'Snow showers', icon: 'snow', scene: 1 },
    86: { label: 'Heavy snow showers', icon: 'snow', scene: 1 },
    95: { label: 'Thunderstorm', icon: 'thunder', scene: 3 },
    96: { label: 'Thunderstorm', icon: 'thunder', scene: 3 },
    99: { label: 'Thunderstorm', icon: 'thunder', scene: 3 }
  };
  function describeCode(code) { return WEATHER_CODES[Number(code)] || { label: 'Unknown', icon: 'cloudy', scene: 2 }; }

  function firstReadyScene() { for (var i = 0; i < 4; i++) if (sceneReady[i]) return i; return -1; }

  function setCubeFaces() {
    var faces = [document.getElementById('cube-face-1'), document.getElementById('cube-face-2'), document.getElementById('cube-face-3'), document.getElementById('cube-face-4')];
    for (var i = 0; i < 4; i++) {
      if (faces[i] && sceneReady[i]) faces[i].style.backgroundImage = 'url("Image/' + (i + 1) + '.jpg")';
    }
  }

  function applyScene(index, animate) {
    if (index < 0 || index > 3) index = 0;
    if (!sceneReady[index]) { var fb = firstReadyScene(); if (fb !== -1) index = fb; }
    activeSceneIndex = index;
    var scene = SCENES[index];

    var incoming = (activeBgLayer === 'a') ? bgMainB : bgMainA;
    var outgoing = (activeBgLayer === 'a') ? bgMainA : bgMainB;

    if (sceneReady[index]) {
      incoming.style.backgroundImage = 'url("' + scene.url + '")';
      bgBack.style.backgroundImage = 'url("' + scene.url + '")';
      if (animate) {
        incoming.classList.add('is-visible');
        outgoing.classList.remove('is-visible');
      } else {
        outgoing.classList.remove('is-visible');
        incoming.classList.add('is-visible');
      }
      activeBgLayer = (activeBgLayer === 'a') ? 'b' : 'a';
    }

    if (bgStage) { bgStage.style.setProperty('--glow-a', scene.glowA); bgStage.style.setProperty('--glow-b', scene.glowB); }
    if (bgActiveLabel) bgActiveLabel.textContent = 'BG: ' + scene.title + (sceneReady[index] ? '' : ' (missing)');
    if (sceneChipsWrap) {
      sceneChipsWrap.querySelectorAll('.scene-chip').forEach(function (chip) {
        var cidx = Number(chip.dataset.scene);
        var active = (cidx === activeSceneIndex);
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', String(active));
      });
    }
    fxSetMode(scene.fx);
  }

  // CONTINUOUS auto-cycle — never stopped by search or clicks
  function startAutoCycle() {
    if (autoCycleTimer) clearInterval(autoCycleTimer);
    autoCycleTimer = setInterval(function () {
      if (document.hidden) return;
      var next = (activeSceneIndex + 1) % 4;
      for (var k = 0; k < 4; k++) {
        var idx = (next + k) % 4;
        if (sceneReady[idx]) { applyScene(idx, true); break; }
      }
    }, AUTO_CYCLE_MS);
  }

  // Particle FX
  var fxMode = 'clear', fxParticles = [], fxCtx = null, fxRaf = null, lightningTimer = null;
  function fxResize() {
    if (!fxCanvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.floor(window.innerWidth * dpr);
    fxCanvas.height = Math.floor(window.innerHeight * dpr);
    fxCtx = fxCanvas.getContext('2d');
    if (fxCtx) fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function fxSeed(mode) {
    fxParticles = [];
    var w = window.innerWidth, h = window.innerHeight, i;
    if (mode === 'snow') {
      for (i = 0; i < 120; i++) fxParticles.push({ x: Math.random() * w, y: Math.random() * h, z: 0.35 + Math.random() * 0.85, r: 1.2 + Math.random() * 3.2, vy: 0.6 + Math.random() * 1.8, vx: -0.4 + Math.random() * 0.8, phase: Math.random() * Math.PI * 2 });
    } else if (mode === 'rain' || mode === 'storm') {
      var count = mode === 'storm' ? 180 : 110;
      for (i = 0; i < count; i++) fxParticles.push({ x: Math.random() * (w + 200) - 100, y: Math.random() * h, len: 12 + Math.random() * 26, vy: (mode === 'storm' ? 14 : 10) + Math.random() * 10, vx: mode === 'storm' ? -5.5 : -3.2, alpha: 0.22 + Math.random() * 0.4 });
    } else {
      for (i = 0; i < 60; i++) fxParticles.push({ x: Math.random() * w, y: Math.random() * h, z: 0.4 + Math.random() * 0.8, r: 1.5 + Math.random() * 3.5, vy: -0.2 - Math.random() * 0.6, vx: -0.2 + Math.random() * 0.4, phase: Math.random() * Math.PI * 2 });
    }
  }
  function fxSetMode(mode) {
    fxMode = mode || 'clear';
    if (!fxCanvas || reduceMotion.matches) return;
    if (!fxCtx) fxResize();
    fxSeed(fxMode);
    if (fxMode === 'storm' && !lightningTimer) {
      lightningTimer = setInterval(function () {
        if (fxMode !== 'storm' || reduceMotion.matches) return;
        if (bgFlash) { bgFlash.classList.remove('is-flashing'); void bgFlash.offsetWidth; bgFlash.classList.add('is-flashing'); }
      }, 3800);
    } else if (fxMode !== 'storm' && lightningTimer) { clearInterval(lightningTimer); lightningTimer = null; }
    if (!fxRaf) fxLoop();
  }
  function fxLoop() {
    if (reduceMotion.matches) { fxRaf = null; return; }
    var w = window.innerWidth, h = window.innerHeight;
    if (!fxCtx) fxResize();
    fxCtx.clearRect(0, 0, w, h);
    var i, p;
    if (fxMode === 'rain' || fxMode === 'storm') {
      fxCtx.lineCap = 'round';
      for (i = 0; i < fxParticles.length; i++) {
        p = fxParticles[i];
        fxCtx.strokeStyle = fxMode === 'storm' ? 'rgba(190,220,255,' + p.alpha + ')' : 'rgba(180,205,235,' + (p.alpha * 0.8) + ')';
        fxCtx.lineWidth = fxMode === 'storm' ? 1.4 : 1.0;
        fxCtx.beginPath(); fxCtx.moveTo(p.x, p.y); fxCtx.lineTo(p.x + p.vx * 1.5, p.y + p.len); fxCtx.stroke();
        p.x += p.vx; p.y += p.vy;
        if (p.y > h + 30) { p.y = -30; p.x = Math.random() * (w + 200) - 100; }
        if (p.x < -100) p.x = w + 80;
      }
    } else if (fxMode === 'snow') {
      for (i = 0; i < fxParticles.length; i++) {
        p = fxParticles[i]; p.phase += 0.015; var drift = Math.sin(p.phase) * 0.7;
        fxCtx.beginPath(); fxCtx.fillStyle = 'rgba(255,255,255,' + (0.35 + p.z * 0.5) + ')';
        fxCtx.arc(p.x + drift, p.y, p.r * p.z, 0, Math.PI * 2); fxCtx.fill();
        p.y += p.vy * p.z; p.x += p.vx + drift * 0.4;
        if (p.y > h + 12) { p.y = -12; p.x = Math.random() * w; }
        if (p.x < -12) p.x = w + 10; if (p.x > w + 12) p.x = -10;
      }
    } else {
      for (i = 0; i < fxParticles.length; i++) {
        p = fxParticles[i]; p.phase += 0.02;
        fxCtx.beginPath(); fxCtx.fillStyle = 'rgba(255,205,130,' + (0.16 + p.z * 0.25) + ')';
        fxCtx.arc(p.x + Math.sin(p.phase) * 8, p.y + Math.cos(p.phase * 0.8) * 6, p.r * p.z, 0, Math.PI * 2); fxCtx.fill();
        p.y += p.vy * p.z; p.x += p.vx;
        if (p.y < -15) { p.y = h + 12; p.x = Math.random() * w; }
      }
    }
    fxRaf = requestAnimationFrame(fxLoop);
  }

  var toastTimer;
  function showToast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600); }
  function setStatus(msg, kind) { var cls = 'status'; if (kind === 'loading') cls += ' is-loading'; else if (kind === 'ok') cls += ' status-ok'; else if (kind === 'error') cls += ' status-error'; statusEl.className = cls; statusEl.textContent = msg; }
  function setLoading(isLoading) { button.disabled = isLoading; if (isLoading) button.setAttribute('aria-busy', 'true'); else button.removeAttribute('aria-busy'); }

  async function findCity(name) {
    var url = GEOCODE_URL + '?count=1&name=' + encodeURIComponent(name);
    var data;
    try { data = await secureFetchJson(url); } catch (e) { throw new Error('Network problem — could not reach the weather service.'); }
    if (!data || !Array.isArray(data.results) || !data.results.length) throw new Error('City not found. Check the spelling and try again.');
    var c = data.results[0];
    if (!c || typeof c.name !== 'string' || !isValidLatLon(c.latitude, c.longitude)) throw new Error('Invalid location data received.');
    return { name: c.name.slice(0, 80), country: (typeof c.country === 'string' ? c.country.slice(0, 80) : (typeof c.admin1 === 'string' ? c.admin1.slice(0, 80) : '')), lat: c.latitude, lon: c.longitude };
  }
  async function getWeather(lat, lon) {
    if (!isValidLatLon(lat, lon)) throw new Error('Invalid coordinates.');
    var url = FORECAST_URL + '?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) + '&current=temperature_2m,weather_code' + '&daily=weather_code,temperature_2m_max,temperature_2m_min' + '&forecast_days=5&timezone=auto';
    var data;
    try { data = await secureFetchJson(url); } catch (e) { throw new Error('Network problem — could not load the forecast.'); }
    if (!data || !data.current || !data.daily) throw new Error('Could not load the forecast.');
    return data;
  }

  function renderCurrent(city, weather) {
    var cur = weather.current || {}, daily = weather.daily || {};
    var code = typeof cur.weather_code === 'number' ? cur.weather_code : 3;
    var info = describeCode(code);
    var temp = typeof cur.temperature_2m === 'number' && isFinite(cur.temperature_2m) ? Math.round(cur.temperature_2m) : null;
    currentCityEl.textContent = city.name;
    currentCountryEl.textContent = city.country || '';
    currentTempEl.textContent = temp === null ? '--' : String(temp);
    currentLabelEl.textContent = info.label;
    currentIconEl.textContent = '';
    currentIconEl.appendChild(createWeatherIcon(info.icon));
    var max0 = daily.temperature_2m_max && daily.temperature_2m_max[0];
    var min0 = daily.temperature_2m_min && daily.temperature_2m_min[0];
    if (typeof max0 === 'number' && typeof min0 === 'number' && isFinite(max0) && isFinite(min0)) currentRangeEl.textContent = 'Today: ' + Math.round(max0) + '° / ' + Math.round(min0) + '°';
    else currentRangeEl.textContent = '';
    lastWeatherCode = code;
    // Snap to matching weather photo once; auto-cycle keeps running continuously
    applyScene(info.scene, true);
  }

  function renderForecast(weather) {
    var daily = weather.daily || {};
    var times = Array.isArray(daily.time) ? daily.time : [];
    var maxes = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : [];
    var mins = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : [];
    var codes = Array.isArray(daily.weather_code) ? daily.weather_code : [];
    forecastGrid.textContent = '';
    var count = Math.min(times.length, 5);
    for (var i = 0; i < count; i++) {
      if (typeof times[i] !== 'string') continue;
      var d = new Date(times[i] + 'T00:00:00');
      if (isNaN(d.getTime())) continue;
      var weekday = d.toLocaleDateString('en-IN', { weekday: 'short' });
      var shortDate = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      var info = describeCode(codes[i]);
      var tMax = typeof maxes[i] === 'number' && isFinite(maxes[i]) ? Math.round(maxes[i]) + '°' : '--';
      var tMin = typeof mins[i] === 'number' && isFinite(mins[i]) ? Math.round(mins[i]) + '°' : '--';
      var card = document.createElement('article'); card.className = 'forecast-card';
      var dayEl = document.createElement('p'); dayEl.className = 'f-day'; dayEl.textContent = weekday;
      var dateEl = document.createElement('p'); dateEl.className = 'f-date'; dateEl.textContent = shortDate;
      var iconEl = document.createElement('div'); iconEl.className = 'f-icon'; iconEl.setAttribute('aria-hidden', 'true'); iconEl.appendChild(createWeatherIcon(info.icon));
      var labelEl = document.createElement('p'); labelEl.className = 'f-label'; labelEl.textContent = info.label;
      var tempsEl = document.createElement('p'); tempsEl.className = 'f-temps';
      var maxEl = document.createElement('span'); maxEl.className = 'f-max'; maxEl.textContent = tMax;
      var minEl = document.createElement('span'); minEl.className = 'f-min'; minEl.textContent = tMin;
      tempsEl.appendChild(maxEl); tempsEl.appendChild(minEl);
      card.appendChild(dayEl); card.appendChild(dateEl); card.appendChild(iconEl); card.appendChild(labelEl); card.appendChild(tempsEl);
      forecastGrid.appendChild(card);
    }
  }

  async function search(rawName, isAuto) {
    if (inFlight) return;
    var now = Date.now();
    if (!isAuto && now - lastSearchAt < MIN_SEARCH_INTERVAL_MS) { setStatus('Please wait a moment before searching again.', 'error'); return; }
    var name = sanitizeCityInput(rawName);
    if (!name) { setStatus('Type a city name.', 'error'); resultsEl.hidden = true; input.focus(); return; }
    if (name.length < 2) { setStatus('City name is too short.', 'error'); resultsEl.hidden = true; input.focus(); return; }
    lastSearchAt = now;
    inFlight = true; setLoading(true); setStatus('Loading weather for "' + name + '"…', 'loading');
    try {
      var city = await findCity(name);
      var weather = await getWeather(city.lat, city.lon);
      renderCurrent(city, weather);
      renderForecast(weather);
      resultsEl.hidden = false;
      var place = city.country ? city.name + ', ' + city.country : city.name;
      setStatus('Showing live weather for ' + place + ' · 3D sky continues cycling.', 'ok');
      safeStorageSet(LAST_CITY_KEY, name);
      showToast('3D Weather loaded — ' + place);
    } catch (err) {
      resultsEl.hidden = true;
      setStatus((err && err.message) ? err.message : 'Could not load weather. Try again.', 'error');
    } finally { inFlight = false; setLoading(false); }
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); search(input.value, false); });

  btnAutoWeather.addEventListener('click', function () {
    if (lastWeatherCode !== null) {
      var info = describeCode(lastWeatherCode);
      applyScene(info.scene, true);
      showToast('3D sky snapped to live weather — cycling continues.');
    } else {
      search(input.value || 'Coimbatore', false);
    }
  });

  if (sceneChipsWrap) {
    sceneChipsWrap.querySelectorAll('.scene-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var idx = Number(chip.dataset.scene);
        if (!sceneReady[idx]) { showToast('Photo Image/' + (idx + 1) + '.jpg is missing.'); return; }
        applyScene(idx, true);
        showToast('3D sky: ' + SCENES[idx].title);
      });
    });
  }

  window.addEventListener('pointermove', function (e) {
    if (reduceMotion.matches || !bgStage) return;
    var x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5;
    bgStage.style.setProperty('--px', x.toFixed(3)); bgStage.style.setProperty('--py', y.toFixed(3));
  }, { passive: true });

  resultsEl.addEventListener('pointermove', function (e) {
    if (reduceMotion.matches || e.pointerType === 'touch') return;
    if (!e.target || !e.target.closest) return;
    var card = e.target.closest('.current-card, .forecast-card');
    if (!card) return;
    var r = card.getBoundingClientRect();
    var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = 'perspective(950px) rotateX(' + (-py * 6).toFixed(2) + 'deg) rotateY(' + (px * 6).toFixed(2) + 'deg)';
    if (card.classList.contains('current-card')) {
      card.style.setProperty('--mx', ((px + 0.5) * 100).toFixed(1) + '%');
      card.style.setProperty('--my', ((py + 0.5) * 100).toFixed(1) + '%');
    }
  });
  resultsEl.addEventListener('pointerout', function (e) {
    if (!e.target || !e.target.closest) return;
    var card = e.target.closest('.current-card, .forecast-card');
    if (!card) return;
    if (!e.relatedTarget || !card.contains(e.relatedTarget)) card.style.transform = '';
  });

  window.addEventListener('resize', function () { fxResize(); if (fxMode) fxSeed(fxMode); }, { passive: true });

  function preloadScene(index) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { sceneReady[index] = true; resolve(true); };
      img.onerror = function () { sceneReady[index] = false; resolve(false); };
      img.src = SCENES[index].url;
    });
  }

  async function init() {
    for (var i = 0; i < 4; i++) await preloadScene(i);
    setCubeFaces();
    var anyReady = sceneReady.some(Boolean);
    if (anyReady) {
      bgWarning.hidden = true;
      applyScene(0, false);
      startAutoCycle(); // continuous cycling
    } else {
      bgWarning.hidden = false;
      bgActiveLabel.textContent = 'BG: Image/1..4.jpg missing';
    }

    var last = sanitizeCityInput(safeStorageGet(LAST_CITY_KEY));
    input.value = last || 'Coimbatore';
    search(input.value, true);
  }

  init();
})();