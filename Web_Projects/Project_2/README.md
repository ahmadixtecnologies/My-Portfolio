# WeatherNow — Live Weather Forecast Website

A complete, production-quality live weather website built with **pure HTML5, CSS3 and vanilla JavaScript** — no framework code, no API keys required. Glassmorphism UI, weather-driven animated backgrounds, live radar map, Chart.js graphs and real data from Open-Meteo.

## Features

| Area | What you get |
| --- | --- |
| **Current weather** | Live temperature (°C / °F), feels-like, condition with animated icon, live local date & clock, sunrise / sunset, wind speed + compass direction + gusts, humidity, pressure, visibility, UV index, cloud cover, chance of rain, precipitation total, US Air Quality Index + PM2.5 |
| **Hourly forecast** | Next 24 hours: icon, temperature, rain probability per hour + combined temperature / rain-probability chart |
| **7-day forecast** | Weekday rows with min/max temperature range bars, condition, rain probability, per-day sunrise & sunset + high/low chart |
| **Live map** | Leaflet map with RainViewer precipitation radar & infrared satellite, animated timeline with play/pause |
| **Search** | City / region / country search with live suggestions, keyboard navigation (↑ ↓ Enter Esc), recent-search history |
| **Location** | One-click geolocation with reverse geocoding; automatic attempt on first visit (with permission) |
| **Personalization** | Favorite cities bar, °C ↔ °F switch, light / dark mode (remembers your choice, follows system on first visit) |
| **Design** | Premium glassmorphism cards, dynamic gradient backgrounds per weather condition (day/night aware), animated rain, snow, stars, drifting clouds and lightning, fully responsive from 320 px to 4K |
| **Engineering** | Zero fake data — every value comes from the API; timeout + offline + error handling with retry toasts; 10-minute silent auto-refresh; reduced-motion support; lazy map loading; debounced search |

## Tech stack

- **HTML5 / CSS3 / JavaScript (ES2020, no build step)**
- [Open-Meteo](https://open-meteo.com/) — geocoding, forecast & air quality APIs (free, no key)
- [RainViewer](https://www.rainviewer.com/) — public radar / satellite tiles (free, no key)
- [BigDataCloud](https://www.bigdatacloud.com/) — keyless reverse geocoding
- [Chart.js 4](https://www.chartjs.org/) · [Lucide icons](https://lucide.dev/) · [Leaflet 1.9](https://leafletjs.com/) — via CDN

## Project structure

```
public/                  ← the complete standalone site (deploy this folder)
├── index.html           ← markup: topbar, hero, metrics, hourly, 7-day, map
├── css/
│   ├── styles.css       ← design system, glassmorphism, components
│   ├── animations.css   ← keyframes, weather-icon scenes, motion
│   └── responsive.css   ← breakpoints 1024 / 860 / 640 / 420 px
└── js/
    ├── config.js        ← endpoints, timeouts, limits, storage keys
    ├── weather-codes.js ← WMO code → label / icon / scene + UV & AQI bands
    ├── state.js         ← localStorage: units, theme, history, favorites
    ├── api.js           ← fetch layer + response normalization
    ├── charts.js        ← Chart.js hourly & 7-day charts
    ├── background.js    ← dynamic gradients + canvas particle weather
    ├── map.js           ← Leaflet + RainViewer radar timeline
    ├── ui.js            ← rendering, formatting, toasts, dropdown, clock
    └── main.js          ← bootstrap, event wiring, refresh & location flows
```

## Run locally

### Option A — with the included Next.js shell

```bash
bun install        # or npm install
bun run dev        # or npm run dev
# open http://localhost:3000  →  serves public/index.html at "/"
```

### Option B — any static server (the site itself has zero dependencies)

```bash
cd public
python3 -m http.server 8080        # or: npx serve .
# open http://localhost:8080
```

## Deployment

The site is 100 % static. Deploy the **`public/` folder** to any host:

- **GitHub Pages** — push `public/` contents to a repo, enable Pages.
- **Netlify / Cloudflare Pages** — drag-and-drop the folder, or set build command `echo` with publish directory `public`.
- **Vercel** — `vercel deploy` from the project root (the Next.js shell works as-is) or upload `public/` as a static project.
- **Nginx / Apache** — copy `public/` contents into the web root.

No environment variables or API keys are needed anywhere.

## Browser support

Latest Chrome, Edge, Firefox and Safari (desktop & iOS / Android). Uses `backdrop-filter` (with `-webkit-` prefix), CSS custom properties, `IntersectionObserver`, `AbortController` and `Intl.DateTimeFormat` — all baseline-supported. Layout is fully responsive; reduced-motion preferences are respected.

## Performance notes

- Preconnect hints to all data hosts; fonts and libraries served from jsDelivr CDN.
- Search requests debounced (320 ms) with a 12 s request timeout.
- The map (heaviest component) initializes lazily when scrolled near.
- Canvas particles capped at 1.5× DPR; animations pause in hidden tabs.
- All data conversions happen client-side, so °C ↔ °F switching never re-fetches.

## Troubleshooting

- **Location button** — allow the browser permission prompt; if denied, use search instead.
- **Air quality shows “Not available”** — Open-Meteo has no ground-station coverage for that area (open ocean, some rural regions).
- **“Satellite unavailable”** — RainViewer occasionally serves no infrared frames; radar keeps working and the switch reverts safely.
- **Clearing saved data** — preferences live under `localStorage` keys prefixed `wn.` (unit, theme, history, favorites, last city).
