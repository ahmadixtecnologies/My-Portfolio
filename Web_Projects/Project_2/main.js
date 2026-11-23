/* ============================================================
   WeatherNow — main.js
   Application bootstrap: wiring, navigation flows, refresh
   cycle, geolocation, search, favorites, theme & units.
   ============================================================ */

'use strict';

const WNApp = {
  data: null,      // last successful weather payload
  place: null,     // place currently displayed
  loadingFlag: false,
};

/* ----------------------------------------------------------------
   Load & render a place
   ---------------------------------------------------------------- */
async function loadPlace(place, options = {}) {
  const { silent = false, remember = true } = options;
  if (!place || typeof place.latitude !== 'number') return;

  WNApp.place = place;
  if (!silent) WNUI.loading(true);

  try {
    const data = await wnFetchWeather(place);
    WNApp.data = data;

    WNUI.renderWeather(data);
    WNBackground.set(wnDescribe(data.current.code, data.current.isDay).scene, data.current.isDay);
    WNMap.setView(data.place.latitude, data.place.longitude);
    if (remember) {
      WNStore.pushHistory(data.place);
      WNStore.setLastPlace(data.place);
    }
  } catch (err) {
    const message = err instanceof WNApiError ? err.message : 'Could not load weather data. Please try again.';
    WNUI.toast(message, 'error', {
      action: { label: 'Retry', onClick: () => loadPlace(place) },
    });
    if (!WNApp.data) {
      document.getElementById('place-name').textContent = 'Weather unavailable';
      document.getElementById('condition-label').textContent = '—';
    }
  } finally {
    if (!silent) WNUI.loading(false);
  }
}

/* ----------------------------------------------------------------
   Geolocation
   ---------------------------------------------------------------- */
function geolocate() {
  if (!('geolocation' in navigator)) {
    WNUI.toast('Geolocation is not supported by this browser.', 'warning');
    return;
  }
  WNUI.loading(true);
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const place = await wnReverseGeocode(position.coords.latitude, position.coords.longitude);
      WNUI.loading(false);
      WNUI.toast(`Location detected: ${place.name}`, 'success');
      loadPlace(place);
    },
    (error) => {
      WNUI.loading(false);
      const messages = {
        1: 'Location permission denied. Search for a city instead.',
        2: 'Location unavailable right now.',
        3: 'Location request timed out.',
      };
      WNUI.toast(messages[error.code] || 'Could not detect your location.', 'warning');
    },
    { timeout: 9000, maximumAge: 5 * 60 * 1000 },
  );
}

/* ----------------------------------------------------------------
   Search
   ---------------------------------------------------------------- */
const searchInput = () => document.getElementById('search-input');

async function runSearch(query) {
  const q = query.trim();
  if (q.length < 2) return;
  try {
    const results = await wnSearchPlaces(q);
    if (results.length === 0) {
      WNUI.messageDropdown(`No places match “${q}”. Try a nearby larger city.`, 'empty');
    } else {
      WNUI.openDropdown('results', results, (place) => {
        WNUI.closeDropdown();
        if (searchInput()) searchInput().value = place.name;
        loadPlace(place);
      });
    }
  } catch (err) {
    WNUI.messageDropdown('Search failed. Check your connection.', 'empty');
  }
}

const debouncedSearch = WNUI.debounce(runSearch, WN_CONFIG.SEARCH_DEBOUNCE_MS);

function showHistoryDropdown() {
  const history = WNStore.getHistory();
  if (!history.length) return;
  WNUI.openDropdown('history', history, (place) => {
    WNUI.closeDropdown();
    if (searchInput()) searchInput().value = place.name;
    loadPlace(place);
  });
}

function wireSearch() {
  const input = searchInput();
  const clearBtn = document.getElementById('search-clear');
  if (!input) return;

  input.addEventListener('input', () => {
    if (clearBtn) clearBtn.hidden = input.value.length === 0;
    const q = input.value.trim();
    if (q.length < 2) {
      WNUI.closeDropdown();
      return;
    }
    debouncedSearch(q);
  });

  input.addEventListener('focus', () => {
    if (input.value.trim().length === 0) showHistoryDropdown();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      WNUI.moveActive(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      WNUI.moveActive(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (WNUI.pickActive()) return;
      runSearch(input.value); // enter without selection → search directly
    } else if (event.key === 'Escape') {
      WNUI.closeDropdown();
      input.blur();
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      clearBtn.hidden = true;
      WNUI.closeDropdown();
      input.focus();
    });
  }

  document.addEventListener('click', (event) => {
    const search = document.getElementById('search');
    if (search && !search.contains(event.target)) WNUI.closeDropdown();
  });

  /* "/" focuses search from anywhere */
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement !== input && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      event.preventDefault();
      input.focus();
    }
  });
}

/* ----------------------------------------------------------------
   Favorites
   ---------------------------------------------------------------- */
function wireFavorites() {
  document.getElementById('favorite-btn').addEventListener('click', () => {
    if (!WNApp.data) return;
    const nowFavorite = WNStore.toggleFavorite(WNApp.data.place);
    WNUI.popFavoriteBtn();
    WNUI.renderFavoriteBtn(WNApp.data.place);
    refreshFavoritesBar();
    WNUI.toast(
      nowFavorite ? `${WNApp.data.place.name} added to favorites.` : `${WNApp.data.place.name} removed from favorites.`,
      'success',
    );
  });
}

function refreshFavoritesBar() {
  WNUI.renderFavorites(
    (place) => loadPlace(place),
    (place) => {
      WNStore.toggleFavorite(place);
      refreshFavoritesBar();
      if (WNApp.data) WNUI.renderFavoriteBtn(WNApp.data.place);
    },
  );
}

/* ----------------------------------------------------------------
   Toolbar wiring
   ---------------------------------------------------------------- */
function wireToolbar() {
  /* geolocate */
  document.getElementById('geolocate-btn').addEventListener('click', geolocate);

  /* units */
  const applyUnit = (unit) => {
    WNStore.setUnit(unit);
    WNUI.applyUnitButtons(unit);
    if (WNApp.data) {
      WNUI.renderWeather(WNApp.data);
      WNCharts.refresh();
    }
  };
  document.getElementById('unit-c').addEventListener('click', () => applyUnit('metric'));
  document.getElementById('unit-f').addEventListener('click', () => applyUnit('imperial'));

  /* theme */
  document.getElementById('theme-btn').addEventListener('click', () => {
    const next = document.documentElement.classList.contains('theme-dark') ? 'light' : 'dark';
    WNStore.setTheme(next);
    WNUI.applyTheme(next);
    WNCharts.refresh();
    WNMap.setTheme();
  });

  /* refresh */
  document.getElementById('refresh-btn').addEventListener('click', () => {
    if (!WNApp.place) return;
    loadPlace(WNApp.place);
  });
}

/* ----------------------------------------------------------------
   Map controls
   ---------------------------------------------------------------- */
function wireMap() {
  document.querySelectorAll('.map-layer-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const switched = WNMap.setLayer(btn.dataset.layer);
      if (!switched) {
        WNUI.toast(
          `${btn.dataset.layer === 'satellite' ? 'Satellite imagery' : 'Radar'} is not available from the weather service right now.`,
          'warning',
        );
        return;
      }
      document.querySelectorAll('.map-layer-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  });

  document.getElementById('map-play').addEventListener('click', () => WNMap.togglePlay());
}

/* ----------------------------------------------------------------
   Boot
   ---------------------------------------------------------------- */
async function init() {
  /* preferences */
  WNUI.applyTheme(WNStore.getTheme());
  WNUI.applyUnitButtons(WNStore.getUnit());

  /* modules */
  WNBackground.init();
  WNMap.initObserver();

  /* wiring */
  wireSearch();
  wireToolbar();
  wireMap();
  refreshFavoritesBar();
  wireFavorites();
  WNUI.icons();

  /* auto refresh while visible */
  setInterval(() => {
    if (!document.hidden && WNApp.place && !WNApp.loadingFlag) {
      loadPlace(WNApp.place, { silent: true, remember: false });
    }
  }, WN_CONFIG.AUTO_REFRESH_MS);

  /* connectivity feedback */
  window.addEventListener('offline', () => WNUI.toast('You are offline — weather data may be stale.', 'warning'));
  window.addEventListener('online', () => {
    WNUI.toast('Back online — refreshing weather.', 'success');
    if (WNApp.place) loadPlace(WNApp.place, { silent: true, remember: false });
  });

  /* initial place: last viewed → geolocation → default city */
  const last = WNStore.getLastPlace();
  if (last) {
    loadPlace(last);
  } else if ('geolocation' in navigator) {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const place = await wnReverseGeocode(position.coords.latitude, position.coords.longitude);
        loadPlace(place);
      },
      () => {
        WNUI.toast('Allow location access for your local weather — showing New York meanwhile.', 'info');
        loadPlace(WN_DEFAULT_PLACE);
      },
      { timeout: 7000, maximumAge: 10 * 60 * 1000 },
    );
  } else {
    loadPlace(WN_DEFAULT_PLACE);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
