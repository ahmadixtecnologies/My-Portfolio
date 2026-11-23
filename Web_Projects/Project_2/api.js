/* ============================================================
   WeatherNow — api.js
   Network layer. Every value shown on screen originates here —
   no placeholder or generated weather data anywhere.
   ============================================================ */

'use strict';

class WNApiError extends Error {
  constructor(message) {
    super(message);
    this.name = 'WNApiError';
  }
}

/** fetch + JSON with timeout and friendly errors. */
async function wnFetchJSON(url) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new WNApiError('You appear to be offline. Check your connection and try again.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WN_CONFIG.REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) {
      throw new WNApiError(`Weather service responded with HTTP ${response.status}. Please try again.`);
    }
    const data = await response.json();
    if (data && data.error) {
      throw new WNApiError(data.reason || 'The weather service returned an error.');
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new WNApiError('The request timed out. Please check your connection and retry.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** City search via Open-Meteo geocoding. Returns [] when nothing matches. */
async function wnSearchPlaces(query) {
  const q = (query || '').trim();
  if (q.length < 2) return [];
  const url =
    `${WN_CONFIG.GEOCODING_URL}?name=${encodeURIComponent(q)}` +
    `&count=8&language=en&format=json`;
  const data = await wnFetchJSON(url);
  return Array.isArray(data.results) ? data.results : [];
}

/** Reverse geocode coordinates into a place label (BigDataCloud, free, keyless). */
async function wnReverseGeocode(latitude, longitude) {
  const url =
    `${WN_CONFIG.REVERSE_GEO_URL}?latitude=${encodeURIComponent(latitude)}` +
    `&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`;
  try {
    const data = await wnFetchJSON(url);
    return {
      name: data.city || data.locality || data.principalSubdivision || 'My Location',
      admin1: data.principalSubdivision || null,
      country: data.countryName || null,
      country_code: data.countryCode || null,
      latitude,
      longitude,
    };
  } catch (_) {
    /* reverse geocoding is a nicety — never block the forecast */
    return {
      name: 'My Location',
      admin1: null,
      country: null,
      country_code: null,
      latitude,
      longitude,
    };
  }
}

/**
 * Fetch full weather payload for a place:
 * current conditions + next 24 h hourly + 7-day daily + air quality.
 * All values come straight from Open-Meteo responses.
 */
async function wnFetchWeather(place) {
  const lat = Number(place.latitude).toFixed(4);
  const lon = Number(place.longitude).toFixed(4);

  const forecastUrl =
    `${WN_CONFIG.FORECAST_URL}?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,' +
    'precipitation,weather_code,cloud_cover,pressure_msl,' +
    'wind_speed_10m,wind_direction_10m,wind_gusts_10m' +
    '&hourly=temperature_2m,weather_code,precipitation_probability,visibility,uv_index' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,' +
    'precipitation_sum,precipitation_probability_max,wind_speed_10m_max' +
    '&timezone=auto&forecast_days=8';

  const airUrl =
    `${WN_CONFIG.AIR_QUALITY_URL}?latitude=${lat}&longitude=${lon}` +
    '&current=us_aqi,pm2_5,pm10&timezone=auto';

  const [forecast, air] = await Promise.all([
    wnFetchJSON(forecastUrl),
    wnFetchJSON(airUrl).catch(() => null), // AQI is a bonus — degrade gracefully
  ]);

  return wnNormalizeWeather(place, forecast, air);
}

/** Shape the raw API payload for the UI layer. */
function wnNormalizeWeather(place, fc, air) {
  const current = fc.current || {};
  const hourly = fc.hourly || {};
  const daily = fc.daily || {};

  /* Locate the hourly slot matching the current 15-min timestamp. */
  const nowStamp = String(current.time || '').slice(0, 13) + ':00';
  let idx = 0;
  const times = Array.isArray(hourly.time) ? hourly.time : [];
  for (let i = 0; i < times.length; i++) {
    if (times[i] >= nowStamp) { idx = i; break; }
    idx = i;
  }

  const grab = (arr, i) => (Array.isArray(arr) && arr[i] != null ? arr[i] : null);

  /* Next 24 hours starting at the current slot. */
  const hourlyOut = [];
  for (let h = 0; h < WN_CONFIG.HOURLY_SPAN; h++) {
    const i = idx + h;
    if (i >= times.length) break;
    hourlyOut.push({
      time: times[i],
      temp: grab(hourly.temperature_2m, i),
      code: grab(hourly.weather_code, i),
      pop: grab(hourly.precipitation_probability, i) || 0,
    });
  }

  /* Next 7 days (today first). */
  const dailyOut = [];
  const dayTimes = Array.isArray(daily.time) ? daily.time : [];
  for (let d = 0; d < Math.min(WN_CONFIG.DAILY_SPAN, dayTimes.length); d++) {
    dailyOut.push({
      date: dayTimes[d],
      code: grab(daily.weather_code, d),
      max: grab(daily.temperature_2m_max, d),
      min: grab(daily.temperature_2m_min, d),
      pop: grab(daily.precipitation_probability_max, d) || 0,
      sunrise: grab(daily.sunrise, d),
      sunset: grab(daily.sunset, d),
      precip: grab(daily.precipitation_sum, d),
    });
  }

  const aqiCurrent = (air && air.current) || {};

  return {
    place: {
      name: place.name,
      admin1: place.admin1 || null,
      country: place.country || null,
      country_code: place.country_code || null,
      latitude: fc.latitude,
      longitude: fc.longitude,
    },
    timezone: fc.timezone || 'UTC',
    utcOffsetSeconds: fc.utc_offset_seconds || 0,
    current: {
      time: current.time || null,
      temp: current.temperature_2m ?? null,
      feels: current.apparent_temperature ?? null,
      humidity: current.relative_humidity_2m ?? null,
      isDay: current.is_day === 1 || current.is_day === true,
      code: current.weather_code ?? null,
      cloud: current.cloud_cover ?? null,
      pressure: current.pressure_msl ?? null,
      wind: current.wind_speed_10m ?? null,
      gusts: current.wind_gusts_10m ?? null,
      windDir: current.wind_direction_10m ?? null,
      precipitation: current.precipitation ?? null,
      uv: grab(hourly.uv_index, idx),
      visibility: grab(hourly.visibility, idx),
      popNow: grab(hourly.precipitation_probability, idx) || 0,
    },
    sunrise: dailyOut.length ? dailyOut[0].sunrise : null,
    sunset: dailyOut.length ? dailyOut[0].sunset : null,
    hourly: hourlyOut,
    daily: dailyOut,
    air: {
      usAqi: aqiCurrent.us_aqi ?? null,
      pm25: aqiCurrent.pm2_5 ?? null,
      pm10: aqiCurrent.pm10 ?? null,
    },
    fetchedAt: Date.now(),
  };
}
