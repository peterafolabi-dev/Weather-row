// WeatherNow: draws the page from one weather object, and works out the best time to go out.
//
// Data and display are kept apart. Everything on the page is drawn from an object shaped
// like sampleWeather below. Live data is turned into the same shape by toWeather(), so
// the render functions never need to know where the numbers came from.

const FORECAST_API = "https://api.open-meteo.com/v1/forecast";
const CITY_API = "https://geocoding-api.open-meteo.com/v1/search";

const byId = id => document.getElementById(id);

// ---------- What the app remembers while it runs ----------
let unit = "celsius";
let activity = "walk";
let weather = null; // the weather object on show: sampleWeather, or a live one in the same shape
let place = null; // the live city on show, or null while the sample is on show
let latestRequest = 0; // lets us ignore slow, out-of-date replies

// ---------- Sample data ----------
// Temperatures are always stored in Celsius. Change a value here, open index.html?sample
// and the page changes with it.
const sampleDay = days => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-");
};

const sampleWeather = {
  place: { name: "Lagos", country: "Nigeria" },
  current: {
    time: sampleDay(0) + "T09:00", isDay: true, condition: "partly cloudy",
    temp: 29, feelsLike: 33, humidity: 70, wind: 12, cloudCover: 40, pressure: 1011
  },
  daily: [
    { date: sampleDay(0), condition: "partly cloudy", high: 32, low: 24, rainChance: 20, uv: 8, sunrise: "06:56", sunset: "18:39" },
    { date: sampleDay(1), condition: "sunny", high: 33, low: 24, rainChance: 10, uv: 9, sunrise: "06:57", sunset: "18:40" },
    { date: sampleDay(2), condition: "sunny", high: 33, low: 25, rainChance: 5, uv: 9, sunrise: "06:57", sunset: "18:40" },
    { date: sampleDay(3), condition: "drizzle", high: 31, low: 24, rainChance: 45, uv: 6, sunrise: "06:58", sunset: "18:41" },
    { date: sampleDay(4), condition: "rain", high: 29, low: 23, rainChance: 80, uv: 4, sunrise: "06:58", sunset: "18:41" },
    { date: sampleDay(5), condition: "cloudy", high: 31, low: 24, rainChance: 25, uv: 7, sunrise: "06:59", sunset: "18:42" },
    { date: sampleDay(6), condition: "sunny", high: 32, low: 24, rainChance: 10, uv: 8, sunrise: "06:59", sunset: "18:42" }
  ],
  // One row for each hour from 9 AM: temperature, feels like, chance of rain, humidity, wind, UV, condition
  hourly: [
    [29, 31, 10, 60, 12, 5, "partly cloudy"], [30, 32, 10, 60, 12, 6, "partly cloudy"], [31, 34, 5, 58, 13, 7, "sunny"],
    [32, 36, 5, 57, 13, 8, "sunny"], [32, 37, 5, 57, 14, 8, "sunny"], [32, 36, 5, 58, 14, 7, "sunny"],
    [31, 35, 10, 60, 14, 5, "partly cloudy"], [30, 33, 15, 62, 13, 3, "partly cloudy"], [29, 32, 15, 65, 12, 1, "partly cloudy"],
    [28, 31, 20, 70, 11, 0, "cloudy"], [27, 30, 20, 73, 10, 0, "cloudy"], [27, 30, 20, 75, 9, 0, "cloudy"],
    [26, 29, 25, 78, 8, 0, "cloudy"], [26, 29, 30, 80, 8, 0, "drizzle"], [26, 29, 30, 82, 7, 0, "drizzle"],
    [25, 27, 25, 84, 7, 0, "cloudy"], [25, 27, 20, 85, 6, 0, "cloudy"], [25, 27, 15, 86, 6, 0, "cloudy"],
    [24, 26, 10, 87, 6, 0, "partly cloudy"], [24, 26, 10, 88, 6, 0, "partly cloudy"], [24, 26, 10, 88, 6, 0, "partly cloudy"],
    [24, 26, 10, 87, 7, 0, "partly cloudy"], [25, 27, 10, 82, 8, 1, "sunny"], [27, 29, 10, 75, 9, 3, "sunny"]
  ].map(([temp, feelsLike, rainChance, humidity, wind, uv, condition], i) => {
    const hour = (9 + i) % 24;
    return {
      time: sampleDay(9 + i >= 24 ? 1 : 0) + "T" + String(hour).padStart(2, "0") + ":00",
      isDay: hour >= 7 && hour < 19, temp, feelsLike, rainChance, humidity, wind, uv, condition
    };
  })
};

// ---------- Conditions ----------
const emojis = {
  "sunny": "☀️", "partly cloudy": "⛅", "cloudy": "☁️", "fog": "🌫️", "drizzle": "🌦️",
  "rain": "🌧️", "storm": "⛈️", "snow": "🌨️"
};

// Takes one of the words above, or an Open-Meteo weather_code number (0 is clear sky, 61 to 65 is rain).
function getWeatherEmoji(weather, isDay = true) {
  const condition = typeof weather === "number" ? fromCode(weather).condition : weather;
  if (!isDay && condition === "sunny") return "🌙";
  if (!isDay && condition === "partly cloudy") return "☁️";
  return emojis[condition] || "🌡️";
}

// The words to show: live data brings its own label ("Light rain"), sample data uses the condition.
const labelFor = ({ label, condition }) => label || condition[0].toUpperCase() + condition.slice(1);

// Match a condition to one of the skies in style.css.
const skies = { "sunny": "clear", "partly cloudy": "cloudy", "cloudy": "cloudy", "drizzle": "rain", "rain": "rain", "storm": "storm", "snow": "snow", "fog": "fog" };
const skyFor = condition => skies[condition] || "cloudy";

// ---------- Live data, turned into the same shape as sampleWeather ----------
// Open-Meteo describes the weather with numbers.
const codes = {
  0: ["Clear sky", "sunny"], 1: ["Mainly clear", "sunny"], 2: ["Partly cloudy", "partly cloudy"], 3: ["Overcast", "cloudy"],
  45: ["Fog", "fog"], 48: ["Rime fog", "fog"],
  51: ["Light drizzle", "drizzle"], 53: ["Drizzle", "drizzle"], 55: ["Heavy drizzle", "rain"],
  56: ["Freezing drizzle", "rain"], 57: ["Freezing drizzle", "rain"],
  61: ["Light rain", "drizzle"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"],
  66: ["Freezing rain", "rain"], 67: ["Freezing rain", "rain"],
  71: ["Light snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy snow", "snow"], 77: ["Snow grains", "snow"],
  80: ["Light showers", "drizzle"], 81: ["Rain showers", "rain"], 82: ["Heavy showers", "rain"],
  85: ["Snow showers", "snow"], 86: ["Heavy snow showers", "snow"],
  95: ["Thunderstorm", "storm"], 96: ["Thunderstorm with hail", "storm"], 99: ["Thunderstorm with hail", "storm"]
};
function fromCode(code) {
  const [label, condition] = codes[code] || ["Conditions unavailable", "unknown"];
  return { code, label, condition };
}

function toWeather(data, city) {
  const { current: now, daily, hourly } = data;
  const thisHour = now.time.slice(0, 13); // so 9:15 still includes the 9:00 card
  return {
    place: city,
    current: {
      time: now.time, isDay: now.is_day !== 0, ...fromCode(now.weather_code),
      temp: now.temperature_2m, feelsLike: now.apparent_temperature, humidity: now.relative_humidity_2m,
      wind: now.wind_speed_10m, cloudCover: now.cloud_cover, pressure: now.pressure_msl
    },
    daily: daily.time.map((date, i) => ({
      date, ...fromCode(daily.weather_code[i]),
      high: daily.temperature_2m_max[i], low: daily.temperature_2m_min[i],
      rainChance: daily.precipitation_probability_max[i] ?? 0, uv: daily.uv_index_max[i] ?? 0,
      sunrise: daily.sunrise[i].slice(11), sunset: daily.sunset[i].slice(11)
    })),
    hourly: hourly.time.map((time, i) => ({
      time, isDay: hourly.is_day[i] === 1, ...fromCode(hourly.weather_code[i]),
      temp: hourly.temperature_2m[i], feelsLike: hourly.apparent_temperature[i],
      rainChance: hourly.precipitation_probability[i] ?? 0, humidity: hourly.relative_humidity_2m[i],
      wind: hourly.wind_speed_10m[i], uv: hourly.uv_index[i] ?? 0
    })).filter(hour => hour.time.slice(0, 13) >= thisHour).slice(0, 24)
  };
}

// ---------- The day planner ----------
// Each activity has a comfortable "feels like" range in °C, a wind limit in km/h,
// and the number of hours it needs.
const activities = {
  walk: { name: "a walk", hours: 2, coldest: 14, warmest: 29, windLimit: 30 },
  run: { name: "a run", hours: 1, coldest: 6, warmest: 23, windLimit: 30 },
  laundry: { name: "drying laundry", hours: 3, coldest: 18, warmest: 45, windLimit: 40, needsDryAir: true },
  picnic: { name: "a picnic", hours: 2, coldest: 18, warmest: 29, windLimit: 20 }
};

// Give one hour a score from 0 (stay in) to 100 (perfect).
function scoreHour(hour, plan) {
  let score = 100;
  score -= hour.rainChance * 0.9;
  score -= Math.max(0, plan.coldest - hour.feelsLike, hour.feelsLike - plan.warmest) * 4;
  score -= Math.max(0, hour.wind - plan.windLimit) * 2;
  if (!hour.isDay) score -= 40;
  if (hour.condition === "storm") score -= 50; // thunderstorms are never a good idea
  if (plan.needsDryAir) score -= Math.max(0, hour.humidity - 60) * 0.8;
  else score -= Math.max(0, hour.uv - 6) * 5;
  return Math.round(Math.min(100, Math.max(0, score)));
}

const average = numbers => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

// Slide a window along the day and keep the one with the best average score.
function findBestWindow(scores, length) {
  let best = { start: 0, score: -1 };
  for (let start = 0; start + length <= scores.length; start++) {
    const score = average(scores.slice(start, start + length));
    if (score > best.score) best = { start, score };
  }
  return best;
}

// ---------- Formatting ----------
// Times arrive in the city's own local time, so we format them without converting.
function formatTime(value, options = { hour: "numeric" }) {
  return new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(new Date(value + "Z"));
}
const clock = value => formatTime(value, { hour: "numeric", minute: "2-digit" });

const toFahrenheit = c => c * 9 / 5 + 32;

// Convert only when showing a temperature, so the stored values never drift.
function degrees(celsius) {
  if (celsius === null || celsius === undefined) return "--";
  return Math.round(unit === "fahrenheit" ? toFahrenheit(celsius) : celsius) + "°";
}
const degreesWithUnit = celsius => degrees(celsius) + (unit === "fahrenheit" ? "F" : "C");

// ---------- Drawing the page ----------
function setStatus(message, isError = false) {
  byId("status-message").textContent = message;
  byId("status-message").classList.toggle("error", isError);
}

// Problems with a search are shown right under the search box. An empty text hides the message.
function setSearchMessage(text = "") {
  byId("search-message").textContent = text;
  byId("search-message").hidden = !text;
}

// Create an element with a class and some text.
function make(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function render() {
  renderCurrent(weather);
  renderPlanner(weather.hourly);
  renderForecast(weather.daily);
  renderSaved();
}

function renderCurrent(data) {
  const now = data.current;
  const today = data.daily[0];

  document.body.dataset.sky = skyFor(now.condition);
  document.body.dataset.time = now.isDay ? "day" : "night";

  byId("current-city").textContent = placeLabel(data.place);
  byId("local-date").textContent =
    formatTime(now.time, { weekday: "long", month: "long", day: "numeric" }) + ", " + clock(now.time);
  byId("temperature").textContent = degrees(now.temp);
  byId("condition").textContent = labelFor(now);
  byId("weather-visual").textContent = getWeatherEmoji(now.code ?? now.condition, now.isDay);
  byId("feels-like").textContent = "Feels like " + degreesWithUnit(now.feelsLike);

  byId("today-range").textContent = degrees(today.high) + " / " + degrees(today.low);
  byId("rain-chance").textContent = today.rainChance + "%";
  byId("wind-speed").textContent = Math.round(now.wind) + " km/h";
  byId("humidity").textContent = now.humidity + "%";

  const uv = today.uv;
  byId("uv-index").textContent = uv.toFixed(1);
  byId("uv-label").textContent = uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : uv < 11 ? "Very high" : "Extreme";
  byId("cloud-cover").textContent = now.cloudCover + "%";
  byId("pressure").textContent = Math.round(now.pressure) + " hPa";

  const [sunrise, sunset] = [today.sunrise, today.sunset].map(time => today.date + "T" + time);
  byId("sunrise").textContent = clock(sunrise);
  byId("sunset").textContent = clock(sunset);
  moveSun(now.time, sunrise, sunset);
}

// Place the sun along the curve drawn in index.html (M30 150 Q200 -90 370 150).
function moveSun(now, sunrise, sunset) {
  const [n, start, end] = [now, sunrise, sunset].map(value => Date.parse(value + "Z"));
  const t = (n - start) / (end - start); // 0 at sunrise, 1 at sunset
  const isUp = t >= 0 && t <= 1;
  const sun = byId("arc-sun");
  sun.setAttribute("visibility", isUp ? "visible" : "hidden");
  if (!isUp) return;
  sun.setAttribute("cx", 30 + 340 * t);
  sun.setAttribute("cy", 150 - 480 * t * (1 - t));
}

function renderPlanner(hours) {
  const plan = activities[activity];
  const scores = hours.map(hour => scoreHour(hour, plan));
  const best = findBestWindow(scores, plan.hours);
  const window = hours.slice(best.start, best.start + plan.hours);

  // Work out the words: "5 PM to 7 PM tomorrow"
  const first = window[0].time;
  const endTime = new Date(Date.parse(window.at(-1).time + "Z") + 3600000).toISOString().slice(0, 16);
  const tomorrow = first.slice(0, 10) > hours[0].time.slice(0, 10) ? " tomorrow" : "";
  const when = (best.start === 0 ? "Now" : formatTime(first)) + " to " + formatTime(endTime) + tomorrow;

  const isPoor = best.score < 45;
  const stayIn = best.score < 20;
  byId("plan-title").textContent = isPoor ? "Not a good day for " + plan.name : "Best time for " + plan.name;
  byId("plan-answer").textContent = stayIn ? "Stay in" : when;
  byId("plan-reason").textContent =
    (stayIn ? "Even the best hours look bad: " : isPoor ? "This is the least bad time: " : "") +
    Math.round(Math.max(...window.map(hour => hour.rainChance))) + "% chance of rain, feels like " +
    degreesWithUnit(average(window.map(hour => hour.feelsLike))) + ", wind " +
    Math.round(average(window.map(hour => hour.wind))) + " km/h. Score " + Math.round(best.score) + " out of 100.";

  byId("hourly-row").replaceChildren(...hours.map((hour, i) => {
    const isBest = !stayIn && i >= best.start && i < best.start + plan.hours;
    return makeHourCard(hour, scores[i], isBest, i === 0);
  }));

  // Slide the row so the highlighted hours are in view
  const bestCard = byId("hourly-row").querySelector(".best");
  byId("hourly-row").scrollLeft = bestCard ? bestCard.offsetLeft - 80 : 0;
}

function makeHourCard(hour, score, isBest, isNow) {
  const card = make("article", isBest ? "hour-card best" : "hour-card");
  const iconBox = make("span", "hour-icon", getWeatherEmoji(hour.code ?? hour.condition, hour.isDay));
  iconBox.setAttribute("aria-hidden", "true");
  card.append(
    make("span", "hour-time", isNow ? "Now" : formatTime(hour.time)),
    iconBox,
    make("span", "sr-only", labelFor(hour) + (isBest ? ", best time" : "")),
    make("strong", "hour-temp", degrees(hour.temp)),
    make("span", "hour-rain", hour.rainChance + "% rain"),
    makeScoreBar(score),
    make("span", "hour-score", score)
  );
  card.lastChild.setAttribute("aria-label", "Score " + score);
  card.lastChild.setAttribute("role", "img");
  return card;
}

// A small SVG bar: the taller it is, the better the hour.
function makeScoreBar(score) {
  const svgTag = name => document.createElementNS("http://www.w3.org/2000/svg", name);
  const svg = svgTag("svg");
  const bar = svgTag("rect");
  const height = Math.max(3, score * 0.6);
  svg.setAttribute("class", "score-bar");
  svg.setAttribute("viewBox", "0 0 30 60");
  svg.setAttribute("aria-hidden", "true");
  Object.entries({ x: 0, y: 60 - height, width: 30, height, rx: 3 }).forEach(([key, value]) => bar.setAttribute(key, value));
  svg.append(bar);
  return svg;
}

function renderForecast(days) {
  byId("forecast-row").innerHTML = days.map((day, i) => `
    <article class="forecast-card${i === 0 ? " today" : ""}">
      <h3 class="forecast-day">${i === 0 ? "Today" : formatTime(day.date + "T12:00", { weekday: "short" })}</h3>
      <span class="forecast-icon" aria-hidden="true">${getWeatherEmoji(day.code ?? day.condition)}</span>
      <p class="forecast-condition">${labelFor(day)}</p>
      <p class="forecast-temps"><span class="high">${degrees(day.high)}</span> <span class="low">${degrees(day.low)}</span></p>
    </article>`).join("");
}

// ---------- Loading data ----------
async function getJSON(url) {
  const response = await fetch(url);
  if (response.status === 429) throw new Error("The weather service is busy. Please try again later.");
  if (!response.ok) throw new Error("Weather data is unavailable right now. Please try again.");
  return response.json();
}

async function findCities(query, count) {
  const data = await getJSON(CITY_API + "?" + new URLSearchParams({ name: query, count, language: "en", format: "json" }));
  return data.results || [];
}

// First request: a city name becomes a place with coordinates.
async function getCoordinates(city) {
  const [match] = await findCities(city, 1);
  if (!match) throw new Error("City not found. Check the spelling and try again.");
  return match;
}

// Second request: coordinates become a forecast.
function getWeather(lat, lon) {
  return getJSON(FORECAST_API + "?" + new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,cloud_cover,pressure_msl",
    hourly: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,uv_index,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
    timezone: "auto",
    forecast_days: 7,
    forecast_hours: 24
  }));
}

// While a request is running, the Search button says so and cannot be pressed again.
function setLoading(isLoading) {
  byId("search-button").disabled = isLoading;
  byId("search-button").textContent = isLoading ? "Loading…" : "Search";
  byId("refresh-button").disabled = isLoading;
}

// "Lagos, Lagos, Nigeria" becomes "Lagos, Nigeria"
function placeLabel(city) {
  const parts = [city.name, city.admin1, city.country].filter(Boolean);
  return [...new Set(parts)].join(", ");
}

function showProblem(error) {
  // fetch() throws a TypeError when it cannot reach the server
  const message = error instanceof TypeError
    ? "Could not reach the weather service. Check your connection and try again."
    : error.message;
  setStatus(message + (weather === sampleWeather ? " Showing sample data." : ""), true);
  setSearchMessage(message);
}

async function loadWeather(city) {
  const request = ++latestRequest;
  setLoading(true);
  setStatus("Loading the forecast for " + city.name + "…");
  try {
    const data = await getWeather(city.latitude, city.longitude);
    if (request !== latestRequest) return; // the visitor has already picked another city
    weather = toWeather(data, city);
    place = city;
    byId("share-button").disabled = false;
    render();
    rememberPlace();
    setStatus("Live forecast updated at " + clock(data.current.time) + " local time");
  } catch (error) {
    if (request === latestRequest) showProblem(error);
  } finally {
    if (request === latestRequest) setLoading(false);
  }
}

async function searchAndLoad(query) {
  const request = ++latestRequest;
  setLoading(true);
  setStatus("Loading " + query + "…");
  try {
    const city = await getCoordinates(query);
    if (request === latestRequest) await loadWeather(city);
  } catch (error) {
    if (request !== latestRequest) return;
    setLoading(false);
    showProblem(error);
  }
}

// ---------- Remembering choices and sharing ----------
// Storage can be switched off in some browsers, so failures are ignored.
function save(key, value) {
  try { localStorage.setItem("weathernow-" + key, JSON.stringify(value)); } catch { /* not saved */ }
}
function load(key) {
  try { return JSON.parse(localStorage.getItem("weathernow-" + key)); } catch { return null; }
}

// Save the city and put it in the address bar. "My location" is never saved or shared.
function rememberPlace() {
  if (place.isPrivate) {
    history.replaceState(null, "", location.pathname);
    return;
  }
  const { name, admin1, country, latitude, longitude } = place;
  save("place", { name, admin1, country, latitude, longitude });
  const link = new URLSearchParams({ city: placeLabel(place), lat: latitude, lon: longitude });
  history.replaceState(null, "", "?" + link);
}

function placeFromLink() {
  const link = new URLSearchParams(location.search);
  const [latitude, longitude] = [parseFloat(link.get("lat")), parseFloat(link.get("lon"))];
  const isValid = link.get("city") && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  return isValid ? { name: link.get("city").slice(0, 80), latitude, longitude } : null;
}

async function share() {
  const text = byId("plan-title").textContent + " in " + (place.isPrivate ? "my area" : place.name) + ": " + byId("plan-answer").textContent;
  try {
    if (navigator.share) {
      await navigator.share({ title: "WeatherNow", text, url: location.href });
    } else {
      await navigator.clipboard.writeText(text + " " + location.href);
      setStatus("Copied. Paste it anywhere to share this forecast.");
    }
  } catch (error) {
    if (error.name !== "AbortError") setStatus("Could not share. Copy the address from your browser instead.", true);
  }
}

// ---------- Saved cities ----------
// Old or broken data in the browser is ignored, so it can never stop the app from opening.
const isCity = city => city && typeof city.name === "string" && Number.isFinite(city.latitude) && Number.isFinite(city.longitude);
const stored = load("saved");
let savedCities = Array.isArray(stored) ? stored.filter(isCity) : [];

// Two cities are the same if they are at the same spot, whatever their names say.
const sameSpot = (a, b) => Math.abs(a.latitude - b.latitude) < 0.01 && Math.abs(a.longitude - b.longitude) < 0.01;
const isSaved = city => savedCities.some(saved => sameSpot(saved, city));

function updateSaved(cities) {
  savedCities = cities;
  save("saved", cities);
  renderSaved();
}

function saveCity() {
  if (!place || place.isPrivate || isSaved(place)) return;
  const { name, admin1, country, latitude, longitude } = place;
  updateSaved([...savedCities, { name, admin1, country, latitude, longitude }]);
  setStatus(name + " saved. It will be here next time.");
}

function removeCity(city) {
  updateSaved(savedCities.filter(saved => !sameSpot(saved, city)));
  setStatus(city.name + " removed");
  (byId("saved-cities").querySelector("button") || byId("city-search")).focus();
}

function renderSaved() {
  const canSave = place && !place.isPrivate;
  const button = byId("save-button");
  button.hidden = !canSave;
  button.disabled = Boolean(canSave && isSaved(place));
  button.textContent = button.disabled ? "Saved" : "Save city";

  byId("saved-area").hidden = savedCities.length === 0;
  byId("saved-cities").replaceChildren(...savedCities.map(city => {
    const chip = make("li", "chip");
    const open = make("button", "chip-open", city.name);
    const remove = make("button", "chip-remove", "×");
    open.type = remove.type = "button";
    open.title = placeLabel(city);
    if (place && sameSpot(place, city)) open.setAttribute("aria-current", "true");
    remove.setAttribute("aria-label", "Remove " + city.name);
    open.addEventListener("click", () => loadWeather(city)); // the coordinates are stored, so no search is needed
    remove.addEventListener("click", () => removeCity(city));
    chip.append(open, remove);
    return chip;
  }));
}

byId("save-button").addEventListener("click", saveCity);

// ---------- City suggestions ----------
const searchInput = byId("city-search");
const suggestionList = byId("suggestions");
let suggestions = [];
let highlighted = -1;
let typingTimer;

function showSuggestions(cities) {
  suggestions = cities;
  highlighted = -1;
  suggestionList.replaceChildren(...cities.map((city, i) => {
    const option = make("li", "suggestion", placeLabel(city));
    option.id = "suggestion-" + i;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    // mousedown fires before the input loses focus, so the list is still open
    option.addEventListener("mousedown", event => { event.preventDefault(); chooseSuggestion(i); });
    return option;
  }));
  suggestionList.hidden = cities.length === 0;
  searchInput.setAttribute("aria-expanded", String(cities.length > 0));
  searchInput.removeAttribute("aria-activedescendant");
}

function closeSuggestions() {
  clearTimeout(typingTimer);
  showSuggestions([]);
}

function chooseSuggestion(i) {
  const city = suggestions[i];
  searchInput.value = "";
  closeSuggestions();
  loadWeather(city);
}

function moveHighlight(step) {
  highlighted = (highlighted + step + suggestions.length) % suggestions.length;
  [...suggestionList.children].forEach((option, i) => option.setAttribute("aria-selected", String(i === highlighted)));
  searchInput.setAttribute("aria-activedescendant", "suggestion-" + highlighted);
}

searchInput.addEventListener("input", () => {
  setSearchMessage();
  clearTimeout(typingTimer);
  const query = searchInput.value.trim();
  if (query.length < 2 || sampleOnly) return closeSuggestions();
  // Wait until typing pauses, so we don't send a request for every letter
  typingTimer = setTimeout(async () => {
    const cities = await findCities(query, 5).catch(() => []);
    if (searchInput.value.trim() === query) showSuggestions(cities);
  }, 300);
});

searchInput.addEventListener("keydown", event => {
  if (event.key === "Escape") return closeSuggestions();
  if (!suggestions.length) return;
  if (event.key === "ArrowDown") { event.preventDefault(); moveHighlight(1); }
  if (event.key === "ArrowUp") { event.preventDefault(); moveHighlight(highlighted < 0 ? 0 : -1); }
});

searchInput.addEventListener("blur", () => { closeSuggestions(); setSearchMessage(); });

// ---------- Buttons ----------
byId("weather-search").addEventListener("submit", event => {
  event.preventDefault();
  if (highlighted >= 0) return chooseSuggestion(highlighted);
  const query = searchInput.value.trim();
  if (!query) {
    setSearchMessage("Type a city name first, for example Minna.");
    return searchInput.focus();
  }
  searchInput.value = "";
  setSearchMessage();
  closeSuggestions();
  showCity(query);
});

document.querySelectorAll("[data-city]").forEach(button => {
  button.addEventListener("click", () => showCity(button.dataset.city));
});

// Mark one button in a group as chosen.
function press(name, value) {
  document.querySelectorAll("[data-" + name + "]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset[name] === value));
  });
}

function setUnit(value) {
  unit = value;
  press("unit", value);
  save("unit", value);
  render();
}

function setActivity(value) {
  activity = value;
  press("activity", value);
  save("activity", value);
  render();
}

document.querySelectorAll("[data-unit]").forEach(button => button.addEventListener("click", () => setUnit(button.dataset.unit)));
document.querySelectorAll("[data-activity]").forEach(button => button.addEventListener("click", () => setActivity(button.dataset.activity)));

byId("refresh-button").addEventListener("click", () => (place ? loadWeather(place) : start()));
byId("share-button").addEventListener("click", share);

// The browser gives a number for each reason a location request can fail.
const locationProblems = {
  1: "Location is blocked for this site. Allow it in your browser's site settings, or search for a city.",
  2: "Your device couldn't find your location. Check that location is turned on, or search for a city.",
  3: "Finding your location took too long. Try again, or search for a city."
};

byId("location-button").addEventListener("click", () => {
  const button = byId("location-button");
  if (!navigator.geolocation) return setStatus("Your browser can't share a location. Search for a city instead.", true);
  button.disabled = true;
  setStatus("Waiting for location permission…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      button.disabled = false;
      loadWeather({ name: "Your location", latitude: coords.latitude, longitude: coords.longitude, isPrivate: true });
    },
    error => {
      button.disabled = false;
      setStatus(locationProblems[error.code] || locationProblems[2], true);
    },
    { timeout: 20000, maximumAge: 600000 }
  );
});

// ---------- Start ----------
// Add ?sample to the address to work with the sample data only. Nothing is requested from the internet.
const sampleOnly = new URLSearchParams(location.search).has("sample");

function showCity(name) {
  if (!sampleOnly) return searchAndLoad(name);
  weather = { ...weather, place: { name } };
  render();
  setStatus("Showing sample data under the name " + name);
}

// Use the city in a shared link, then the last city viewed, then Lagos.
function start() {
  if (sampleOnly) return setStatus("Showing sample data");
  const city = placeFromLink() || load("place");
  return city ? loadWeather(city) : searchAndLoad("Lagos");
}

if (load("unit") === "fahrenheit") { unit = "fahrenheit"; press("unit", unit); }
if (Object.hasOwn(activities, load("activity"))) { activity = load("activity"); press("activity", activity); }
weather = sampleWeather; // something to look at while the live forecast loads
render();
start();
