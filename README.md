
<div align="center">

# Skyline 3D — Live Weather Dashboard

**A responsive, security-hardened weather dashboard that fetches live temperature, conditions, and a 5-day forecast from the Open-Meteo API — paired with a continuous auto-cycling 3D photo background, canvas weather particles, and a spinning photo cube.**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-222222?style=for-the-badge&logo=GitHub%20Pages&logoColor=white)](https://pages.github.com/)

[![Live Demo](https://img.shields.io/badge/Live_Demo-22d3ee?style=for-the-badge)](https://pradheepa73.github.io/Interncircle-04-Weather-Dashboard/)
[![Open-Meteo](https://img.shields.io/badge/API-Open--Meteo-8b5cf6?style=for-the-badge)](https://open-meteo.com/)
[![License](https://img.shields.io/badge/License-MIT-34d399?style=for-the-badge)](LICENSE)
[![Accessibility](https://img.shields.io/badge/WCAG-AA_Compliant-22d3ee?style=for-the-badge)](https://www.w3.org/WAI/WCAG2AA-Conformance)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Live Demo](#live-demo)
- [Features](#features)
- [API & Weather Code Reference](#api--weather-code-reference)
- [3D Background System](#3d-background-system)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [How It Works](#how-it-works)
- [Design Decisions](#design-decisions)
- [Error Handling & Security](#error-handling--security)
- [Accessibility](#accessibility)
- [Browser Support](#browser-support)
- [Roadmap](#roadmap)
- [Author](#author)
- [License](#license)

---

## Overview

**Skyline 3D** is an interactive live weather dashboard built as **InternCircle Fullstack Web Development — Project 04**.

Search any city and the app resolves coordinates via Open-Meteo Geocoding, fetches live current conditions and a 5-day forecast, and renders them into 3D-tilted glass cards. Behind the interface, a layered 3D photo background continuously cycles through four local weather scenes every 4.5 seconds and snaps to match the searched city's live weather condition.

Everything runs in the browser with **vanilla HTML5, CSS3, and JavaScript** — no frameworks, no build step, no API keys.

---

## Live Demo

> **https://pradheepa73.github.io/Interncircle-04-Weather-Dashboard/**

Hosted on **GitHub Pages**.

---

## Features

<table>
<tr>
<td width="50%">

### Weather & API
- City search powered by **Open-Meteo Geocoding API**
- Live current temperature & WMO weather condition label
- **5-day forecast** with weekday, short date, icon, label, max/min temps
- `async / await` + `fetch` with `AbortController` 10s timeout
- `encodeURIComponent` for all URL parameters
- **Remember last searched city** in `localStorage`
- Rate-limited searches to respect free API limits

</td>
<td width="50%">

### 3D Background & Visuals
- **4 local weather photos** (`Image/1.jpg`–`Image/4.jpg`) as layered 3D planes
- **Continuous auto-cycling every 4.5s** (never stops)
- Snaps automatically to live weather on search:
  - Clear / Partly cloudy / Fog -> `1.jpg` Sunrise
  - Snow -> `2.jpg` Snow Street
  - Overcast / Rain / Drizzle -> `3.jpg` Snow Forest
  - Thunderstorm -> `4.jpg` Lightning Storm
- **Canvas 2D particle FX**: snow, rain, lightning flashes, sunrise bokeh
- Spinning **3D photo cube** in hero
- Pointer **3D parallax** + perspective floor grid + floating orbs
- **3D pointer tilt + specular shine** on weather cards

</td>
</tr>
<tr>
<td width="50%">

### Error Handling & States
- Empty input validation
- Too-short city name validation
- City not found message
- Network / offline error message
- HTTP error handling (`response.ok`)
- Invalid coordinates / JSON schema rejection
- Loading spinner + disabled button + `aria-busy`
- Missing background images warning banner
- Double-submit guard (`inFlight`)

</td>
<td width="50%">

### Security Hardening
- **No `innerHTML`** for dynamic or user data
- Safe SVG construction with `document.createElementNS`
- Strict `textContent` rendering for all API values
- Input sanitization (control chars stripped, length capped)
- Latitude / longitude bounds validation (`-90..90`, `-180..180`)
- `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`
- `<meta name="referrer" content="no-referrer">`
- Safe `localStorage` wrapper (`try/catch`)
- Reduced-motion disables particle canvas & animations

</td>
</tr>
</table>

---

## API & Weather Code Reference

### 1. Geocoding Endpoint
```text
GET https://geocoding-api.open-meteo.com/v1/search?count=1&name=<encodeURIComponent(city)>
```
Returns `results[0]` with `name`, `country` / `admin1`, `latitude`, `longitude`.

### 2. Forecast Endpoint
```text
GET https://api.open-meteo.com/v1/forecast
  ?latitude=<lat>
  &longitude=<lon>
  &current=temperature_2m,weather_code
  &daily=weather_code,temperature_2m_max,temperature_2m_min
  &forecast_days=5
  &timezone=auto
```

### WMO Weather Code Mapping

| Codes | Label | Icon | Auto Background |
| :--- | :--- | :---: | :--- |
| `0` | Clear sky | clear | `Image/1.jpg` Sunrise |
| `1, 2` | Mainly clear / Partly cloudy | partly | `Image/1.jpg` Sunrise |
| `3` | Overcast | cloudy | `Image/3.jpg` Snow Forest |
| `45, 48` | Fog / Freezing fog | fog | `Image/1.jpg` Sunrise |
| `51–57` | Drizzle / Freezing drizzle | drizzle | `Image/3.jpg` Snow Forest |
| `61–67, 80–82` | Rain / Rain showers | rain | `Image/3.jpg` Snow Forest |
| `71–77, 85, 86` | Snow / Snow showers | snow | `Image/2.jpg` Snow Street |
| `95, 96, 99` | Thunderstorm | thunder | `Image/4.jpg` Lightning Storm |

---

## 3D Background System

Your 4 photos in `Image/`:

| File | Scene | Weather FX | Auto-matches |
| :---: | :--- | :--- | :--- |
| `Image/1.jpg` | Sunrise Clouds | Golden floating motes | Clear / Partly cloudy / Fog |
| `Image/2.jpg` | Snow Street | 3D snow particles | Snow |
| `Image/3.jpg` | Snow Forest Sunset | Rain streaks + mist glow | Overcast / Rain / Drizzle |
| `Image/4.jpg` | Lightning Storm | Heavy rain + lightning flash | Thunderstorm |

### Layered 3D stack
1. **`bg-back`** — blurred depth copy (`blur(26px)`, `scale(1.18)`, far negative parallax)
2. **`bg-main-a` / `bg-main-b`** — dual sharp planes for smooth 3D crossfade (`rotateX/rotateY`, `translate3d`)
3. **`bg-glow`** — screen-blended radial glow matching scene colours
4. **`bg-scrim`** — readability gradient
5. **`bg-grid`** — perspective floor grid moving toward the viewer
6. **`bg-orbs`** — soft drifting colour orbs
7. **`fx-canvas`** — 2D canvas weather particles (snow / rain / bokeh)
8. **`bg-flash`** — lightning flash overlay for storm scene

---

## Tech Stack

| Layer | Technology | Notes |
| :---: | :--- | :--- |
| **Markup** | HTML5 (semantic) | `header`, `main`, `section`, `article`, `footer` |
| **Styling** | CSS3 | Grid, Flexbox, custom properties, 3D transforms, `backdrop-filter` |
| **Scripting** | Vanilla JS (IIFE) | `fetch`, `async/await`, DOM creation, `localStorage`, `AbortController` |
| **Graphics** | Canvas 2D + inline SVG | Weather particles, lightning flash, safe SVG icons |
| **Backgrounds** | Local photos (`Image/1..4.jpg`) | Layered 3D planes with crossfade |
| **API** | Open-Meteo | Geocoding + Forecast, no API key |
| **Hosting** | GitHub Pages | Static site, zero backend |

**Zero dependencies.** No frameworks, no npm, no bundler.

---

## Project Structure

```text
Interncircle-04-Weather-Dashboard/
|-- index.html          # Hero, search form, scene chips, current card, forecast grid
|-- style.css           # 3D layered background, particles canvas, glass cards, responsive
|-- app.js              # Fetch/async-await, 3D cycling, particles, rendering, security
|-- LICENSE
|-- Image/
|   |-- 1.jpg           # Sunrise Clouds
|   |-- 2.jpg           # Snow Street
|   |-- 3.jpg           # Snow Forest Sunset
|   `-- 4.jpg           # Lightning Storm
`-- README.md
```

---

## Getting Started

```bash
# 1. Clone the repo
git clone https://github.com/pradheepa73/Interncircle-04-Weather-Dashboard.git
cd Interncircle-04-Weather-Dashboard

# 2. Open index.html in a browser
# Option A: double-click index.html
# Option B: python -m http.server 8080
# then open http://localhost:8080
```

No install step, no build, no API keys.

---

## How It Works

### Step 1 — Resolve a city
```js
async function findCity(name) {
  var url = GEOCODE_URL + '?count=1&name=' + encodeURIComponent(name);
  var res = await fetch(url, {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: controller.signal
  });
  if (!res.ok) throw new Error('The search service is not responding.');
  var data = await res.json();
  if (!data.results || !data.results.length) {
    throw new Error('City not found. Check the spelling and try again.');
  }
  return { name: c.name, country: c.country, lat: c.latitude, lon: c.longitude };
}
```

### Step 2 — Fetch current + 5-day forecast
```js
var url = FORECAST_URL +
  '?latitude=' + encodeURIComponent(lat) +
  '&longitude=' + encodeURIComponent(lon) +
  '&current=temperature_2m,weather_code' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min' +
  '&forecast_days=5&timezone=auto';
```

### Step 3 — Render safely
- All forecast cards are built with `document.createElement` and `textContent`
- Weather icons are built with `document.createElementNS(SVG_NS, ...)` — never `innerHTML`
- Dates formatted with `toLocaleDateString('en-IN', ...)`

### Step 4 — Continuous 3D background
- `startAutoCycle()` runs `setInterval(..., 4500)` permanently
- Each tick crossfades between `bg-main-a` and `bg-main-b`
- A city search snaps to the matching weather photo, then cycling continues uninterrupted

---

## Design Decisions

### 1. Two-step API flow
Geocoding must resolve before forecast coordinates can be requested. `findCity()` validates the response before `getWeather()` is called, so errors are reported clearly.

### 2. Submit-only search
Free APIs have rate limits. Requests fire only on form submit (Enter / Search button), plus a 1-second cooldown between manual searches.

### 3. Dual background planes for smooth 3D crossfade
Using two `.bg-main` elements (`a` and `b`) toggled with `.is-visible` avoids flicker and lets CSS `rotateX/rotateY` + `opacity` blend smoothly while cycling every 4.5 seconds.

### 4. Weather-synced background without halting the cycle
When a city loads, `applyScene(info.scene, true)` immediately snaps to the matching photo. The interval timer remains active, so the 3D sky continues cycling automatically.

### 5. Local canvas weather particles
Snow, rain, storm and sunrise motes are rendered in a `requestAnimationFrame` loop with depth (`z`), slight wind drift (`vx`), and fall speeds matched to the current scene. Disabled under `prefers-reduced-motion`.

### 6. Security by construction
No dynamic HTML strings are ever written via `innerHTML`. Even inline SVG icons are built node-by-node with `createElementNS`. Inputs are sanitized, URL parameters encoded, and API responses validated before use.

---

## Error Handling & Security

- **Empty input** -> `Type a city name.`
- **Too-short input** -> `City name is too short.`
- **City not found** -> `City not found. Check the spelling and try again.`
- **Network failure** -> `Network problem — could not reach the weather service.`
- **Forecast failure** -> `Could not load the forecast.`
- **Bad HTTP status** -> `The search service is not responding.`
- **Invalid coordinates / JSON** -> throws `Invalid location data received.`
- **Request timeout** -> `AbortController` aborts after 10 seconds
- **Missing background photos** -> warning banner + fallback gradient
- **XSS protection** -> `textContent` + `createElementNS` only; no `innerHTML`
- **Storage safety** -> `try/catch` wrapper around `localStorage`
- **Referrer privacy** -> `referrerPolicy: 'no-referrer'` + `<meta name="referrer" content="no-referrer">`
- **Duplicate submissions** -> `inFlight` flag + disabled button

---

## Accessibility

| Criterion | Implementation |
| :--- | :--- |
| Semantic HTML | `header`, `main`, `section`, `article`, `footer` |
| Form labelling | `<label class="sr-only">` for city input |
| Live status | `role="status"` + `aria-live="polite"` on status and toast |
| Button state | `aria-busy` while loading, `disabled` state |
| Scene chips | `aria-pressed` on each scene button |
| Focus visibility | `:focus-visible` outlines on inputs and buttons |
| Motion preferences | `prefers-reduced-motion` disables particles, cube spin, tilt, parallax |
| Keyboard | Enter submits search; Tab reaches all controls |
| Contrast | Light text on dark glass >= 4.5:1 |

---

## Browser Support

| Browser | Version | Status |
| :--- | :---: | :---: |
| Chrome / Edge | 90+ | Tested |
| Firefox | 88+ | Tested |
| Safari | 14+ | Tested |
| Mobile Chrome / Safari | modern | Tested |

Browsers without `backdrop-filter` or CSS 3D transforms still render a fully functional flat weather dashboard.

---

## Roadmap

- [x] `fetch` + `async/await` with Open-Meteo (no API key)
- [x] Current conditions + 5-day forecast
- [x] WMO weather code mapping + inline SVG icons
- [x] Empty / loading / not-found / network error states
- [x] Search button disabled while loading
- [x] `localStorage` last city memory
- [x] Responsive layout for mobile and desktop
- [x] 4 local photos as layered 3D background
- [x] Continuous 4.5s auto-cycling background
- [x] Automatic weather-matched background snap
- [x] Canvas weather particles (snow / rain / storm lightning / sunrise bokeh)
- [x] Spinning 3D photo cube
- [x] Pointer 3D parallax + card tilt + specular shine
- [x] Security hardening (no `innerHTML`, validation, timeout, no-referrer)
- [x] `prefers-reduced-motion` support
- [ ] Optional: hourly forecast strip
- [ ] Optional: °C / °F unit toggle
- [ ] Optional: geolocation button

---

## Author

**Pradheepa M**  
B.Sc. Computer Science with Cybersecurity  
InternCircle Fullstack Web Development — Project 04

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/pradheepa-m-051728372)
[![GitHub](https://img.shields.io/badge/GitHub-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/pradheepa73)
[![Email](https://img.shields.io/badge/Email-D14836?style=flat-square&logo=gmail&logoColor=white)](mailto:pradheepa378@gmail.com)

---

## License

Open source under the [MIT License](LICENSE).

---

<div align="center">

**If you found this useful, consider giving it a star!**

</div>
```

---
