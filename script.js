const searchForm = document.querySelector("#weather-search");
const cityInput = document.querySelector("#city-search");
const cityHeading = document.querySelector("#current-heading");
const feedback = document.querySelector("#search-feedback");

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (!city) {
    feedback.textContent = "Please enter a city name to search.";
    cityInput.focus();
    return;
  }

  // Week 1 is a static layout milestone. Live weather data can be connected later.
  cityHeading.textContent = `${city}, Sample location`;
  feedback.textContent = `Showing the sample dashboard for ${city}. Live weather data is not connected yet.`;
});
