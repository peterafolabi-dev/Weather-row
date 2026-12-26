# WeatherNow — Live Weather Dashboard

WeatherNow is a responsive weather experience built with semantic HTML, modern CSS and vanilla JavaScript. It turns live forecast data into a clear, approachable dashboard for planning the day.

## The day planner
Most weather apps show numbers and leave you to work out what they mean. WeatherNow answers a question: **when is the best time to go out?**

Pick a walk, a run, drying laundry or a picnic. Each of the next 24 hours starts with 100 points and loses points for rain, uncomfortable temperatures, strong wind, darkness, storms and strong sun (or damp air, for laundry). The app then finds the run of hours with the best average score. The rules are in `scoreHour` and `findBestWindow` in `script.js`.

## Experience
- City suggestions while you type, with full keyboard support.
- A Share button, and links that open straight to a city.
- Remembers your last city, temperature unit and activity.
- Live current conditions with temperature, feels-like temperature, humidity, wind and rain probability.
- Search for cities around the world, plus one-tap popular city shortcuts.
- Optional browser geolocation, requested only after the visitor selects **My location**.
- Scrollable 24-hour outlook with hourly temperature, weather condition and precipitation probability.
- Seven-day forecast with daily highs, lows and conditions, in a row that scrolls sideways on small screens.
- A sky scene that changes with the weather and between day and night.
- Sample data in the HTML, clearly labelled, so the layout is complete before live data arrives or if it fails.
- Celsius and Fahrenheit temperature display.
- UV index, cloud cover, atmospheric pressure, and a sunrise-to-sunset arc showing where the sun is now.
- Refresh control, loading feedback and clear error states.
- Responsive layouts, semantic landmarks and keyboard focus styles.

## Technology
- HTML5
- CSS3: custom properties, Grid, Flexbox and responsive media queries
- Vanilla JavaScript: Fetch API, async/await and Intl date/time formatting
- [Open-Meteo](https://open-meteo.com/) forecast and geocoding APIs

## Run locally
Open `index.html` in a browser or serve the folder with a local development server. Open-Meteo's public endpoints do not require an API key.

## Data and privacy
Weather data is requested from Open-Meteo when the page loads or a visitor searches for a place. Browser location permission is requested only after the visitor clicks **My location**. Your own coordinates are used only for the weather request: they are never saved or put in the share link. The last city you searched for, your unit and your activity are saved in your browser. Geolocation requires HTTPS or localhost.

## Author
Afolabi Peter
