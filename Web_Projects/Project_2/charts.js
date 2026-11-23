/* ============================================================
   WeatherNow — charts.js
   Chart.js visualisations:
     • 24 h temperature line + rain-probability bars
     • 7-day high/low temperature range
   Theme & unit aware; data always comes from the API layer.
   ============================================================ */

'use strict';

const WNCharts = {
  hourlyChart: null,
  dailyChart: null,
  hourlyData: [],   // [{label, temp(°C), pop(%)}]
  dailyData: [],    // [{label, max(°C), min(°C)}]

  setHourly(points) {
    this.hourlyData = points || [];
    this._renderHourly();
  },

  setDaily(points) {
    this.dailyData = points || [];
    this._renderDaily();
  },

  refresh() {
    this._renderHourly();
    this._renderDaily();
  },

  destroyAll() {
    if (this.hourlyChart) { this.hourlyChart.destroy(); this.hourlyChart = null; }
    if (this.dailyChart) { this.dailyChart.destroy(); this.dailyChart = null; }
  },

  /* ---------- helpers ---------- */
  _isImperial() { return WNStore.getUnit() === 'imperial'; },

  _t(celsius) {
    if (celsius == null) return null;
    return this._isImperial() ? celsius * 9 / 5 + 32 : celsius;
  },

  _fmtT(celsius) {
    if (celsius == null) return '—';
    return `${Math.round(this._t(celsius))}°`;
  },

  _colors() {
    const css = getComputedStyle(document.documentElement);
    const read = (name) => css.getPropertyValue(name).trim();
    return {
      text2: read('--text-2'),
      text3: read('--text-3'),
      grid: read('--chart-grid'),
      temp: read('--chart-temp'),
      pop: read('--chart-pop'),
      min: read('--chart-min'),
      tooltipBg: read('--dropdown-bg') || 'rgba(15,23,42,0.92)',
      tooltipText: read('--text-1'),
    };
  },

  _baseOptions(colors) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.tooltipBg,
          titleColor: colors.tooltipText,
          bodyColor: colors.tooltipText,
          borderColor: colors.grid,
          borderWidth: 1,
          padding: 10,
          cornerRadius: 10,
          titleFont: { weight: '600' },
        },
      },
    };
  },

  /* ---------- hourly chart ---------- */
  _renderHourly() {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById('hourly-chart');
    if (!canvas) return;
    if (this.hourlyChart) { this.hourlyChart.destroy(); this.hourlyChart = null; }

    const colors = this._colors();
    const labels = this.hourlyData.map((p) => p.label);
    const temps = this.hourlyData.map((p) => this._t(p.temp));
    const pops = this.hourlyData.map((p) => p.pop);
    const unit = this._isImperial() ? '°F' : '°C';

    this.hourlyChart = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'line',
            label: 'Temperature',
            data: temps,
            yAxisID: 'y',
            borderColor: colors.temp,
            borderWidth: 2.5,
            tension: 0.42,
            pointRadius: 2.5,
            pointHoverRadius: 6,
            pointBackgroundColor: colors.temp,
            fill: true,
            backgroundColor: (context) => {
              const { ctx, chartArea } = context.chart;
              if (!chartArea) return 'transparent';
              const grad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              grad.addColorStop(0, this._rgba(colors.temp, 0.28));
              grad.addColorStop(1, this._rgba(colors.temp, 0));
              return grad;
            },
          },
          {
            type: 'bar',
            label: 'Rain chance',
            data: pops,
            yAxisID: 'y1',
            backgroundColor: colors.pop,
            hoverBackgroundColor: this._rgba('#38bdf8', 0.55),
            borderRadius: 4,
            barPercentage: 0.55,
            categoryPercentage: 0.9,
          },
        ],
      },
      options: {
        ...this._baseOptions(colors),
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: colors.text3, maxRotation: 0, autoSkip: true, maxTicksLimit: 12, font: { size: 11 } },
          },
          y: {
            position: 'left',
            grid: { color: colors.grid },
            border: { display: false, dash: [4, 4] },
            ticks: {
              color: colors.text2,
              font: { size: 11 },
              callback: (value) => `${Math.round(value)}°`,
            },
          },
          y1: {
            position: 'right',
            min: 0,
            max: 100,
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: colors.text3,
              font: { size: 10 },
              stepSize: 50,
              callback: (value) => `${value}%`,
            },
          },
        },
        plugins: {
          ...this._baseOptions(colors).plugins,
          tooltip: {
            ...this._baseOptions(colors).plugins.tooltip,
            callbacks: {
              label: (ctx) => ctx.dataset.label === 'Temperature'
                ? ` Temperature: ${Math.round(ctx.parsed.y)}${unit}`
                : ` Rain chance: ${ctx.parsed.y}%`,
            },
          },
        },
      },
    });
  },

  /* ---------- daily chart ---------- */
  _renderDaily() {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById('daily-chart');
    if (!canvas) return;
    if (this.dailyChart) { this.dailyChart.destroy(); this.dailyChart = null; }

    const colors = this._colors();
    const labels = this.dailyData.map((d) => d.label);
    const max = this.dailyData.map((d) => this._t(d.max));
    const min = this.dailyData.map((d) => this._t(d.min));
    const unit = this._isImperial() ? '°F' : '°C';

    this.dailyChart = new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'High',
            data: max,
            borderColor: colors.temp,
            pointBackgroundColor: colors.temp,
            borderWidth: 2.5,
            tension: 0.35,
            pointRadius: 3,
            pointHoverRadius: 6,
            fill: '-1',
            backgroundColor: (context) => {
              const { ctx, chartArea } = context.chart;
              if (!chartArea) return 'transparent';
              const grad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              grad.addColorStop(0, this._rgba(colors.temp, 0.22));
              grad.addColorStop(1, this._rgba(colors.min, 0.12));
              return grad;
            },
          },
          {
            label: 'Low',
            data: min,
            borderColor: colors.min,
            pointBackgroundColor: colors.min,
            borderWidth: 2.5,
            tension: 0.35,
            pointRadius: 3,
            pointHoverRadius: 6,
          },
        ],
      },
      options: {
        ...this._baseOptions(colors),
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: colors.text3, font: { size: 11 } },
          },
          y: {
            grid: { color: colors.grid },
            border: { display: false, dash: [4, 4] },
            ticks: { color: colors.text2, font: { size: 11 }, callback: (v) => `${Math.round(v)}°` },
          },
        },
        plugins: {
          ...this._baseOptions(colors).plugins,
          tooltip: {
            ...this._baseOptions(colors).plugins.tooltip,
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${Math.round(ctx.parsed.y)}${unit}`,
            },
          },
        },
      },
    });
  },

  /* ---------- utils ---------- */
  _rgba(hex, alpha) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
    if (!m) return hex;
    return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
  },
};
