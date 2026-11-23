/* ============================================================
   WeatherNow — config.js
   Central configuration: API endpoints, limits, defaults.
   All APIs used are free and require no API key.
   ============================================================ */

'use strict';

const WN_CONFIG = {
  /* Open-Meteo — geocoding (city search) */
  GEOCODING_URL: 'https://geocoding-api.open-meteo.com/v1/search',

  /* Open-Meteo — forecast (current + hourly + daily) */
  FORECAST_URL: 'https://api.open-meteo.com/v1/forecast',

  /* Open-Meteo — air quality (US AQI + pollutants) */
  AIR_QUALITY_URL: 'https://air-quality-api.open-meteo.com/v1/air-quality',

  /* BigDataCloud — free client-side reverse geocoding (no key) */
  REVERSE_GEO_URL: 'https://api.bigdatacloud.net/data/reverse-geocode-client',

  /* RainViewer — free public radar / satellite tile metadata */
  RAINVIEWER_URL: 'https://api.rainviewer.com/public/weather-maps.json',

  /* Behaviour */
  REQUEST_TIMEOUT_MS: 12000,     // abort network calls after 12 s
  SEARCH_DEBOUNCE_MS: 320,       // wait before hitting the geocoder
  HOURLY_SPAN: 24,               // hours shown in hourly forecast
  DAILY_SPAN: 7,                 // days shown in 7-day forecast
  HISTORY_LIMIT: 8,              // recent searches kept
  AUTO_REFRESH_MS: 10 * 60 * 1000, // silent refresh every 10 minutes
  CLOCK_TICK_MS: 1000,           // hero clock update rate
  MAP_FRAME_MS: 700,             // radar frame animation rate
};

/* Fallback city when geolocation is unavailable and nothing is stored */
const WN_DEFAULT_PLACE = {
  name: 'New York',
  admin1: 'New York',
  country: 'United States',
  country_code: 'US',
  latitude: 40.7128,
  longitude: -74.006,
};

/* Storage keys (namespaced to avoid collisions) */
const WN_STORAGE = {
  UNIT: 'wn.unit',
  THEME: 'wn.theme',
  HISTORY: 'wn.history',
  FAVORITES: 'wn.favorites',
  LAST_PLACE: 'wn.lastPlace',
};
