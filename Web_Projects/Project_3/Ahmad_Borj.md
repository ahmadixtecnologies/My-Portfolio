# Ahmad Borj

Ahmad Borj is a polished, responsive, browser-only traditional astrology and numerology entertainment experience. Visitors enter a name and date of birth to receive a deterministic lucky profile with a name number, lucky number, color, day, zodiac/Burj, traditional planet and gemstone associations, direction, months, and a personality-style interpretation.

> **Important:** Ahmad Borj is for entertainment and traditional/cultural interpretation only. Its numerology and astrology-style results are not scientifically validated predictions and are not medical, legal, or financial advice.

## Run locally

No build step, server, package manager, API key, database, or backend is required. Open `index.html` directly in a modern browser, or serve the folder with any static file server.

```text
ahmad-borj/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Features

- Premium black-and-gold glassmorphism interface with responsive breakpoints for phones, tablets, and desktops.
- Deterministic name-number and lucky-number calculations implemented in plain JavaScript.
- Traditional zodiac/Burj date ranges, lucky associations, personality interpretations, and explicit disclaimers.
- LocalStorage-backed recent profiles with View and Delete actions. No personal information is sent to a server.
- Browser print / Save as PDF support with print-specific CSS.
- Web Share API support with clipboard fallback when sharing is unavailable.
- English and Urdu language switch with RTL layout for Urdu.
- Dark theme by default, optional light theme, responsive mobile navigation, FAQ accordion, keyboard-visible focus states, semantic labels, and reduced-motion support.
- Friendly handling for empty fields, invalid dates, future dates, storage errors, and unsupported share/clipboard features.

## Calculation rules

Letters use a repeating 1–9 cycle: A=1 through I=9, J=1 through R=9, and S=1 through Z=8. Spaces, numbers, punctuation, and special characters are ignored. The total is repeatedly reduced to one digit.

The lucky number is based on the name number, day, month, and the sum of the year digits. Zodiac signs use the conventional date ranges listed in the brief. All mappings are predefined and deterministic, so the same name and date always produce the same profile.

## Privacy

All calculations run locally in the browser. Recent profiles are optional and are stored only in the browser's LocalStorage. There is no tracking, external database, paid API, API key, or data upload.

## Browser support

The core app works in current Chrome, Edge, Firefox, Safari, and mobile browsers. The Web Share API and Clipboard API are progressive enhancements; the app provides a clear fallback when they are not available.
