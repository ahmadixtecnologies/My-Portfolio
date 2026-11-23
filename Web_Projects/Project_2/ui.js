/* ============================================================
   WeatherNow — ui.js
   Rendering layer: hero, metric dashboard, hourly & daily
   forecasts, search dropdown, favorites, toasts, clock.
   Pure presentation — all data comes from api.js.
   ============================================================ */

'use strict';

const WNUI = {
  clockTimer: null,
  clockFormatter: null,
  ddItems: [],
  ddActive: -1,
  ddPick: null,

  /* ================= utilities ================= */

  icons() {
    if (window.lucide) lucide.createIcons();
  },

  esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  debounce(fn, ms) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  },

  /* ---------- unit-aware formatters ---------- */

  temp(celsius, withUnit = false) {
    if (celsius == null) return '—';
    const imperial = WNStore.getUnit() === 'imperial';
    const value = imperial ? celsius * 9 / 5 + 32 : celsius;
    return withUnit ? `${Math.round(value)}°${imperial ? 'F' : 'C'}` : `${Math.round(value)}°`;
  },

  tempNumber(celsius) {
    if (celsius == null) return '—';
    const imperial = WNStore.getUnit() === 'imperial';
    return String(Math.round(imperial ? celsius * 9 / 5 + 32 : celsius));
  },

  speed(kmh) {
    if (kmh == null) return '—';
    return WNStore.getUnit() === 'imperial'
      ? `${Math.round(kmh * 0.621371)} mph`
      : `${Math.round(kmh)} km/h`;
  },

  distance(meters) {
    if (meters == null) return '—';
    return WNStore.getUnit() === 'imperial'
      ? `${(meters * 0.000621371).toFixed(1)} mi`
      : `${(meters / 1000).toFixed(1)} km`;
  },

  pressure(hpa) {
    if (hpa == null) return '—';
    return WNStore.getUnit() === 'imperial'
      ? `${(hpa * 0.02953).toFixed(2)} inHg`
      : `${Math.round(hpa)} hPa`;
  },

  precip(mm) {
    if (mm == null) return '—';
    return WNStore.getUnit() === 'imperial'
      ? `${(mm * 0.0393701).toFixed(2)} in`
      : `${mm.toFixed(1)} mm`;
  },

  /* ---------- time helpers ---------- */

  /** "2026-11-22T15:00" → "3 PM" */
  hourLabel(iso) {
    const hh = Number(String(iso).slice(11, 13));
    if (Number.isNaN(hh)) return '—';
    const h12 = ((hh + 11) % 12) + 1;
    return `${h12} ${hh < 12 ? 'AM' : 'PM'}`;
  },

  /** "2026-11-22T06:42" → "6:42 AM" */
  timeLabel(iso) {
    const hh = Number(String(iso).slice(11, 13));
    const mm = String(iso).slice(14, 16);
    if (Number.isNaN(hh)) return '—';
    const h12 = ((hh + 11) % 12) + 1;
    return `${h12}:${mm} ${hh < 12 ? 'AM' : 'PM'}`;
  },

  /** "2026-11-22" → weekday name */
  dayLabel(dateISO, today = false) {
    if (today) return 'Today';
    const y = Number(String(dateISO).slice(0, 4));
    const m = Number(String(dateISO).slice(5, 7));
    const d = Number(String(dateISO).slice(8, 10));
    if (!y || !m || !d) return '—';
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long' });
  },

  /** "2026-11-22" → "Nov 22" */
  dateLabel(dateISO) {
    const y = Number(String(dateISO).slice(0, 4));
    const m = Number(String(dateISO).slice(5, 7));
    const d = Number(String(dateISO).slice(8, 10));
    if (!y || !m || !d) return '';
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  },

  /** Is the sun up at a given hourly slot? Uses the daily sunrise/sunset. */
  _isDayAt(data, hourISO) {
    const datePart = String(hourISO).slice(0, 10);
    const hh = Number(String(hourISO).slice(11, 13));
    const day = (data.daily || []).find((d) => d.date === datePart);
    if (!day || !day.sunrise || !day.sunset) return true;
    const riseH = Number(day.sunrise.slice(11, 13)) + Number(day.sunrise.slice(14, 16)) / 60;
    const setH = Number(day.sunset.slice(11, 13)) + Number(day.sunset.slice(14, 16)) / 60;
    return hh + 0 >= riseH && hh < setH;
  },

  /* ---------- live clock ---------- */

  startClock(data) {
    if (this.clockTimer) clearInterval(this.clockTimer);
    const dateEl = document.getElementById('local-date');
    const timeEl = document.getElementById('local-time');
    if (!dateEl || !timeEl) return;

    const offset = data.utcOffsetSeconds || 0;
    let fmtTime = null;
    let fmtDate = null;
    try {
      fmtTime = new Intl.DateTimeFormat('en-US', {
        timeZone: data.timezone, hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
      });
      fmtDate = new Intl.DateTimeFormat('en-US', {
        timeZone: data.timezone, weekday: 'long', month: 'long', day: 'numeric',
      });
    } catch (_) { /* fall back to offset maths below */ }

    const render = () => {
      const now = new Date();
      if (fmtTime && fmtDate) {
        timeEl.textContent = fmtTime.format(now);
        dateEl.textContent = fmtDate.format(now);
      } else {
        const shifted = new Date(now.getTime() + offset * 1000);
        const hh = shifted.getUTCHours();
        const h12 = ((hh + 11) % 12) + 1;
        timeEl.textContent =
          `${h12}:${String(shifted.getUTCMinutes()).padStart(2, '0')}:${String(shifted.getUTCSeconds()).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
        dateEl.textContent = shifted.toLocaleDateString('en-US', {
          weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
        });
      }
    };
    render();
    this.clockTimer = setInterval(render, WN_CONFIG.CLOCK_TICK_MS);
  },

  /* ---------- loading ---------- */

  loading(show) {
    const el = document.getElementById('loading-overlay');
    if (el) el.hidden = !show;
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) refreshBtn.classList.toggle('spinning', !!show);
  },

  /* ---------- toasts ---------- */

  toast(message, type = 'info', options = {}) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons = { info: 'info', success: 'circle-check', error: 'circle-alert', warning: 'triangle-alert' };
    const el = document.createElement('div');
    el.className = `toast t-${type}`;
    el.innerHTML = `
      <i data-lucide="${icons[type] || 'info'}"></i>
      <span class="toast-msg">${this.esc(message)}</span>
      ${options.action ? '<button class="toast-action"></button>' : ''}
    `;
    if (options.action) {
      const btn = el.querySelector('.toast-action');
      btn.textContent = options.action.label;
      btn.addEventListener('click', () => {
        options.action.onClick();
        this.dismissToast(el);
      });
    }
    container.appendChild(el);
    this.icons();

    const lifetime = options.duration != null ? options.duration : (options.action ? 9000 : 4200);
    setTimeout(() => this.dismissToast(el), lifetime);
  },

  dismissToast(el) {
    if (!el || el.classList.contains('leaving')) return;
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 300);
  },

  /* ---------- theme & unit ---------- */

  applyTheme(theme) {
    document.documentElement.classList.remove('theme-light', 'theme-dark');
    document.documentElement.classList.add(theme === 'dark' ? 'theme-dark' : 'theme-light');
    const icon = document.getElementById('theme-icon');
    if (icon && typeof lucide !== 'undefined') {
      icon.setAttribute('data-lucide', theme === 'dark' ? 'sun' : 'moon');
      this.icons();
    }
  },

  applyUnitButtons(unit) {
    const c = document.getElementById('unit-c');
    const f = document.getElementById('unit-f');
    if (!c || !f) return;
    c.classList.toggle('active', unit === 'metric');
    f.classList.toggle('active', unit === 'imperial');
    c.setAttribute('aria-pressed', String(unit === 'metric'));
    f.setAttribute('aria-pressed', String(unit === 'imperial'));
  },

  /* ---------- hero icon scenes ---------- */

  heroIconHTML(code, isDay) {
    const info = wnDescribe(code, isDay);
    const sceneClass = {
      clear: isDay ? 'sunny' : 'clear-night',
      clouds: 'cloudy',
      fog: 'fog',
      drizzle: 'drizzle',
      rain: 'rain',
      heavyrain: 'rain',
      snow: 'snow',
      storm: 'storm',
    }[info.scene] || 'cloudy';

    let extras = '';
    if (['rain', 'drizzle', 'heavyrain', 'storm'].includes(info.scene)) {
      extras = '<span class="wi-drops" aria-hidden="true"><span></span><span></span><span></span></span>';
    }
    if (info.scene === 'snow') {
      extras = '<span class="wi-flakes" aria-hidden="true"><span></span><span></span><span></span></span>';
    }
    if (info.scene === 'storm') {
      extras += '<span class="wi-bolt" aria-hidden="true"></span>';
    }
    return { html: `<i data-lucide="${info.icon}" class="wi-main"></i>${extras}`, sceneClass };
  },

  /* ================= main render ================= */

  renderWeather(data) {
    const { place, current } = data;
    const desc = wnDescribe(current.code, current.isDay);

    /* --- hero --- */
    document.getElementById('place-name').textContent = place.name;
    const region = [place.admin1, place.country].filter(Boolean).join(', ');
    document.getElementById('place-region').textContent = region || '';
    document.getElementById('hero-icon').innerHTML = this.heroIconHTML(current.code, current.isDay).html;
    document.getElementById('hero-icon').className =
      `hero-icon ${this.heroIconHTML(current.code, current.isDay).sceneClass}`;
    document.getElementById('hero-icon').setAttribute('aria-label', `${desc.label} weather icon`);
    document.getElementById('condition-label').textContent = desc.label;
    document.getElementById('feels-like').textContent = this.temp(current.feels, true);
    document.getElementById('temp-now').textContent = this.tempNumber(current.temp);
    document.getElementById('temp-unit').textContent = WNStore.getUnit() === 'imperial' ? '°F' : '°C';
    document.getElementById('temp-max').textContent = this.temp(data.daily[0] ? data.daily[0].max : null, true);
    document.getElementById('temp-min').textContent = this.temp(data.daily[0] ? data.daily[0].min : null, true);

    document.getElementById('chip-sunrise').textContent = this.timeLabel(data.sunrise || '');
    document.getElementById('chip-sunset').textContent = this.timeLabel(data.sunset || '');
    document.getElementById('chip-wind').textContent =
      `${wnCompass(current.windDir)} · ${this.speed(current.wind)}`;
    document.getElementById('chip-rain').textContent = `${current.popNow}%`;

    const updated = new Date(data.fetchedAt);
    document.getElementById('updated-time').textContent =
      updated.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

    document.title = `${this.temp(current.temp, true)} ${place.name} — WeatherNow`;

    /* --- metrics --- */
    this._renderMetrics(data);

    /* --- hourly --- */
    this._renderHourly(data);

    /* --- daily --- */
    this._renderDaily(data);

    /* --- charts --- */
    WNCharts.setHourly(data.hourly.map((h, i) => ({
      label: i === 0 ? 'Now' : this.hourLabel(h.time),
      temp: h.temp,
      pop: h.pop,
    })));
    WNCharts.setDaily(data.daily.map((d, i) => ({
      label: this.dayLabel(d.date, i === 0),
      max: d.max,
      min: d.min,
    })));

    /* --- favorites + clock --- */
    this.renderFavoriteBtn(data.place);
    this.startClock(data);
    this.icons();
  },

  /* ---------- metrics ---------- */

  _renderMetrics(data) {
    const c = data.current;
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };

    /* feels like */
    set('v-feels', this.temp(c.feels, true));

    /* humidity */
    set('v-humidity', c.humidity != null ? `${c.humidity}%` : '—');
    set('s-humidity', wnHumidityNote(c.humidity));
    this._bar('b-humidity', c.humidity);

    /* wind */
    set('v-wind', this.speed(c.wind));
    set('s-wind', c.gusts != null
      ? `${wnCompass(c.windDir)} direction · gusts ${this.speed(c.gusts)}`
      : `${wnCompass(c.windDir)} direction`);
    const arrow = document.getElementById('wind-arrow');
    if (arrow && c.windDir != null) {
      arrow.style.transform = `rotate(${(c.windDir + 180 - 45) % 360}deg)`;
    }

    /* pressure */
    set('v-pressure', this.pressure(c.pressure));
    set('s-pressure', wnPressureNote(c.pressure));

    /* visibility */
    const visKm = c.visibility != null ? c.visibility / 1000 : null;
    set('v-visibility', this.distance(c.visibility));
    set('s-visibility', wnVisibilityNote(visKm));

    /* uv */
    set('v-uv', c.uv != null ? Number(c.uv).toFixed(1) : '—');
    const uvBand = wnUvBand(c.uv);
    const sUv = document.getElementById('s-uv');
    if (sUv) {
      sUv.innerHTML = `<span class="cond-chip" style="background:${uvBand.color}">${this.esc(uvBand.label)}</span>`;
    }
    const marker = document.getElementById('uv-marker');
    if (marker) marker.style.left = `${Math.min((c.uv || 0) / 11, 1) * 100}%`;

    /* cloud cover */
    set('v-cloud', c.cloud != null ? `${c.cloud}%` : '—');
    set('s-cloud', c.cloud == null ? '—'
      : c.cloud < 25 ? 'Mostly open sky'
      : c.cloud < 50 ? 'Scattered clouds'
      : c.cloud < 75 ? 'Broken clouds'
      : 'Overcast');
    this._bar('b-cloud', c.cloud);

    /* chance of rain */
    set('v-pop', `${c.popNow}%`);
    const today = data.daily[0];
    set('s-pop', today ? `Today peaks at ${today.pop}%` : 'Precipitation probability');
    this._bar('b-pop', c.popNow);

    /* precipitation total */
    set('v-precip', this.precip(today ? today.precip : null));

    /* air quality */
    const aqi = data.air.usAqi;
    set('v-aqi', aqi != null ? String(Math.round(aqi)) : '—');
    const aqiBand = wnAqiBand(aqi);
    const sAqi = document.getElementById('s-aqi');
    if (sAqi) {
      sAqi.innerHTML = aqi != null
        ? `<span class="cond-chip" style="background:${aqiBand.color}">${this.esc(aqiBand.label)}</span>` +
          (data.air.pm25 != null ? ` PM2.5 ${Number(data.air.pm25).toFixed(1)}` : '')
        : 'Not available for this area';
    }
    this._bar('b-aqi', aqi != null ? Math.min(aqi / 300, 1) * 100 : 0, 'aqi-fill');
  },

  _bar(id, pct, extraClass = '') {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `metric-bar-fill ${extraClass}`.trim();
    /* force reflow so the width transition animates on repeat renders */
    el.style.width = '0%';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { el.style.width = `${Math.max(0, Math.min(pct || 0, 100))}%`; });
    });
  },

  /* ---------- hourly ---------- */

  _renderHourly(data) {
    const wrap = document.getElementById('hourly-scroll');
    if (!wrap) return;
    wrap.innerHTML = data.hourly.map((h, i) => {
      const isDay = i === 0 ? data.current.isDay : this._isDayAt(data, h.time);
      const info = wnDescribe(h.code, isDay);
      const pop = h.pop || 0;
      return `
        <div class="hour-card${i === 0 ? ' now' : ''}" role="listitem">
          <span class="hour-time">${i === 0 ? 'Now' : this.esc(this.hourLabel(h.time))}</span>
          <i data-lucide="${info.icon}" aria-label="${this.esc(info.label)}"></i>
          <span class="hour-temp">${this.temp(h.temp)}</span>
          <span class="hour-pop${pop === 0 ? ' zero' : ''}">
            <i data-lucide="droplets"></i>${pop}%
          </span>
        </div>`;
    }).join('');
  },

  /* ---------- daily ---------- */

  _renderDaily(data) {
    const wrap = document.getElementById('daily-list');
    if (!wrap) return;
    const days = data.daily;
    const mins = days.map((d) => d.min).filter((v) => v != null);
    const maxs = days.map((d) => d.max).filter((v) => v != null);
    const weekMin = Math.min(...mins);
    const weekMax = Math.max(...maxs);
    const span = Math.max(weekMax - weekMin, 1);

    wrap.innerHTML = days.map((d, i) => {
      const info = wnDescribe(d.code, true);
      const left = ((d.min - weekMin) / span) * 100;
      const width = Math.max(((d.max - d.min) / span) * 100, 6);
      const pop = d.pop || 0;
      return `
        <div class="day-row" role="listitem">
          <div class="day-name">
            <span class="day-title">${this.esc(this.dayLabel(d.date, i === 0))}</span>
            <span class="day-date">${this.esc(this.dateLabel(d.date))}</span>
          </div>
          <i data-lucide="${info.icon}" aria-label="${this.esc(info.label)}"></i>
          <span class="day-cond">${this.esc(info.label)}</span>
          <span class="day-pop${pop === 0 ? ' zero' : ''}">
            <i data-lucide="umbrella"></i>${pop}%
          </span>
          <div class="day-range">
            <span class="range-min">${this.temp(d.min)}</span>
            <div class="range-bar"><div class="range-fill" style="left:${left.toFixed(1)}%; width:${width.toFixed(1)}%"></div></div>
            <span class="range-max">${this.temp(d.max)}</span>
          </div>
          <div class="day-sun">
            <span><i data-lucide="sunrise"></i>${this.timeLabel(d.sunrise || '')}</span>
            <span><i data-lucide="sunset"></i>${this.timeLabel(d.sunset || '')}</span>
          </div>
        </div>`;
    }).join('');
  },

  /* ================= favorites ================= */

  renderFavoriteBtn(place) {
    const btn = document.getElementById('favorite-btn');
    const icon = document.getElementById('favorite-icon');
    if (!btn) return;
    const active = WNStore.isFavorite(place);
    btn.classList.toggle('active', active);
    if (icon) {
      icon.setAttribute('data-lucide', 'star');
      btn.title = active ? 'Remove from favorites' : 'Add to favorites';
      btn.setAttribute('aria-label', btn.title);
    }
    this.icons();
  },

  popFavoriteBtn() {
    const btn = document.getElementById('favorite-btn');
    if (!btn) return;
    btn.classList.remove('pop');
    void btn.offsetWidth;
    btn.classList.add('pop');
  },

  renderFavorites(onSelect, onRemove) {
    const bar = document.getElementById('favorites-bar');
    const wrap = document.getElementById('favorites-chips');
    const favorites = WNStore.getFavorites();
    if (!bar || !wrap) return;
    bar.hidden = favorites.length === 0;
    wrap.innerHTML = favorites.map((p) => `
      <span class="fav-chip" data-key="${Number(p.latitude).toFixed(3)},${Number(p.longitude).toFixed(3)}">
        <button class="fav-go" title="Show ${this.esc(p.name)}">${this.esc(p.name)}</button>
        <button class="fav-x" title="Remove ${this.esc(p.name)}" aria-label="Remove ${this.esc(p.name)} from favorites">
          <i data-lucide="x"></i>
        </button>
      </span>`).join('');

    wrap.querySelectorAll('.fav-go').forEach((btn, i) => {
      btn.addEventListener('click', () => onSelect(favorites[i]));
    });
    wrap.querySelectorAll('.fav-x').forEach((btn, i) => {
      btn.addEventListener('click', () => onRemove(favorites[i]));
    });
    this.icons();
  },

  /* ================= search dropdown ================= */

  dropdown() {
    return document.getElementById('search-dropdown');
  },

  openDropdown(mode, items, onPick) {
    const dd = this.dropdown();
    if (!dd) return;
    this.ddItems = items;
    this.ddPick = onPick;
    this.ddActive = -1;
    const title = mode === 'history' ? 'Recent searches' : mode === 'loading' ? 'Searching…' : 'Matching cities';
    dd.innerHTML = `<div class="dd-title">${title}</div>` + items.map((p, i) => `
      <button class="dd-item" role="option" data-index="${i}" id="dd-opt-${i}">
        <i data-lucide="${mode === 'history' ? 'history' : 'map-pin'}"></i>
        <span class="dd-main">
          <span class="dd-name">${this.esc(p.name)}</span>
          <span class="dd-sub">${this.esc([p.admin1, p.country].filter(Boolean).join(', '))}</span>
        </span>
        ${p.country_code ? `<span class="dd-badge">${this.esc(p.country_code)}</span>` : ''}
      </button>`).join('');

    dd.querySelectorAll('.dd-item').forEach((btn) => {
      btn.addEventListener('click', () => onPick(this.ddItems[Number(btn.dataset.index)]));
    });
    dd.hidden = false;
    const input = document.getElementById('search-input');
    if (input) input.setAttribute('aria-expanded', 'true');
    this.icons();
  },

  messageDropdown(message, mode = 'info') {
    const dd = this.dropdown();
    if (!dd) return;
    this.ddItems = [];
    this.ddPick = null;
    dd.innerHTML = `<div class="dd-${mode}">${this.esc(message)}</div>`;
    dd.hidden = false;
  },

  closeDropdown() {
    const dd = this.dropdown();
    if (dd) dd.hidden = true;
    const input = document.getElementById('search-input');
    if (input) input.setAttribute('aria-expanded', 'false');
    this.ddItems = [];
    this.ddActive = -1;
  },

  moveActive(delta) {
    if (!this.ddItems.length) return;
    const dd = this.dropdown();
    const items = dd ? dd.querySelectorAll('.dd-item') : [];
    if (!items.length) return;
    this.ddActive = (this.ddActive + delta + this.ddItems.length) % this.ddItems.length;
    items.forEach((el, i) => el.classList.toggle('active', i === this.ddActive));
    items[this.ddActive].scrollIntoView({ block: 'nearest' });
  },

  pickActive() {
    if (this.ddActive >= 0 && this.ddItems[this.ddActive] && this.ddPick) {
      this.ddPick(this.ddItems[this.ddActive]);
      return true;
    }
    if (this.ddItems.length === 1 && this.ddPick) {
      this.ddPick(this.ddItems[0]);
      return true;
    }
    return false;
  },
};
