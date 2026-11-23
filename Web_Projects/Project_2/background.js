/* ============================================================
   WeatherNow — background.js
   Weather-driven dynamic background:
     • crossfading scene gradients (day / night per condition)
     • canvas particle system: rain, drizzle, snow, stars
     • drifting cloud blobs + sun / moon glow (CSS layers)
     • lightning flashes for thunderstorms
   Respects prefers-reduced-motion.
   ============================================================ */

'use strict';

const WNBackground = {
  canvas: null,
  ctx: null,
  dpr: 1,
  rafId: null,
  particles: [],
  mode: null,          // 'rain' | 'snow' | 'stars' | null
  intensity: 0,
  night: false,
  lightningTimer: null,
  frontIsBack: false,  // which gradient layer is currently visible
  reducedMotion: false,

  GRADIENTS: {
    'clear-day':      'linear-gradient(168deg, #1d78c2 0%, #3fa3e0 42%, #9bd7f5 100%)',
    'clear-night':    'linear-gradient(168deg, #050b1f 0%, #0d1e45 55%, #1c3d6e 100%)',
    'clouds-day':     'linear-gradient(168deg, #54718e 0%, #8fb0c9 55%, #c9d9e6 100%)',
    'clouds-night':   'linear-gradient(168deg, #131a26 0%, #2a3a4d 60%, #43566b 100%)',
    'fog-day':        'linear-gradient(168deg, #7f91a1 0%, #a7b4bf 55%, #cdd6dc 100%)',
    'fog-night':      'linear-gradient(168deg, #1a2129 0%, #333e49 60%, #4e5a66 100%)',
    'drizzle-day':    'linear-gradient(168deg, #46647f 0%, #6d8ca6 55%, #9db8cb 100%)',
    'drizzle-night':  'linear-gradient(168deg, #0e1826 0%, #233650 60%, #3c5a7a 100%)',
    'rain-day':       'linear-gradient(168deg, #37536e 0%, #557591 55%, #7f9db4 100%)',
    'rain-night':     'linear-gradient(168deg, #0b1420 0%, #1d2f42 60%, #33506b 100%)',
    'heavyrain-day':  'linear-gradient(168deg, #2b4257 0%, #46627d 55%, #6c89a3 100%)',
    'heavyrain-night':'linear-gradient(168deg, #080f18 0%, #16263a 60%, #274058 100%)',
    'snow-day':       'linear-gradient(168deg, #7f9ab3 0%, #a9bfd1 55%, #dbe7ef 100%)',
    'snow-night':     'linear-gradient(168deg, #18202e 0%, #2e4056 60%, #4b637c 100%)',
    'storm-day':      'linear-gradient(168deg, #232b3d 0%, #3a4763 55%, #5a6a8c 100%)',
    'storm-night':    'linear-gradient(168deg, #070a14 0%, #141b2e 55%, #2a3552 100%)',
  },

  /* ---------------------------------------------------------------- */
  init() {
    this.canvas = document.getElementById('fx-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.reducedMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this._resize();
    window.addEventListener('resize', () => this._resize(), { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._stopLoop();
      else if (this.mode && !this.reducedMotion) this._startLoop();
    });
  },

  /* ---------------------------------------------------------------- */
  set(scene, isDay) {
    this.night = !isDay;
    const key = `${scene}-${isDay ? 'day' : 'night'}`;
    const gradient = this.GRADIENTS[key] || this.GRADIENTS['clouds-day'];

    this._applyGradient(gradient);
    this._applyGlow(scene, isDay);
    this._applyClouds(scene, isDay);
    this._applyParticles(scene, isDay);
    this._applyLightning(scene);
  },

  /* ---------- gradient crossfade ---------- */
  _applyGradient(gradient) {
    const back = document.getElementById('bg-back');
    const front = document.getElementById('bg-front');
    if (!back || !front) return;

    const incoming = this.frontIsBack ? back : front;
    const outgoing = this.frontIsBack ? front : back;

    incoming.style.background = gradient;
    incoming.classList.add('on');
    outgoing.classList.remove('on');
    this.frontIsBack = !this.frontIsBack;
  },

  /* ---------- sun / moon glow ---------- */
  _applyGlow(scene, isDay) {
    const glow = document.getElementById('bg-glow');
    if (!glow) return;
    glow.classList.remove('g-moon', 'g-soft');
    glow.classList.remove('on');

    if (scene === 'clear') {
      if (isDay) glow.classList.add('on');       // warm sun glow
      else { glow.classList.add('g-moon'); glow.classList.add('on'); }
    } else if (['clouds', 'fog', 'snow'].includes(scene)) {
      glow.classList.add('g-soft');
      glow.classList.add('on');
    }
  },

  /* ---------- drifting cloud blobs ---------- */
  _applyClouds(scene, isDay) {
    const wrap = document.getElementById('bg-clouds');
    if (!wrap) return;
    const show = ['clouds', 'fog', 'drizzle', 'rain', 'heavyrain', 'snow', 'storm'].includes(scene);
    wrap.classList.toggle('on', show);
    wrap.style.opacity = '';
    if (show) {
      const opacityByScene = {
        clouds: 0.9, fog: 0.8, drizzle: 0.75, rain: 0.8, heavyrain: 0.9, snow: 0.7, storm: 0.95,
      };
      wrap.style.opacity = String(opacityByScene[scene] || 0.8);
      /* darker blobs at night */
      wrap.style.filter = isDay ? 'none' : 'brightness(0.55)';
    }
  },

  /* ---------- particle system ---------- */
  _applyParticles(scene, isDay) {
    const previous = this.mode;
    if (['drizzle', 'rain', 'heavyrain', 'storm'].includes(scene)) {
      this.mode = 'rain';
      this.intensity = { drizzle: 0.35, rain: 0.8, heavyrain: 1.25, storm: 1.6 }[scene];
    } else if (scene === 'snow') {
      this.mode = 'snow';
      this.intensity = 1;
    } else if (scene === 'clear' && !isDay) {
      this.mode = 'stars';
      this.intensity = 1;
    } else {
      this.mode = null;
      this.intensity = 0;
    }

    this.particles = [];

    if (this.mode && previous !== this.mode && !this.reducedMotion) {
      this._spawn();
      this._startLoop();
    } else if (!this.mode) {
      this._stopLoop();
    } else if (this.mode === previous && !this.reducedMotion) {
      this._spawn(); // re-seed for new intensity
    }
  },

  _spawn() {
    const w = this.canvas ? this.canvas.width / this.dpr : window.innerWidth;
    const count = Math.round(
      (this.mode === 'rain' ? 150 : this.mode === 'snow' ? 90 : 130) * this.intensity
    );
    for (let i = 0; i < count; i++) {
      if (this.mode === 'rain') {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * window.innerHeight,
          len: 9 + Math.random() * 15,
          speed: 9 + Math.random() * 8 * Math.max(this.intensity, 0.5),
          drift: 1.1 + Math.random() * 0.7,
        });
      } else if (this.mode === 'snow') {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * window.innerHeight,
          r: 1 + Math.random() * 2.6,
          speed: 0.7 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          amp: 14 + Math.random() * 22,
        });
      } else if (this.mode === 'stars') {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * window.innerHeight * 0.75,
          r: 0.5 + Math.random() * 1.3,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 1.2,
        });
      }
    }
  },

  _startLoop() {
    if (this.rafId || !this.ctx) return;
    const tick = () => {
      this._draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  },

  _stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  },

  _resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5); // cap for performance
    this.canvas.width = Math.round(window.innerWidth * this.dpr);
    this.canvas.height = Math.round(window.innerHeight * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.mode) this._spawn();
  },

  _draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    const t = performance.now() / 1000;

    if (this.mode === 'rain') {
      ctx.strokeStyle = this.night ? 'rgba(190, 215, 245, 0.34)' : 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const p of this.particles) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.drift * 1.6, p.y + p.len);
      }
      ctx.stroke();
      for (const p of this.particles) {
        p.y += p.speed;
        p.x -= p.drift;
        if (p.y > h + 24) { p.y = -20; p.x = Math.random() * (w + 60); }
        if (p.x < -20) p.x = w + 20;
      }
    } else if (this.mode === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (const p of this.particles) {
        const x = p.x + Math.sin(t * 0.9 + p.phase) * p.amp * 0.4;
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t + p.phase);
        ctx.beginPath();
        ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        p.y += p.speed;
        if (p.y > h + 8) { p.y = -8; p.x = Math.random() * w; }
      }
      ctx.globalAlpha = 1;
    } else if (this.mode === 'stars') {
      for (const p of this.particles) {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * p.speed + p.phase));
        ctx.globalAlpha = twinkle * 0.9;
        ctx.fillStyle = '#dce8ff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  },

  /* ---------- lightning ---------- */
  _applyLightning(scene) {
    const el = document.getElementById('lightning');
    if (!el) return;
    if (this.lightningTimer) { clearInterval(this.lightningTimer); this.lightningTimer = null; }
    if (scene !== 'storm' || this.reducedMotion) return;

    const strike = () => {
      el.classList.remove('flash');
      void el.offsetWidth; // restart animation
      el.classList.add('flash');
    };
    this.lightningTimer = setInterval(() => {
      if (Math.random() < 0.45) {
        strike();
        if (Math.random() < 0.5) setTimeout(strike, 320);
      }
    }, 4200);
    setTimeout(strike, 1200);
  },
};
