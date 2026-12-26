(() => {
  'use strict';

  const FALLBACK_HOST = 'terracontrol.local';
  const HOST_KEY = 'terracontrol.host';
  const LASTIP_KEY = 'terracontrol.lastip';
  const CONNECT_TIMEOUT_MS = 4000;
  const FAILS_BEFORE_SWITCH = 2;
  const CACHE_KEY = 'terracontrol.cache';
  const LANG_KEY = 'terracontrol.lang';
  const RELAY_COUNT = 4;
  const STALE_MS = 5000;
  const RECONNECT_MS = 3000;
  const HISTORY_STEP_MS = 10000;
  const HISTORY_MAX = 144;
  const LOG_MAX = 60;

  const STR = {};
  let LANG_META = [];
  let REGIONS = [];
  let lang = 'en';

  let zoneFmt = null;
  let zoneDateFmt = null;
  let fmtKey = '';

  const DEFAULT_ICONS = [0, 1, 2, 3];
  const FAN_BLADE = 'M12 10.2C12 6 13 3 16 3c2 0 3 2 2 4-1 2-3 3.2-6 3.2z';
  const ICONS = {
    bulb:  '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path d="M12 2.5s5.5 4.5 5.5 10a5.5 5.5 0 0 1-11 0c0-2.2 1-3.7 2.2-4.8.1 2 1 3 2.3 3 0-3-1-5.2 1-8.2z"/></svg>',
    drops: '<svg viewBox="0 0 24 24"><path d="M12 3s6 6.3 6 11a6 6 0 0 1-12 0c0-4.7 6-11 6-11z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/></svg>',
    fan:   `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="1.6"/><path d="${FAN_BLADE}"/><path d="${FAN_BLADE}" transform="rotate(90 12 12)"/><path d="${FAN_BLADE}" transform="rotate(180 12 12)"/><path d="${FAN_BLADE}" transform="rotate(270 12 12)"/></svg>`,
  };
  const ICON_KEYS = ['bulb', 'flame', 'drops', 'fan'];
  const ACCENTS = ['light', 'heat', 'mist', 'air'];
  const PENCIL = '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';

  let ws = null;
  let wsPort = 81;
  let configHost = FALLBACK_HOST;
  let primaryHost = FALLBACK_HOST;
  let host = FALLBACK_HOST;
  let candidates = [];
  let candIdx = 0;
  let failCount = 0;
  let lastIp = '';
  let connectTimer = null;
  let reconnectTimer = null;
  let lastMsg = 0;
  let state = null;
  let connState = 'connecting';
  let espClock = null;
  let espDate = '';
  let espTz = '';
  let lastSave = 0;
  let logItems = [];
  const hist = { temp: [], hum: [], lastPush: 0, tMin: null, tMax: null, hMin: null, hMax: null };

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const q = (el, sel) => el.querySelector(sel);

  async function loadJson(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(url);
    return res.json();
  }

  async function loadLangData(code) {
    if (!STR[code]) STR[code] = await loadJson(`lang/${code}.json`);
  }

  function localeOf(code) {
    const meta = LANG_META.find((m) => m.code === code);
    return (meta && meta.locale) || code;
  }

  function detectLang() {
    const codes = LANG_META.map((m) => m.code);
    let saved = null;
    try { saved = localStorage.getItem(LANG_KEY); } catch (_) {}
    if (codes.includes(saved)) return saved;
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (const l of list) {
      const code = String(l).slice(0, 2).toLowerCase();
      if (codes.includes(code)) return code;
    }
    return codes.includes('en') ? 'en' : codes[0];
  }

  function t(key, params) {
    let s = STR[lang] ? STR[lang][key] : undefined;
    if (s === undefined && STR.en) s = STR.en[key];
    if (s === undefined) return key;
    if (!params) return s;
    return s.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : ''));
  }

  function plural(n, key) {
    const cat = new Intl.PluralRules(localeOf(lang)).select(n);
    const k = `${key}_${cat}`;
    const has = STR[lang] && STR[lang][k] !== undefined;
    return t(has ? k : `${key}_other`, { n });
  }

  function applyI18n(root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n, el.dataset.n !== undefined ? { n: el.dataset.n } : null);
    });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      const params = el.dataset.n !== undefined ? { n: el.dataset.n } : null;
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':');
        if (attr && key) el.setAttribute(attr.trim(), t(key.trim(), params));
      });
    });
  }

  function currentRegion() {
    const id = state && state.region;
    return REGIONS.find((r) => r.id === id) || REGIONS[0];
  }

  function regionName(region) {
    return region ? t(`region_${region.id}`) : '';
  }

  function is24h() {
    return !(state && state.h24 === false);
  }

  function syncFormatters() {
    const key = `${lang}|${currentRegion().iana}|${is24h()}`;
    if (key === fmtKey) return;
    fmtKey = key;
    const loc = localeOf(lang);
    const tz = currentRegion().iana;
    zoneFmt = new Intl.DateTimeFormat(loc, { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: !is24h() });
    zoneDateFmt = new Intl.DateTimeFormat(loc, { timeZone: tz, weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' });
  }

  function fmtSecs(secs) {
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    if (is24h()) return `${pad(h)}:${pad(m)}:${pad(s)}`;
    return `${h % 12 || 12}:${pad(m)}:${pad(s)} ${h < 12 ? 'AM' : 'PM'}`;
  }

  function fmtHM(hm) {
    if (is24h() || !hm) return hm;
    const [h, m] = hm.split(':').map(Number);
    return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
  }

  function loadSavedHost() {
    try { return localStorage.getItem(HOST_KEY) || ''; } catch (_) { return ''; }
  }
  function saveHost(h) {
    try { localStorage.setItem(HOST_KEY, h); } catch (_) {}
  }
  function clearSavedHost() {
    try { localStorage.removeItem(HOST_KEY); } catch (_) {}
  }
  function buildCandidates() {
    const list = [primaryHost, FALLBACK_HOST, lastIp].filter(Boolean);
    candidates = Array.from(new Set(list));
    candIdx = 0;
    host = candidates[0];
    failCount = 0;
  }
  function registerFailure() {
    failCount += 1;
    if (failCount >= FAILS_BEFORE_SWITCH && candidates.length > 1) {
      candIdx = (candIdx + 1) % candidates.length;
      host = candidates[candIdx];
      failCount = 0;
    }
  }
  function rememberIp(ip) {
    if (!ip || ip === '0.0.0.0' || ip === lastIp) return;
    lastIp = ip;
    try { localStorage.setItem(LASTIP_KEY, ip); } catch (_) {}
    if (!candidates.includes(ip)) candidates.push(ip);
  }
  function cleanHost(v) {
    return v.trim().replace(/^(https?|wss?):\/\//i, '').replace(/\/.*$/, '').replace(/:\d+$/, '');
  }

  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (_) { return {}; }
  }
  function collectUi() {
    const cards = Array.from($('relays').children);
    return {
      tabs: cards.map((c) => {
        const tab = c.querySelector('.tab[aria-selected="true"]');
        return tab ? tab.dataset.tab : null;
      }),
      timers: cards.map((c) => q(c, '.timer-input').value),
    };
  }
  function saveCache(force) {
    const now = Date.now();
    if (!force && now - lastSave < 2000) return;
    lastSave = now;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        state,
        log: logItems,
        hist: { temp: hist.temp, hum: hist.hum, tMin: hist.tMin, tMax: hist.tMax, hMin: hist.hMin, hMax: hist.hMax },
        ui: collectUi(),
      }));
    } catch (_) {}
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }
  function fmtUptime(sec) {
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    if (d > 0) return `${d} ${t('unit_d')} ${h} ${t('unit_h')}`;
    if (h > 0) return `${h} ${t('unit_h')} ${m} ${t('unit_min')}`;
    return `${m} ${t('unit_min')}`;
  }

  function relayName(i) {
    const r = state && state.relays && state.relays[i];
    return (r && r.name) || t(`def_${i}`);
  }

  function toast(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2600);
  }

  function logNode(item) {
    const li = document.createElement('li');
    li.dataset.type = item.type;
    const time = document.createElement('time');
    time.textContent = item.t;
    const dot = document.createElement('span');
    dot.className = 'tick';
    const text = document.createElement('span');
    text.textContent = item.key ? t(item.key, item.args) : (item.msg || '');
    li.append(time, dot, text);
    return li;
  }
  function log(type, key, args) {
    syncFormatters();
    const item = { t: zoneFmt.format(new Date()), type, key, args: args || {} };
    logItems.unshift(item);
    if (logItems.length > LOG_MAX) logItems.length = LOG_MAX;
    const list = $('log');
    list.prepend(logNode(item));
    while (list.children.length > LOG_MAX) list.lastChild.remove();
    updateLogCount();
    saveCache(true);
  }
  function renderLog() {
    const list = $('log');
    list.innerHTML = '';
    logItems.forEach((item) => list.appendChild(logNode(item)));
    updateLogCount();
  }
  function updateLogCount() {
    const n = logItems.length;
    $('log-count').textContent = n ? t('log_count', { n }) : t('log_none');
  }

  function setConn(s) {
    connState = s;
    $('conn-chip').dataset.state = s;
    document.body.classList.toggle('is-offline', s !== 'online');
    const key = s === 'online' ? 'conn_online' : s === 'connecting' ? 'conn_connecting' : (state ? 'conn_offline_cached' : 'conn_offline');
    $('conn-text').textContent = t(key, { host });
    if (s !== 'online') {
      $('esp-rssi').textContent = '—';
      $('rssi-bars').dataset.level = 0;
    }
    $('foot-host').textContent = `ws://${host}:${wsPort}`;
  }

  function connect() {
    clearTimeout(reconnectTimer);
    clearTimeout(connectTimer);
    if (ws) { ws.onclose = null; ws.onmessage = null; try { ws.close(); } catch (_) {} }
    setConn('connecting');
    try {
      ws = new WebSocket(`ws://${host}:${wsPort}/`);
    } catch (e) {
      setConn('offline');
      registerFailure();
      scheduleReconnect();
      return;
    }
    const current = ws;
    connectTimer = setTimeout(() => {
      if (ws === current && current.readyState === WebSocket.CONNECTING) {
        try { current.close(); } catch (_) {}
      }
    }, CONNECT_TIMEOUT_MS);
    ws.onopen = () => {
      clearTimeout(connectTimer);
      failCount = 0;
      lastMsg = Date.now();
      setConn('online');
      log('ok', 'log_connected', { host });
      send({ cmd: 'get' }, true);
    };
    ws.onmessage = (e) => {
      lastMsg = Date.now();
      let msg;
      try { msg = JSON.parse(e.data); } catch (_) { return; }
      if (msg.type === 'state') handleState(msg, false);
      else if (msg.type === 'event') handleEvent(msg);
    };
    ws.onclose = () => {
      clearTimeout(connectTimer);
      const wasOnline = connState === 'online';
      setConn('offline');
      if (wasOnline) {
        failCount = 0;
        log('err', 'log_lost');
      } else {
        registerFailure();
      }
      scheduleReconnect();
    };
    ws.onerror = () => {};
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, RECONNECT_MS);
  }

  function send(obj, silent = false) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    if (!silent) toast(t('toast_no_link'), 'err');
    return false;
  }

  setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN && Date.now() - lastMsg > STALE_MS) {
      try { ws.close(); } catch (_) {}
    }
  }, 2000);

  function updateHeader(s, cached) {
    $('esp-ip').textContent = s.ip || '—';
    if (!cached) {
      $('esp-rssi').textContent = `${s.rssi} ${t('dbm')}`;
      $('rssi-bars').dataset.level = s.rssi > -55 ? 4 : s.rssi > -67 ? 3 : s.rssi > -75 ? 2 : s.rssi > -85 ? 1 : 0;
      $('esp-uptime').textContent = fmtUptime(s.uptime || 0);
    }
    $('tz-name').textContent = s.tz || '—';
  }

  function handleState(s, cached) {
    state = s;
    updateHeader(s, cached);
    if (!cached) rememberIp(s.ip);

    if (!cached) {
      if (s.time) {
        const [h, m, sec] = s.time.split(':').map(Number);
        espClock = { secs: h * 3600 + m * 60 + sec, at: Date.now() };
        espDate = s.date || '';
        espTz = s.tz || '';
      } else {
        espClock = null;
      }
    }

    updateClimate(s, cached);
    updateRelays(s);
    updateOverview(s);
    if (!cached) saveCache(false);
  }

  const EVENTS = {
    manual_on:    ['ev_manual_on', 'ok'],
    manual_off:   ['ev_manual_off', 'info'],
    timer_start:  ['ev_timer_start', 'ok'],
    timer_end:    ['ev_timer_end', 'auto'],
    timer_cancel: ['ev_timer_cancel', 'info'],
    sched_on:     ['ev_sched_on', 'auto'],
    sched_off:    ['ev_sched_off', 'auto'],
    sched_set:    ['ev_sched_set', 'ok'],
    mode_manual:  ['ev_mode_manual', 'info'],
    renamed:      ['ev_renamed', 'ok'],
    thermo_on:    ['ev_thermo_on', 'auto'],
    thermo_off:   ['ev_thermo_off', 'auto'],
    thermo_set:   ['ev_thermo_set', 'ok'],
    sensor_fail:  ['ev_sensor_fail', 'warn'],
  };

  function handleEvent(e) {
    if (e.code === 'all_on') return log('ok', 'log_all_on');
    if (e.code === 'all_off') return log('info', 'log_all_off');
    if (e.code === 'count') return log('info', 'log_count_set', { n: e.val });
    if (e.code === 'region_set') return log('info', 'log_region_set');
    const ev = EVENTS[e.code];
    if (!ev) return;
    log(ev[1], ev[0], { name: relayName(e.id), v: e.val });
  }

  function tickClock() {
    syncFormatters();
    const clock = $('clock');
    const online = connState === 'online';
    const region = regionName(currentRegion());
    if (espClock && online) {
      const secs = (espClock.secs + Math.floor((Date.now() - espClock.at) / 1000)) % 86400;
      clock.textContent = fmtSecs(secs);
      clock.classList.remove('approx');
      $('date').textContent = espDate ? `${espDate} · ${region}${espTz ? ' ' + espTz : ''}` : region;
    } else {
      clock.textContent = zoneFmt.format(new Date());
      clock.classList.add('approx');
      $('date').textContent = `${zoneDateFmt.format(new Date())} · ${region}`;
    }
  }
  setInterval(() => { if (zoneFmt) tickClock(); }, 1000);

  function spark(el, arr) {
    if (arr.length < 2) { el.innerHTML = ''; return; }
    const min = Math.min(...arr), max = Math.max(...arr), span = max - min || 1;
    const pts = arr.map((v, i) => `${((i / (arr.length - 1)) * 100).toFixed(2)},${(27 - ((v - min) / span) * 24).toFixed(2)}`).join(' ');
    el.innerHTML = `<polyline points="${pts}"/>`;
  }

  function renderRanges() {
    $('temp-range').textContent = hist.tMin === null
      ? t('range', { min: '—', max: '—' })
      : t('range', { min: hist.tMin.toFixed(1), max: hist.tMax.toFixed(1) });
    $('hum-range').textContent = hist.hMin === null
      ? t('range', { min: '—', max: '—' })
      : t('range', { min: Math.round(hist.hMin), max: Math.round(hist.hMax) });
    spark($('temp-spark'), hist.temp);
    spark($('hum-spark'), hist.hum);
  }

  function updateClimate(s, cached) {
    const has = !!s.sensor;
    $('sensor-note').hidden = has;

    if (!has) {
      $('temp-val').textContent = '—';
      $('hum-val').textContent = '—';
      $('temp-bar').style.width = '0';
      $('hum-bar').style.width = '0';
      return;
    }

    $('temp-val').textContent = s.temp.toFixed(1);
    $('hum-val').textContent = Math.round(s.hum);
    $('temp-bar').style.width = `${clamp((s.temp - 10) / 30, 0, 1) * 100}%`;
    $('hum-bar').style.width = `${clamp(s.hum, 0, 100)}%`;

    if (cached) return;

    hist.tMin = hist.tMin === null ? s.temp : Math.min(hist.tMin, s.temp);
    hist.tMax = hist.tMax === null ? s.temp : Math.max(hist.tMax, s.temp);
    hist.hMin = hist.hMin === null ? s.hum : Math.min(hist.hMin, s.hum);
    hist.hMax = hist.hMax === null ? s.hum : Math.max(hist.hMax, s.hum);

    if (Date.now() - hist.lastPush > HISTORY_STEP_MS) {
      hist.lastPush = Date.now();
      hist.temp.push(s.temp);
      hist.hum.push(s.hum);
      if (hist.temp.length > HISTORY_MAX) { hist.temp.shift(); hist.hum.shift(); }
    }
    renderRanges();
  }

  function relayCount(s) {
    return clamp(Number(s.count) || RELAY_COUNT, 1, RELAY_COUNT);
  }

  function applyCount(count) {
    const el = $('relays');
    el.style.setProperty('--cols', count);
    el.style.setProperty('--cols2', Math.min(count, 2));
    $('count-seg').querySelectorAll('[data-count]').forEach((b) => {
      b.setAttribute('aria-pressed', Number(b.dataset.count) === count ? 'true' : 'false');
    });
  }

  function updateOverview(s) {
    const count = relayCount(s);
    const shown = s.relays.slice(0, count);
    const active = shown.filter((r) => r.on).length;
    const auto = shown.filter((r) => r.mode !== 'manual').length;
    $('active-count').textContent = active;
    $('count-label').textContent = t('on_of', { n: count });
    $('auto-count').textContent = plural(auto, 'channels');
  }

  function cardHTML(i) {
    const n = i + 1;
    return `
    <article class="card" data-id="${i}" data-accent="${ACCENTS[DEFAULT_ICONS[i]]}" data-icon="${DEFAULT_ICONS[i]}">
      <div class="card-head">
        <button type="button" class="card-icon" data-action="icon-toggle" data-n="${n}" data-i18n-attr="aria-label:change_icon;title:change_icon_title">${ICONS[ICON_KEYS[DEFAULT_ICONS[i]]]}</button>
        <div class="name-wrap">
          <input class="name-input" type="text" maxlength="24" value="${t(`def_${i}`)}" spellcheck="false" data-n="${n}" data-i18n-attr="aria-label:relay_name_aria">
          <button type="button" class="rename-btn" data-action="rename" data-n="${n}" data-i18n-attr="aria-label:rename_relay;title:rename_title">${PENCIL}</button>
        </div>
        <span class="relay-tag" data-i18n="relay_n" data-n="${n}"></span>
      </div>

      <div class="icon-picker" hidden>
        <span class="pane-label" data-i18n="icon_label"></span>
        <div class="icon-grid">
          ${ICON_KEYS.map((k, idx) => `<button type="button" class="icon-opt" data-action="icon-pick" data-icon="${idx}" aria-pressed="${idx === DEFAULT_ICONS[i]}" data-i18n-attr="aria-label:icon_${idx};title:icon_${idx}">${ICONS[k]}</button>`).join('')}
        </div>
      </div>

      <div class="power">
        <label class="switch">
          <input type="checkbox" class="power-input" data-n="${n}" data-i18n-attr="aria-label:power_aria">
          <span class="track"></span>
        </label>
        <div class="power-text">
          <strong class="state-text" data-i18n="state_off"></strong>
          <span class="mode-text" data-i18n="mode_manual"></span>
        </div>
      </div>

      <div class="countdown" hidden>
        <div class="countdown-top">
          <span data-i18n="remaining"></span><b class="countdown-time">00:00</b>
          <button type="button" class="link-btn" data-action="timer-cancel" data-i18n="cancel"></button>
        </div>
        <div class="bar"><i class="bar-fill"></i></div>
      </div>

      <div class="tabs" role="tablist" data-cols="2">
        <button type="button" class="tab" role="tab" data-tab="timer" aria-selected="false"><span data-i18n="tab_timer"></span><span class="tab-dot"></span></button>
        <button type="button" class="tab" role="tab" data-tab="sched" aria-selected="false"><span data-i18n="tab_sched"></span><span class="tab-dot"></span></button>
        <button type="button" class="tab" role="tab" data-tab="thermo" aria-selected="false" hidden><span data-i18n="tab_thermo"></span><span class="tab-dot"></span></button>
      </div>

      <div class="pane" data-pane="timer" hidden>
        <span class="pane-label" data-i18n="timer_pane"></span>
        <div class="preset-row">
          <button type="button" class="preset" data-action="timer-preset" data-min="5" data-i18n="preset_5"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="15" data-i18n="preset_15"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="30" data-i18n="preset_30"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="60" data-i18n="preset_60"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="120" data-i18n="preset_120"></button>
        </div>
        <div class="pane-row">
          <label class="field"><span data-i18n="custom_time"></span><input type="number" class="timer-input" min="1" max="1440" value="10" inputmode="numeric"></label>
          <button type="button" class="btn btn-solid" data-action="timer-start" data-i18n="start"></button>
        </div>
        <p class="pane-hint" data-i18n="timer_hint"></p>
      </div>

      <div class="pane" data-pane="sched" hidden>
        <span class="pane-label" data-i18n="sched_pane"></span>
        <div class="pane-row">
          <label class="field"><span data-i18n="sched_from"></span><input type="time" class="sched-from" value="08:00"></label>
          <label class="field"><span data-i18n="sched_to"></span><input type="time" class="sched-to" value="20:00"></label>
        </div>
        <div class="pane-actions">
          <button type="button" class="btn btn-solid" data-action="sched-apply" data-i18n="apply"></button>
          <button type="button" class="btn btn-ghost" data-action="mode-manual" data-for="sched" data-i18n="disable" hidden></button>
        </div>
        <p class="pane-hint" data-i18n="sched_hint"></p>
      </div>

      <div class="pane" data-pane="thermo" hidden>
        <span class="pane-label" data-i18n="thermo_pane"></span>
        <label class="field">
          <span data-i18n="thermo_mode"></span>
          <select class="thermo-type">
            <option value="heat" data-i18n="thermo_heat"></option>
            <option value="cool" data-i18n="thermo_cool"></option>
          </select>
        </label>
        <div class="pane-row">
          <label class="field"><span data-i18n="thermo_min"></span><input type="number" class="thermo-min" step="0.5" min="-20" max="60" value="24" inputmode="decimal"></label>
          <label class="field"><span data-i18n="thermo_max"></span><input type="number" class="thermo-max" step="0.5" min="-20" max="60" value="28" inputmode="decimal"></label>
        </div>
        <div class="pane-actions">
          <button type="button" class="btn btn-solid" data-action="thermo-apply" data-i18n="apply"></button>
          <button type="button" class="btn btn-ghost" data-action="mode-manual" data-for="thermo" data-i18n="disable" hidden></button>
        </div>
        <p class="pane-hint thermo-warn" data-i18n="thermo_no_sensor" hidden></p>
        <p class="pane-hint" data-i18n="thermo_hint"></p>
      </div>
    </article>`;
  }

  function buildCards(ui) {
    $('relays').innerHTML = Array.from({ length: RELAY_COUNT }, (_, i) => cardHTML(i)).join('');
    applyI18n($('relays'));
    if (!ui) return;
    Array.from($('relays').children).forEach((card, i) => {
      const tab = ui.tabs && ui.tabs[i] !== 'thermo' ? ui.tabs[i] : null;
      const tabEl = tab ? q(card, `[data-tab="${tab}"]`) : null;
      const paneEl = tab ? q(card, `[data-pane="${tab}"]`) : null;
      if (tabEl && paneEl) {
        tabEl.setAttribute('aria-selected', 'true');
        paneEl.hidden = false;
      }
      if (ui.timers && ui.timers[i]) q(card, '.timer-input').value = ui.timers[i];
    });
  }

  function cardEl(i) { return $('relays').children[i]; }

  function modeLabel(r) {
    if (r.timer > 0) return t('mode_timer');
    if (r.mode === 'schedule') return `${t('mode_schedule')} ${fmtHM(r.from)}–${fmtHM(r.to)}`;
    if (r.mode === 'thermo') return `${t('mode_thermo')} ${r.tmin}–${r.tmax} °C`;
    return t('mode_manual');
  }

  function updateRelays(s) {
    const count = relayCount(s);
    applyCount(count);
    s.relays.forEach((r, i) => {
      const card = cardEl(i);
      if (!card) return;

      card.hidden = i >= count;

      const ic = Number.isInteger(r.icon) && r.icon >= 0 && r.icon < ICON_KEYS.length ? r.icon : DEFAULT_ICONS[i];
      if (card.dataset.icon !== String(ic)) {
        card.dataset.icon = String(ic);
        card.dataset.accent = ACCENTS[ic];
        q(card, '.card-icon').innerHTML = ICONS[ICON_KEYS[ic]];
        card.querySelectorAll('.icon-opt').forEach((b) => {
          b.setAttribute('aria-pressed', b.dataset.icon === String(ic) ? 'true' : 'false');
        });
      }

      card.classList.toggle('on', r.on);
      q(card, '.state-text').textContent = r.on ? t('state_on') : t('state_off');
      q(card, '.mode-text').textContent = modeLabel(r);
      q(card, '.power-input').checked = r.on;

      const nameInput = q(card, '.name-input');
      if (document.activeElement !== nameInput) nameInput.value = r.name || t(`def_${i}`);

      const cd = q(card, '.countdown');
      cd.hidden = !(r.timer > 0);
      if (r.timer > 0) {
        q(card, '.countdown-time').textContent = fmtDuration(r.timer);
        q(card, '.bar-fill').style.width = `${clamp(r.timer / (r.timerTotal || r.timer), 0, 1) * 100}%`;
      }

      q(card, '[data-tab="timer"]').classList.toggle('active', r.timer > 0);
      q(card, '[data-tab="sched"]').classList.toggle('active', r.mode === 'schedule');
      q(card, '[data-for="sched"]').hidden = r.mode !== 'schedule';

      const hasSensor = !!s.sensor;
      const showThermo = hasSensor || r.mode === 'thermo';
      const thermoTab = q(card, '[data-tab="thermo"]');
      thermoTab.hidden = !showThermo;
      q(card, '.tabs').dataset.cols = showThermo ? '3' : '2';
      if (!showThermo) {
        thermoTab.setAttribute('aria-selected', 'false');
        q(card, '[data-pane="thermo"]').hidden = true;
      }
      thermoTab.classList.toggle('active', r.mode === 'thermo');
      q(card, '[data-for="thermo"]').hidden = r.mode !== 'thermo';
      q(card, '.thermo-warn').hidden = hasSensor;
      q(card, '[data-action="thermo-apply"]').disabled = !hasSensor;

      if (card.dataset.dirty !== '1') {
        q(card, '.sched-from').value = r.from;
        q(card, '.sched-to').value = r.to;
        q(card, '.thermo-min').value = r.tmin !== undefined ? r.tmin : 24;
        q(card, '.thermo-max').value = r.tmax !== undefined ? r.tmax : 28;
        q(card, '.thermo-type').value = r.type === 'cool' ? 'cool' : 'heat';
      }
    });
  }

  function onRelaysClick(e) {
    const card = e.target.closest('.card');
    if (!card) return;
    const id = Number(card.dataset.id);

    const tab = e.target.closest('.tab');
    if (tab) {
      const name = tab.dataset.tab;
      const open = tab.getAttribute('aria-selected') === 'true';
      card.querySelectorAll('.tab').forEach((x) => x.setAttribute('aria-selected', 'false'));
      card.querySelectorAll('.pane').forEach((p) => { p.hidden = true; });
      if (!open) {
        tab.setAttribute('aria-selected', 'true');
        q(card, `[data-pane="${name}"]`).hidden = false;
      }
      saveCache(true);
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    switch (btn.dataset.action) {
      case 'icon-toggle': {
        const picker = q(card, '.icon-picker');
        picker.hidden = !picker.hidden;
        break;
      }
      case 'icon-pick':
        send({ cmd: 'icon', id, icon: Number(btn.dataset.icon) });
        q(card, '.icon-picker').hidden = true;
        break;
      case 'rename': {
        const input = q(card, '.name-input');
        input.focus();
        input.select();
        break;
      }
      case 'timer-preset':
        send({ cmd: 'timer', id, min: Number(btn.dataset.min) });
        break;
      case 'timer-start': {
        const min = Math.round(Number(q(card, '.timer-input').value));
        if (!(min >= 1 && min <= 1440)) return toast(t('err_timer_range'), 'err');
        send({ cmd: 'timer', id, min });
        saveCache(true);
        break;
      }
      case 'timer-cancel':
        send({ cmd: 'timer', id, min: 0 });
        break;
      case 'sched-apply': {
        const from = q(card, '.sched-from').value, to = q(card, '.sched-to').value;
        if (!from || !to) return toast(t('err_sched_empty'), 'err');
        if (from === to) return toast(t('err_sched_same'), 'err');
        if (send({ cmd: 'sched', id, from, to })) card.dataset.dirty = '0';
        break;
      }
      case 'thermo-apply': {
        const min = parseFloat(q(card, '.thermo-min').value);
        const max = parseFloat(q(card, '.thermo-max').value);
        if (Number.isNaN(min) || Number.isNaN(max)) return toast(t('err_thermo_empty'), 'err');
        if (min >= max) return toast(t('err_thermo_order'), 'err');
        if (send({ cmd: 'thermo', id, min, max, type: q(card, '.thermo-type').value })) card.dataset.dirty = '0';
        break;
      }
      case 'mode-manual':
        card.dataset.dirty = '0';
        send({ cmd: 'mode', id, mode: 'manual' });
        break;
    }
  }

  function onRelaysChange(e) {
    const card = e.target.closest('.card');
    if (!card) return;
    const id = Number(card.dataset.id);

    if (e.target.classList.contains('power-input')) {
      const want = e.target.checked;
      if (!send({ cmd: 'set', id, on: want })) e.target.checked = !want;
    } else if (e.target.classList.contains('name-input')) {
      const name = e.target.value.trim();
      if (!send({ cmd: 'name', id, name })) {
        e.target.value = relayName(id);
      } else if (!name) {
        e.target.value = t(`def_${id}`);
      }
    }
  }

  function onRelaysInput(e) {
    const card = e.target.closest('.card');
    if (card && e.target.closest('.pane')) card.dataset.dirty = '1';
  }

  function onRelaysKey(e) {
    if (e.target.classList.contains('name-input')) {
      if (e.key === 'Enter') e.target.blur();
      if (e.key === 'Escape') {
        const id = Number(e.target.closest('.card').dataset.id);
        e.target.value = relayName(id);
        e.target.blur();
      }
    }
  }

  function populateRegions() {
    const sel = $('region-select');
    if (!sel) return;
    const keep = sel.value || currentRegion().id;
    sel.innerHTML = '';
    REGIONS.forEach((r) => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = t(`region_${r.id}`);
      sel.appendChild(opt);
    });
    sel.value = keep;
  }

  function buildLangSwitch() {
    const box = $('lang-switch');
    box.innerHTML = '';
    LANG_META.forEach((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.lang = m.code;
      b.textContent = m.label;
      b.setAttribute('aria-pressed', 'false');
      box.appendChild(b);
    });
  }

  function refreshDynamic() {
    syncFormatters();
    document.documentElement.lang = lang;
    document.title = t('doc_title');
    $('log').dataset.empty = t('log_empty');
    $('lang-switch').querySelectorAll('[data-lang]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false');
    });

    populateRegions();
    const fmtSel = $('timefmt-select');
    if (fmtSel) fmtSel.value = is24h() ? '24' : '12';

    setConn(connState);
    renderLog();
    renderRanges();

    if (state) {
      updateHeader(state, connState !== 'online');
      updateClimate(state, true);
      updateRelays(state);
      updateOverview(state);
    } else {
      $('count-label').textContent = t('on_of', { n: RELAY_COUNT });
      $('auto-count').textContent = plural(0, 'channels');
      Array.from($('relays').children).forEach((card, i) => {
        const input = q(card, '.name-input');
        if (document.activeElement !== input) input.value = t(`def_${i}`);
      });
    }
    tickClock();
  }

  async function setLang(next) {
    if (!LANG_META.some((m) => m.code === next)) return;
    try { await loadLangData(next); } catch (_) { return; }
    lang = next;
    try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}
    applyI18n();
    refreshDynamic();
  }

  function initSettings() {
    const dlg = $('settings');
    const input = $('host-input');
    const regionSel = $('region-select');
    const fmtSel = $('timefmt-select');

    $('btn-settings').addEventListener('click', () => {
      input.value = primaryHost;
      if (regionSel) regionSel.value = currentRegion().id;
      if (fmtSel) fmtSel.value = is24h() ? '24' : '12';
      dlg.showModal();
      input.select();
    });
    $('btn-host-cancel').addEventListener('click', () => dlg.close());
    $('btn-host-reset').addEventListener('click', () => { input.value = configHost; });

    $('settings-form').addEventListener('submit', () => {
      const region = regionSel ? REGIONS.find((r) => r.id === regionSel.value) : null;
      if (region && state && region.id !== state.region) {
        send({ cmd: 'region', id: region.id, tz: region.tz });
      }

      if (fmtSel) {
        const h24 = fmtSel.value === '24';
        if (state && h24 !== is24h()) send({ cmd: 'timefmt', h24 });
      }

      const v = cleanHost(input.value);
      if (v && v !== primaryHost) {
        primaryHost = v;
        if (v === configHost) clearSavedHost();
        else saveHost(v);
        buildCandidates();
        log('info', 'log_host', { host: v });
        connect();
      }
    });

    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }

  function init() {
    const cache = readCache();

    buildLangSwitch();
    buildCards(cache.ui);
    applyI18n();

    if (Array.isArray(cache.log)) logItems = cache.log.slice(0, LOG_MAX);

    if (cache.hist) {
      ['temp', 'hum'].forEach((k) => { if (Array.isArray(cache.hist[k])) hist[k] = cache.hist[k]; });
      ['tMin', 'tMax', 'hMin', 'hMax'].forEach((k) => { if (typeof cache.hist[k] === 'number') hist[k] = cache.hist[k]; });
    }

    if (cache.state && Array.isArray(cache.state.relays)) state = cache.state;

    refreshDynamic();

    const relays = $('relays');
    relays.addEventListener('click', onRelaysClick);
    relays.addEventListener('change', onRelaysChange);
    relays.addEventListener('input', onRelaysInput);
    relays.addEventListener('keydown', onRelaysKey);

    $('lang-switch').addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (b) setLang(b.dataset.lang);
    });

    $('count-seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-count]');
      if (!b) return;
      const n = Number(b.dataset.count);
      const cur = state ? relayCount(state) : RELAY_COUNT;
      if (n === cur) return;
      if (state && n < cur && state.relays.slice(n, cur).some((r) => r.on)) {
        if (!confirm(t('confirm_hide'))) return;
      }
      send({ cmd: 'count', n });
    });

    $('btn-all-on').addEventListener('click', () => send({ cmd: 'all', on: true }));
    $('btn-all-off').addEventListener('click', () => send({ cmd: 'all', on: false }));
    $('btn-clear-log').addEventListener('click', () => { logItems = []; renderLog(); saveCache(true); });

    window.addEventListener('pagehide', () => saveCache(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveCache(true); });

    initSettings();
    connect();
  }

  function showFatal(title, text, detail) {
    const box = document.createElement('div');
    box.className = 'fatal';
    const h = document.createElement('h1');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = text;
    box.append(h, p);
    if (detail) {
      const pre = document.createElement('pre');
      pre.textContent = detail;
      box.appendChild(pre);
    }
    document.body.innerHTML = '';
    document.body.appendChild(box);
  }

  async function bootstrap() {
    try {
      const cfg = await loadJson('config.json');
      if (cfg && cfg.host) configHost = cleanHost(String(cfg.host)) || FALLBACK_HOST;
      if (cfg && Number(cfg.port) > 0) wsPort = Number(cfg.port);
    } catch (_) {}
    primaryHost = loadSavedHost() || configHost;
    try { lastIp = localStorage.getItem(LASTIP_KEY) || ''; } catch (_) {}
    buildCandidates();

    try {
      const manifest = await loadJson('lang/index.json');
      LANG_META = manifest.languages;
      REGIONS = await loadJson('data/regions.json');
      lang = detectLang();
      await loadLangData('en');
      await loadLangData(lang);
    } catch (_) {
      showFatal(
        'TerraControl could not load its data files',
        'Browsers block this when index.html is opened straight from disk. Serve the web folder over HTTP: run start.bat, or run "python -m http.server 8080" inside the web folder and open http://localhost:8080.'
      );
      return;
    }
    try {
      init();
    } catch (e) {
      console.error(e);
      showFatal(
        'TerraControl failed to start',
        'Make sure every file in the web folder comes from the same version: index.html, css, js, lang and data. Then reload the page with Ctrl+F5.',
        String((e && e.stack) || e)
      );
    }
  }

  window.addEventListener('DOMContentLoaded', bootstrap);
})();
