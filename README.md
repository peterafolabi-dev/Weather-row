# WeatherNow: City Weather Dashboard

**Live:** https://weather-row.vercel.app

![WeatherNow on a computer: the weather now, saved cities and the day planner](demo/screenshot.png)

WeatherNow is a responsive weather experience built with semantic HTML, modern CSS and vanilla JavaScript. It turns live forecast data into a clear, approachable dashboard for planning the day.

## The day planner
Most weather apps show numbers and leave you to work out what they mean. WeatherNow answers a question: **when is the best time to go out?**

Pick a walk, a run, drying laundry or a picnic. Each of the next 24 hours starts with 100 points and loses points for rain, uncomfortable temperatures, strong wind, darkness, storms and strong sun (or damp air, for laundry). The app then finds the run of hours with the best average score. The rules are in `scoreHour` and `findBestWindow` in `script.js`.

## How it is built (week 2)
Data and display are separate. Every number, card and icon is drawn by JavaScript from one object, `sampleWeather` in `script.js`, which has a `current` object and a `daily` list of 7 days.

- `renderCurrent(data)` and `renderForecast(days)` draw the page. There are no weather values in the HTML.
- `getWeatherEmoji(condition)` turns words such as `"sunny"`, `"cloudy"` and `"rain"` into an emoji.
- Temperatures are stored in Celsius. `toFahrenheit(c)` converts them only when they are shown, so switching °C and °F never changes the data.
- An empty search shows a message instead of doing nothing.
- `toWeather()` turns live data into the same shape, so the render functions work for both.

**Try it with the sample data only:** add `?sample` to the address, then change a value in `sampleWeather` and refresh.

## Live weather (week 3)
Searching a city makes two requests, one after the other: `getCoordinates(city)` turns the name into a latitude and longitude, then `getWeather(lat, lon)` turns those into a forecast. Both check `response.ok`.

- While loading, the status line says so and the Search button is switched off, so a visitor cannot send many requests at once.
- A made-up name shows "City not found".
- With no network, a message explains it and the last weather stays on the page.
- `getWeatherEmoji` reads Open-Meteo's `weather_code` numbers.

## Saved cities (week 4)
- **Save city** keeps the city you are looking at as a button under the weather. One press loads it again, using its stored coordinates.
- The list is kept in `localStorage`, so it is still there after the browser is closed.
- The same place cannot be saved twice, even under another name, because places are compared by their coordinates.
- Each saved city has its own remove button. Everything works with a keyboard.
- Broken saved data is ignored, so it can never stop the app from opening.

## Experience
- City suggestions while you type, with full keyboard support.
- A Share button, and links that open straight to a city.
- Remembers your last city, saved cities, temperature unit and activity.
- Live current conditions with temperature, feels-like temperature, humidity, wind and rain probability.
- Search for cities around the world, plus one-tap popular city shortcuts.
- Optional browser geolocation, requested only after the visitor selects **My location**.
- Scrollable 24-hour outlook with hourly temperature, weather condition and precipitation probability.
- Seven-day forecast with daily highs, lows and conditions, in a row that scrolls sideways on small screens.
- A sky scene that changes with the weather and between day and night.
- Sample data, clearly labelled, so the page is complete before live data arrives or if it fails.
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
Weather data is requested from Open-Meteo when the page loads or a visitor searches for a place. Browser location permission is requested only after the visitor clicks **My location**. Your own coordinates are used only for the weather request: they are never saved or put in the share link. The last city you searched for, the cities you save, your unit and your activity are saved in your browser. Geolocation requires HTTPS or localhost.

## Author
Afolabi Peter
