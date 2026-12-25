const API_BASE = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_BASE = "https://geocoding-api.open-meteo.com/v1/search";

const elements = {
  form: document.querySelector("#weather-search"),
  input: document.querySelector("#city-search"),
  locationButton: document.querySelector("#location-button"),
  status: document.querySelector("#status-message"),
  city: document.querySelector("#current-city"),
  date: document.querySelector("#local-date"),
  temperature: document.querySelector("#temperature"),
  condition: document.querySelector("#condition"),
  feels: document.querySelector("#feels-like"),
  metricFeels: document.querySelector("#metric-feels"),
  wind: document.querySelector("#wind-speed"),
  humidity: document.querySelector("#humidity"),
  rain: document.querySelector("#rain-chance"),
  visual: document.querySelector("#weather-visual"),
  sunrise: document.querySelector("#sunrise"),
  sunset: document.querySelector("#sunset"),
  note: document.querySelector("#outlook-note"),
  forecast: document.querySelector("#forecast-grid"),
  unitButtons: document.querySelectorAll("[data-unit]")
};

let unit = "celsius";
let latestWeather = null;
let latestPlace = null;

const weatherDescriptions = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"], 2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"], 45: ["Fog", "🌫️"], 48: ["Depositing rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"], 75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"], 80: ["Rain showers", "🌦️"], 81: ["Rain showers", "🌧️"],
  82: ["Heavy rain showers", "⛈️"], 85: ["Snow showers", "🌨️"], 86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"], 99: ["Thunderstorm with hail", "⛈️"]
};

function describeWeather(code) {
  return weatherDescriptions[code] || ["Conditions unavailable", "🌡️"];
}

function displayTemperature(value) {
  const converted = unit === "fahrenheit" ? (value * 9) / 5 + 32 : value;
  return Math.round(converted);
}

function displayWind(value) {
  const converted = unit === "fahrenheit" ? value * 0.621371 : value;
  return `${Math.round(converted)} ${unit === "fahrenheit" ? "mph" : "km/h"}`;
}

function formatTime(value, timezone) {
  if (!value) return "--:--";
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date(value));
}

function setStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle("error", isError);
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("The weather service could not complete that request. Please try again.");
  return response.json();
}

async function searchCity(query) {
  const places = await fetchJson(`${GEOCODING_BASE}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
  if (!places.results?.length) throw new Error("We couldn't find that city. Check the spelling and try again.");
  return places.results[0];
}

async function loadWeather(place) {
  setStatus(`Loading live weather for ${place.name}…`);
  elements.forecast.setAttribute("aria-busy", "true");
  const params = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
    hourly: "precipitation_probability",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "7"
  });

  try {
    const data = await fetchJson(`${API_BASE}?${params}`);
    latestWeather = data;
    latestPlace = place;
    renderWeather();
    setStatus(`Updated with live weather data · ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
  } finally {
    elements.forecast.setAttribute("aria-busy", "false");
  }
}

function renderWeather() {
  if (!latestWeather || !latestPlace) return;
  const { current, daily, hourly, timezone } = latestWeather;
  const [description, icon] = describeWeather(current.weather_code);
  const temp = displayTemperature(current.temperature_2m);
  const feels = displayTemperature(current.apparent_temperature);
  const cityParts = [latestPlace.name, latestPlace.admin1, latestPlace.country].filter((part, index, all) => part && all.indexOf(part) === index);
  elements.city.textContent = cityParts.join(", ");
  elements.date.textContent = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date(current.time));
  elements.temperature.innerHTML = `${temp}<span>°</span>`;
  elements.condition.textContent = description;
  elements.feels.textContent = `Feels like ${feels}°${unit === "fahrenheit" ? "F" : "C"}`;
  elements.metricFeels.textContent = `${feels}°${unit === "fahrenheit" ? "F" : "C"}`;
  elements.wind.textContent = displayWind(current.wind_speed_10m);
  elements.humidity.textContent = `${current.relative_humidity_2m}%`;
  const currentHour = new Date(current.time).getHours();
  const rainChance = hourly?.precipitation_probability?.[currentHour] ?? daily.precipitation_probability_max[0] ?? 0;
  elements.rain.textContent = `${rainChance}%`;
  elements.visual.textContent = icon;
  elements.sunrise.textContent = formatTime(daily.sunrise[0], timezone);
  elements.sunset.textContent = formatTime(daily.sunset[0], timezone);
  const high = displayTemperature(daily.temperature_2m_max[0]);
  const low = displayTemperature(daily.temperature_2m_min[0]);
  elements.note.textContent = `${description} today, with a high of ${high}° and a low of ${low}°. Rain chance reaches ${daily.precipitation_probability_max[0] ?? 0}%.`;
  elements.forecast.innerHTML = daily.time.map((date, index) => {
    const [dayDescription, dayIcon] = describeWeather(daily.weather_code[index]);
    const dayName = index === 0 ? "TODAY" : new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).toUpperCase();
    return `<article class="forecast-card ${index === 0 ? "today" : ""}">
      <p class="forecast-day">${dayName}</p>
      <span class="forecast-icon" aria-hidden="true">${dayIcon}</span>
      <p class="forecast-condition">${dayDescription}</p>
      <div class="forecast-temps"><span>${displayTemperature(daily.temperature_2m_max[index])}°</span><span class="low">${displayTemperature(daily.temperature_2m_min[index])}°</span></div>
    </article>`;
  }).join("");
}

async function handleSearch(event) {
  event.preventDefault();
  const query = elements.input.value.trim();
  if (!query) {
    setStatus("Enter a city name to search.", true);
    elements.input.focus();
    return;
  }
  try {
    setStatus(`Finding ${query}…`);
    const place = await searchCity(query);
    await loadWeather(place);
  } catch (error) {
    setStatus(error.message || "Something went wrong. Please try again.", true);
  }
}

async function useCurrentLocation() {
  if (!navigator.geolocation) {
    setStatus("Location services are not supported by this browser. Search for a city instead.", true);
    return;
  }
  elements.locationButton.disabled = true;
  setStatus("Requesting your location…");
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    try {
      await loadWeather({ name: "Your location", latitude: coords.latitude, longitude: coords.longitude });
    } catch (error) {
      setStatus(error.message || "Could not load weather for your location.", true);
    } finally {
      elements.locationButton.disabled = false;
    }
  }, () => {
    setStatus("Location access was unavailable. You can search for a city instead.", true);
    elements.locationButton.disabled = false;
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
}

elements.form.addEventListener("submit", handleSearch);
elements.locationButton.addEventListener("click", useCurrentLocation);
elements.unitButtons.forEach(button => {
  button.addEventListener("click", () => {
    unit = button.dataset.unit;
    elements.unitButtons.forEach(option => {
      const active = option === button;
      option.classList.toggle("active", active);
      option.setAttribute("aria-pressed", String(active));
    });
    renderWeather();
  });
});

(async function init() {
  try {
    const place = await searchCity("Lagos");
    await loadWeather(place);
  } catch (error) {
    setStatus(error.message || "Weather could not be loaded. Please search for a city.", true);
  }
})();
