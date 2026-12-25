# WeatherNow — Live Weather Dashboard

A responsive weather dashboard built with semantic HTML, modern CSS and vanilla JavaScript. The Week 1 layout has been extended into a working weather experience with live data.

## Features
- Search for cities around the world using Open-Meteo geocoding.
- Live current conditions: temperature, apparent temperature, humidity and wind speed.
- Seven-day forecast with daily high/low temperatures and weather conditions.
- Celsius/Fahrenheit display toggle.
- Optional browser geolocation for local weather.
- Sunrise, sunset and precipitation probability.
- Loading, empty-result and request-error feedback.
- Responsive layout, keyboard focus states and reduced-motion support.

## Built with
- HTML5
- CSS3 (custom properties, Grid, Flexbox and responsive media queries)
- Vanilla JavaScript (Fetch API, async/await and Intl formatting)
- [Open-Meteo](https://open-meteo.com/) weather and geocoding APIs

## Run locally
Open `index.html` in a browser, or serve the folder with a local development server. The app uses public Open-Meteo endpoints and does not require an API key.

## Data and privacy
Weather information is retrieved from Open-Meteo when a city is searched. The browser only requests location access after the user selects **My location**; coordinates are used to request weather and are not stored by this app. Location access requires HTTPS or localhost.

## Author
Afolabi Peter
