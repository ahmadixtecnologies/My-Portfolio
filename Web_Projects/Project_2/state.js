/* ============================================================
   WeatherNow — state.js
   Persistent preferences & collections (localStorage, guarded).
   ============================================================ */

'use strict';

const WNStore = {
  /* ---------- low-level helpers ---------- */
  _read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  },

  _write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      /* storage unavailable (private mode) — preferences simply won't persist */
    }
  },

  /* ---------- units ---------- */
  getUnit() {
    return this._read(WN_STORAGE.UNIT, 'metric') === 'imperial' ? 'imperial' : 'metric';
  },
  setUnit(unit) {
    this._write(WN_STORAGE.UNIT, unit === 'imperial' ? 'imperial' : 'metric');
  },

  /* ---------- theme ---------- */
  getTheme() {
    const stored = this._read(WN_STORAGE.THEME, null);
    if (stored === 'light' || stored === 'dark') return stored;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    return 'light';
  },
  setTheme(theme) {
    this._write(WN_STORAGE.THEME, theme === 'dark' ? 'dark' : 'light');
  },

  /* ---------- places ---------- */
  _placeKey(place) {
    return `${Number(place.latitude).toFixed(3)},${Number(place.longitude).toFixed(3)}`;
  },

  _normPlace(place) {
    return {
      name: place.name,
      admin1: place.admin1 || null,
      country: place.country || null,
      country_code: place.country_code || null,
      latitude: place.latitude,
      longitude: place.longitude,
    };
  },

  getLastPlace() {
    const p = this._read(WN_STORAGE.LAST_PLACE, null);
    return p && typeof p.latitude === 'number' ? p : null;
  },
  setLastPlace(place) {
    this._write(WN_STORAGE.LAST_PLACE, this._normPlace(place));
  },

  /* ---------- search history ---------- */
  getHistory() {
    return this._read(WN_STORAGE.HISTORY, []);
  },
  pushHistory(place) {
    if (!place || typeof place.latitude !== 'number') return;
    const key = this._placeKey(place);
    const rest = this.getHistory().filter((p) => this._placeKey(p) !== key);
    const next = [this._normPlace(place), ...rest].slice(0, WN_CONFIG.HISTORY_LIMIT);
    this._write(WN_STORAGE.HISTORY, next);
  },

  /* ---------- favorites ---------- */
  getFavorites() {
    return this._read(WN_STORAGE.FAVORITES, []);
  },
  isFavorite(place) {
    if (!place || typeof place.latitude !== 'number') return false;
    const key = this._placeKey(place);
    return this.getFavorites().some((p) => this._placeKey(p) === key);
  },
  toggleFavorite(place) {
    if (!place || typeof place.latitude !== 'number') return false;
    const key = this._placeKey(place);
    const current = this.getFavorites();
    const exists = current.some((p) => this._placeKey(p) === key);
    const next = exists
      ? current.filter((p) => this._placeKey(p) !== key)
      : [this._normPlace(place), ...current];
    this._write(WN_STORAGE.FAVORITES, next);
    return !exists;
  },
};
