/* ============================================================
   WeatherNow — map.js
   Live weather map: Leaflet + RainViewer radar & infrared
   satellite tiles, with frame animation and layer switching.
   ============================================================ */

'use strict';

const WNMap = {
  map: null,
  baseLayer: null,
  dataLayer: null,
  frames: { radar: [], satellite: [] },
  layer: 'radar',
  frameIndex: 0,
  playTimer: null,
  playing: false,
  initialized: false,
  observer: null,
  host: 'https://tilecache.rainviewer.com',

  /* ---------------- lazy init ---------------- */
  initObserver() {
    const panel = document.getElementById('map-panel');
    if (!panel || typeof IntersectionObserver === 'undefined') {
      this.ensureInit();
      return;
    }
    this.observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        this.observer.disconnect();
        this.observer = null;
        this.ensureInit();
      }
    }, { rootMargin: '420px' });
    this.observer.observe(panel);
  },

  ensureInit() {
    if (this.initialized || typeof L === 'undefined') return;
    const el = document.getElementById('map');
    if (!el) return;
    this.initialized = true;

    const start = WNApp.data
      ? [WNApp.data.place.latitude, WNApp.data.place.longitude]
      : [WN_DEFAULT_PLACE.latitude, WN_DEFAULT_PLACE.longitude];

    this.map = L.map(el, {
      center: start,
      zoom: 5,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false, // avoid hijacking page scroll — enable on focus/click
      worldCopyJump: true,
    });
    this.map.on('click', () => { if (!this.map.scrollWheelZoom.enabled()) this.map.scrollWheelZoom.enable(); });
    this.map.on('mouseout', () => { if (this.map.scrollWheelZoom.enabled()) this.map.scrollWheelZoom.disable(); });

    this._setBase();
    this._loadFrames();

    window.addEventListener('resize', () => {
      if (this.map) this.map.invalidateSize();
    }, { passive: true });
  },

  /* ---------------- layers ---------------- */
  _setBase() {
    if (!this.map) return;
    const dark = document.documentElement.classList.contains('theme-dark');
    const url = dark
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
      : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
    if (this.baseLayer) this.map.removeLayer(this.baseLayer);
    this.baseLayer = L.tileLayer(url, {
      maxZoom: 16,
      attribution: 'Tiles &copy; Esri — radar &copy; <a href="https://www.rainviewer.com/">RainViewer</a>',
    }).addTo(this.map);
  },

  async _loadFrames() {
    const loading = document.getElementById('map-loading');
    try {
      const res = await fetch(WN_CONFIG.RAINVIEWER_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.host = data.host || this.host;
      const radar = (data.radar && [...(data.radar.past || []), ...(data.radar.nowcast || [])]) || [];
      const satellite = (data.satellite && data.satellite.infrared) || [];
      this.frames = { radar, satellite };
      if (loading) loading.classList.add('done');
      if (radar.length) {
        this._startPlay();
      } else {
        this._setTimeLabel('Radar unavailable');
      }
    } catch (_) {
      if (loading) loading.classList.add('done');
      this._setTimeLabel('Radar unavailable');
    }
  },

  _tileUrl(frame) {
    if (!frame) return null;
    if (this.layer === 'satellite') {
      return `${this.host}${frame.path}/256/{z}/{x}/{y}/0/0_0.png`;
    }
    return `${this.host}${frame.path}/256/{z}/{x}/{y}/4/1_1.png`; // color scheme 4, smooth+snow
  },

  _showFrame(index) {
    if (!this.map) return;
    const frames = this.frames[this.layer];
    if (!frames.length) return;
    this.frameIndex = ((index % frames.length) + frames.length) % frames.length;
    const frame = frames[this.frameIndex];

    if (this.dataLayer) this.map.removeLayer(this.dataLayer);
    const url = this._tileUrl(frame);
    this.dataLayer = L.tileLayer(url, {
      opacity: this.layer === 'satellite' ? 0.55 : 0.8,
      maxZoom: 18,
      zIndex: 400,
    }).addTo(this.map);

    const date = new Date(frame.time * 1000);
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const future = frame.time * 1000 > Date.now();
    this._setTimeLabel(`${this.layer === 'satellite' ? 'Clouds' : 'Radar'} ${hh}:${mm}${future ? ' (forecast)' : ''}`);
  },

  _setTimeLabel(text) {
    const el = document.getElementById('map-time');
    if (el) el.textContent = text;
  },

  /* ---------------- animation ---------------- */
  _startPlay() {
    const frames = this.frames[this.layer];
    if (!this.map || !frames.length) return;
    this._stopPlay();
    this.playing = true;
    this._setPlayIcon();
    this._showFrame(frames.length - 1);
    this.playTimer = setInterval(() => {
      const total = this.frames[this.layer].length;
      if (!total) return;
      const atEnd = this.frameIndex >= total - 1;
      if (atEnd) {
        // brief hold on the newest frame before looping
        if (this._hold) return;
        this._hold = true;
        setTimeout(() => { this._hold = false; }, 1400);
        this._showFrame(0);
      } else {
        this._showFrame(this.frameIndex + 1);
      }
    }, WN_CONFIG.MAP_FRAME_MS);
  },

  _stopPlay() {
    if (this.playTimer) { clearInterval(this.playTimer); this.playTimer = null; }
    this.playing = false;
    this._setPlayIcon();
  },

  _setPlayIcon() {
    const icon = document.getElementById('map-play-icon');
    if (!icon || typeof lucide === 'undefined') return;
    icon.setAttribute('data-lucide', this.playing ? 'pause' : 'play');
    lucide.createIcons();
  },

  togglePlay() {
    if (this.playing) this._stopPlay();
    else this._startPlay();
  },

  /* ---------------- public API ---------------- */
  setLayer(layer) {
    if (!['radar', 'satellite'].includes(layer)) return false;
    if (!this.frames[layer].length) {
      this._setTimeLabel(layer === 'satellite' ? 'Satellite unavailable' : 'Radar unavailable');
      return false;
    }
    this.layer = layer;
    if (this.playing) {
      this._startPlay();
    } else if (this.map) {
      this._showFrame(this.frames[this.layer].length - 1);
    }
    return true;
  },

  setView(lat, lon) {
    if (!this.map) return;
    this.map.setView([lat, lon], 5, { animate: true });
  },

  setTheme() {
    if (!this.map) return;
    this._setBase();
    if (this.dataLayer && this.frames[this.layer].length) {
      this._showFrame(this.frameIndex);
    }
  },

  refresh() {
    if (this.map) this._loadFrames();
  },
};
