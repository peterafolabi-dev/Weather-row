// WeatherNow: loads live weather, fills in the page, and works out the best time to go out.

const FORECAST_API = "https://api.open-meteo.com/v1/forecast";
const CITY_API = "https://geocoding-api.open-meteo.com/v1/search";

const byId = id => document.getElementById(id);

// ---------- What the app remembers while it runs ----------
let unit = "celsius";
let activity = "walk";
let weather = null; // the last forecast we received
let place = null; // the city that forecast is for
let latestRequest = 0; // lets us ignore slow, out-of-date replies

// ---------- Weather codes from Open-Meteo ----------
const conditions = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"], 2: ["Partly cloudy", "⛅"], 3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"], 48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"], 75: ["Heavy snow", "❄️"], 77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"], 81: ["Rain showers", "🌧️"], 82: ["Heavy showers", "⛈️"],
  85: ["Snow showers", "🌨️"], 86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"], 99: ["Thunderstorm with hail", "⛈️"]
};

function describe(code, isDay = 1) {
  const [label, icon] = conditions[code] || ["Conditions unavailable", "🌡️"];
  if (isDay === 0 && code <= 1) return [label, "🌙"];
  if (isDay === 0 && code === 2) return [label, "☁️"];
  return [label, icon];
}

// Match a weather code to one of the skies in style.css.
function skyFor(code) {
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 51) return "rain";
  if (code >= 45) return "fog";
  return code >= 2 ? "cloudy" : "clear";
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
  score -= hour.rain * 0.9;
  score -= Math.max(0, plan.coldest - hour.feels, hour.feels - plan.warmest) * 4;
  score -= Math.max(0, hour.wind - plan.windLimit) * 2;
  if (!hour.isDay) score -= 40;
  if (hour.code >= 95) score -= 50; // thunderstorms are never a good idea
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

// Open-Meteo sends one list per measurement. Turn them into one object per hour.
function getHours() {
  const h = weather.hourly;
  const thisHour = weather.current.time.slice(0, 13); // so 9:15 still includes the 9:00 card
  return h.time
    .map((time, i) => ({
      time,
      temp: h.temperature_2m[i],
      feels: h.apparent_temperature[i],
      rain: h.precipitation_probability[i] ?? 0,
      humidity: h.relative_humidity_2m[i],
      wind: h.wind_speed_10m[i],
      uv: h.uv_index[i] ?? 0,
      code: h.weather_code[i],
      isDay: h.is_day[i] === 1
    }))
    .filter(hour => hour.time.slice(0, 13) >= thisHour)
    .slice(0, 24);
}

// ---------- Formatting ----------
// Times arrive in the city's own local time, so we format them without converting.
function formatTime(value, options = { hour: "numeric" }) {
  return new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(new Date(value + "Z"));
}
const clock = value => formatTime(value, { hour: "numeric", minute: "2-digit" });

function degrees(celsius) {
  if (celsius === null || celsius === undefined) return "--";
  return Math.round(unit === "fahrenheit" ? celsius * 9 / 5 + 32 : celsius) + "°";
}
const degreesWithUnit = celsius => degrees(celsius) + (unit === "fahrenheit" ? "F" : "C");

// ---------- Drawing the page ----------
function setStatus(message, isError = false) {
  byId("status-message").textContent = message;
  byId("status-message").classList.toggle("error", isError);
}

// Create an element with a class and some text.
function make(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function render() {
  if (!weather) return;
  renderCurrent();
  renderPlanner();
  renderForecast();
}

function renderCurrent() {
  const now = weather.current;
  const today = weather.daily;
  const [label, icon] = describe(now.weather_code, now.is_day);

  document.body.dataset.sky = skyFor(now.weather_code);
  document.body.dataset.time = now.is_day === 0 ? "night" : "day";

  byId("current-city").textContent = placeLabel(place);
  byId("local-date").textContent =
    formatTime(now.time, { weekday: "long", month: "long", day: "numeric" }) + " · " + clock(now.time);
  byId("temperature").textContent = degrees(now.temperature_2m);
  byId("condition").textContent = label;
  byId("weather-visual").textContent = icon;
  byId("feels-like").textContent = "Feels like " + degreesWithUnit(now.apparent_temperature);

  byId("today-range").textContent = degrees(today.temperature_2m_max[0]) + " / " + degrees(today.temperature_2m_min[0]);
  byId("rain-chance").textContent = (today.precipitation_probability_max[0] ?? 0) + "%";
  byId("wind-speed").textContent = Math.round(now.wind_speed_10m) + " km/h";
  byId("humidity").textContent = now.relative_humidity_2m + "%";

  const uv = today.uv_index_max[0] ?? 0;
  byId("uv-index").textContent = uv.toFixed(1);
  byId("uv-label").textContent = uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : uv < 11 ? "Very high" : "Extreme";
  byId("cloud-cover").textContent = now.cloud_cover + "%";
  byId("pressure").textContent = Math.round(now.pressure_msl) + " hPa";

  byId("sunrise").textContent = clock(today.sunrise[0]);
  byId("sunset").textContent = clock(today.sunset[0]);
  moveSun(now.time, today.sunrise[0], today.sunset[0]);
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

function renderPlanner() {
  const plan = activities[activity];
  const hours = getHours();
  const scores = hours.map(hour => scoreHour(hour, plan));
  const best = findBestWindow(scores, plan.hours);
  const window = hours.slice(best.start, best.start + plan.hours);

  // Work out the words: "5 PM to 7 PM tomorrow"
  const first = window[0].time;
  const endTime = new Date(Date.parse(window.at(-1).time + "Z") + 3600000).toISOString().slice(0, 16);
  const tomorrow = first.slice(0, 10) > weather.current.time.slice(0, 10) ? " tomorrow" : "";
  const when = (best.start === 0 ? "Now" : formatTime(first)) + " to " + formatTime(endTime) + tomorrow;

  const isPoor = best.score < 45;
  const stayIn = best.score < 20;
  byId("plan-title").textContent = isPoor ? "Not a good day for " + plan.name : "Best time for " + plan.name;
  byId("plan-answer").textContent = stayIn ? "Stay in" : when;
  byId("plan-reason").textContent =
    (stayIn ? "Even the best hours look bad: " : isPoor ? "This is the least bad time: " : "") +
    Math.round(Math.max(...window.map(hour => hour.rain))) + "% chance of rain, feels like " +
    degreesWithUnit(average(window.map(hour => hour.feels))) + ", wind " +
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
  const [label, icon] = describe(hour.code, hour.isDay ? 1 : 0);
  const card = make("article", isBest ? "hour-card best" : "hour-card");
  const iconBox = make("span", "hour-icon", icon);
  iconBox.setAttribute("aria-hidden", "true");
  card.append(
    make("span", "hour-time", isNow ? "Now" : formatTime(hour.time)),
    iconBox,
    make("span", "sr-only", label + (isBest ? ", best time" : "")),
    make("strong", "hour-temp", degrees(hour.temp)),
    make("span", "hour-rain", hour.rain + "% rain"),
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

function renderForecast() {
  const daily = weather.daily;
  byId("forecast-row").replaceChildren(...daily.time.map((date, i) => {
    const [label, icon] = describe(daily.weather_code[i]);
    const card = make("article", i === 0 ? "forecast-card today" : "forecast-card");
    const iconBox = make("span", "forecast-icon", icon);
    iconBox.setAttribute("aria-hidden", "true");
    const temps = make("p", "forecast-temps");
    temps.append(
      make("span", "high", degrees(daily.temperature_2m_max[i])), " ",
      make("span", "low", degrees(daily.temperature_2m_min[i]))
    );
    card.append(
      make("h3", "forecast-day", i === 0 ? "Today" : formatTime(date + "T12:00", { weekday: "short" })),
      iconBox,
      make("p", "forecast-condition", label),
      temps
    );
    return card;
  }));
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
  setStatus(message + (weather ? "" : " Showing sample data."), true);
}

async function loadWeather(city) {
  const request = ++latestRequest;
  byId("refresh-button").disabled = true;
  setStatus("Getting the forecast for " + city.name + "…");
  try {
    const data = await getJSON(FORECAST_API + "?" + new URLSearchParams({
      latitude: city.latitude,
      longitude: city.longitude,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,cloud_cover,pressure_msl",
      hourly: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,uv_index,is_day",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
      timezone: "auto",
      forecast_days: 7,
      forecast_hours: 24
    }));
    if (request !== latestRequest) return; // the visitor has already picked another city
    weather = data;
    place = city;
    document.querySelectorAll("[data-unit], [data-activity], #share-button").forEach(button => { button.disabled = false; });
    render();
    rememberPlace();
    setStatus("Live forecast updated at " + clock(data.current.time) + " local time");
  } catch (error) {
    if (request === latestRequest) showProblem(error);
  } finally {
    if (request === latestRequest) byId("refresh-button").disabled = false;
  }
}

async function searchAndLoad(query) {
  const request = ++latestRequest;
  setStatus("Searching for " + query + "…");
  try {
    const [city] = await findCities(query, 1);
    if (request !== latestRequest) return;
    if (!city) throw new Error("We couldn't find that place. Try another city name.");
    await loadWeather(city);
  } catch (error) {
    if (request === latestRequest) showProblem(error);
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
  clearTimeout(typingTimer);
  const query = searchInput.value.trim();
  if (query.length < 2) return closeSuggestions();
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

searchInput.addEventListener("blur", closeSuggestions);

// ---------- Buttons ----------
byId("weather-search").addEventListener("submit", event => {
  event.preventDefault();
  if (highlighted >= 0) return chooseSuggestion(highlighted);
  const query = searchInput.value.trim();
  searchInput.value = "";
  closeSuggestions();
  if (query) searchAndLoad(query);
});

document.querySelectorAll("[data-city]").forEach(button => {
  button.addEventListener("click", () => searchAndLoad(button.dataset.city));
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
// Use the city in a shared link, then the last city viewed, then Lagos.
function start() {
  const city = placeFromLink() || load("place");
  return city ? loadWeather(city) : searchAndLoad("Lagos");
}

if (load("unit") === "fahrenheit") { unit = "fahrenheit"; press("unit", unit); }
if (Object.hasOwn(activities, load("activity"))) { activity = load("activity"); press("activity", activity); }
start();
