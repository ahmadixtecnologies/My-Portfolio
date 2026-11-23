/* ============================================================
   WeatherNow — weather-codes.js
   WMO weather interpretation codes → labels, icons, scenes.
   Also: compass directions, UV bands, AQI bands.
   ============================================================ */

'use strict';

/**
 * WMO codes used by Open-Meteo.
 * label  — human readable condition
 * day    — lucide icon for daytime
 * night  — lucide icon for night time
 * scene  — background/animation scene key (clear|clouds|fog|drizzle|rain|heavyrain|snow|storm)
 */
const WN_CODES = {
  0:  { label: 'Clear sky',        day: 'sun',              night: 'moon',            scene: 'clear' },
  1:  { label: 'Mainly clear',     day: 'sun',              night: 'moon',            scene: 'clear' },
  2:  { label: 'Partly cloudy',    day: 'cloud-sun',        night: 'cloud-moon',      scene: 'clouds' },
  3:  { label: 'Overcast',         day: 'cloud',            night: 'cloud',           scene: 'clouds' },
  45: { label: 'Fog',              day: 'cloud-fog',        night: 'cloud-fog',       scene: 'fog' },
  48: { label: 'Rime fog',         day: 'cloud-fog',        night: 'cloud-fog',       scene: 'fog' },
  51: { label: 'Light drizzle',    day: 'cloud-drizzle',    night: 'cloud-drizzle',   scene: 'drizzle' },
  53: { label: 'Drizzle',          day: 'cloud-drizzle',    night: 'cloud-drizzle',   scene: 'drizzle' },
  55: { label: 'Heavy drizzle',    day: 'cloud-drizzle',    night: 'cloud-drizzle',   scene: 'drizzle' },
  56: { label: 'Freezing drizzle', day: 'cloud-drizzle',    night: 'cloud-drizzle',   scene: 'drizzle' },
  57: { label: 'Freezing drizzle', day: 'cloud-drizzle',    night: 'cloud-drizzle',   scene: 'drizzle' },
  61: { label: 'Light rain',       day: 'cloud-rain',       night: 'cloud-rain',      scene: 'rain' },
  63: { label: 'Moderate rain',    day: 'cloud-rain',       night: 'cloud-rain',      scene: 'rain' },
  65: { label: 'Heavy rain',       day: 'cloud-rain',       night: 'cloud-rain',      scene: 'heavyrain' },
  66: { label: 'Freezing rain',    day: 'cloud-rain',       night: 'cloud-rain',      scene: 'rain' },
  67: { label: 'Freezing rain',    day: 'cloud-rain',       night: 'cloud-rain',      scene: 'heavyrain' },
  71: { label: 'Light snow',       day: 'cloud-snow',       night: 'cloud-snow',      scene: 'snow' },
  73: { label: 'Moderate snow',    day: 'cloud-snow',       night: 'cloud-snow',      scene: 'snow' },
  75: { label: 'Heavy snow',       day: 'cloud-snow',       night: 'cloud-snow',      scene: 'snow' },
  77: { label: 'Snow grains',      day: 'snowflake',        night: 'snowflake',       scene: 'snow' },
  80: { label: 'Light showers',    day: 'cloud-rain',       night: 'cloud-rain',      scene: 'rain' },
  81: { label: 'Rain showers',     day: 'cloud-rain-wind',  night: 'cloud-rain-wind', scene: 'rain' },
  82: { label: 'Violent showers',  day: 'cloud-rain-wind',  night: 'cloud-rain-wind', scene: 'heavyrain' },
  85: { label: 'Snow showers',     day: 'cloud-snow',       night: 'cloud-snow',      scene: 'snow' },
  86: { label: 'Heavy snow showers', day: 'cloud-snow',     night: 'cloud-snow',      scene: 'snow' },
  95: { label: 'Thunderstorm',     day: 'cloud-lightning',  night: 'cloud-lightning', scene: 'storm' },
  96: { label: 'Storm with hail',  day: 'cloud-hail',       night: 'cloud-hail',      scene: 'storm' },
  99: { label: 'Storm with hail',  day: 'cloud-hail',       night: 'cloud-hail',      scene: 'storm' },
};

const WN_FALLBACK_CODE = { label: 'Unknown', day: 'cloud', night: 'cloud', scene: 'clouds' };

/** Resolve a weather code into display info. */
function wnDescribe(code, isDay) {
  const entry = WN_CODES[code] || WN_FALLBACK_CODE;
  return {
    label: entry.label,
    icon: isDay ? entry.day : entry.night,
    scene: entry.scene,
  };
}

/** 16-point compass direction from degrees. */
function wnCompass(deg) {
  if (deg == null || Number.isNaN(deg)) return '—';
  const points = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return points[Math.round((deg % 360) / 22.5) % 16];
}

/** UV index band. */
function wnUvBand(uv) {
  if (uv == null) return { label: 'N/A', color: '#94a3b8' };
  if (uv < 3)  return { label: 'Low',             color: '#4ade80' };
  if (uv < 6)  return { label: 'Moderate',        color: '#facc15' };
  if (uv < 8)  return { label: 'High',            color: '#f97316' };
  if (uv < 11) return { label: 'Very high',       color: '#ef4444' };
  return { label: 'Extreme', color: '#a855f7' };
}

/** US AQI band (Open-Meteo us_aqi). */
function wnAqiBand(aqi) {
  if (aqi == null) return { label: 'N/A', color: '#94a3b8' };
  if (aqi <= 50)  return { label: 'Good',                    color: '#4ade80' };
  if (aqi <= 100) return { label: 'Moderate',                color: '#facc15' };
  if (aqi <= 150) return { label: 'Unhealthy for sensitive', color: '#f97316' };
  if (aqi <= 200) return { label: 'Unhealthy',               color: '#ef4444' };
  if (aqi <= 300) return { label: 'Very unhealthy',          color: '#a855f7' };
  return { label: 'Hazardous', color: '#7f1d1d' };
}

/** Visibility comfort note. */
function wnVisibilityNote(km) {
  if (km == null) return '—';
  if (km >= 20) return 'Crystal clear';
  if (km >= 10) return 'Clear view';
  if (km >= 4)  return 'Moderate haze';
  return 'Poor visibility';
}

/** Humidity comfort note. */
function wnHumidityNote(h) {
  if (h == null) return '—';
  if (h < 30) return 'Dry air';
  if (h < 60) return 'Comfortable';
  if (h < 80) return 'Slightly humid';
  return 'Very humid';
}

/** Pressure tendency note (hPa around sea level). */
function wnPressureNote(hpa) {
  if (hpa == null) return '—';
  if (hpa >= 1020) return 'High · settled';
  if (hpa >= 1000) return 'Normal range';
  return 'Low · unsettled';
}
