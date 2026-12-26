const API_BASE = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_BASE = "https://geocoding-api.open-meteo.com/v1/search";
const $ = selector => document.querySelector(selector);
const ui = {
 form:$("#weather-search"),input:$("#city-search"),location:$("#location-button"),refresh:$("#refresh-button"),status:$("#status-message"),
 city:$("#current-city"),date:$("#local-date"),temperature:$("#temperature"),condition:$("#condition"),feels:$("#feels-like"),visual:$("#weather-visual"),
 range:$("#today-range"),rain:$("#rain-chance"),wind:$("#wind-speed"),humidity:$("#humidity"),caption:$("#hero-caption"),hourly:$("#hourly-strip"),
 forecast:$("#forecast-grid"),metricFeels:$("#metric-feels"),uv:$("#uv-index"),uvLabel:$("#uv-label"),clouds:$("#cloud-cover"),pressure:$("#pressure"),
 sunrise:$("#sunrise"),sunset:$("#sunset"),unitButtons:document.querySelectorAll("[data-unit]")
};
let unit="celsius",weather=null,place=null,activeRequest=0;
const conditions={
 0:["Clear sky","☀️"],1:["Mainly clear","🌤️"],2:["Partly cloudy","⛅"],3:["Overcast","☁️"],45:["Fog","🌫️"],48:["Rime fog","🌫️"],
 51:["Light drizzle","🌦️"],53:["Drizzle","🌦️"],55:["Heavy drizzle","🌧️"],56:["Freezing drizzle","🌧️"],57:["Freezing drizzle","🌧️"],
 61:["Light rain","🌦️"],63:["Rain","🌧️"],65:["Heavy rain","🌧️"],66:["Freezing rain","🌧️"],67:["Heavy freezing rain","🌧️"],
 71:["Light snow","🌨️"],73:["Snow","🌨️"],75:["Heavy snow","❄️"],77:["Snow grains","🌨️"],80:["Rain showers","🌦️"],
 81:["Rain showers","🌧️"],82:["Heavy showers","⛈️"],85:["Snow showers","🌨️"],86:["Heavy snow showers","❄️"],
 95:["Thunderstorm","⛈️"],96:["Thunderstorm with hail","⛈️"],99:["Thunderstorm with hail","⛈️"]
};
function describe(code){return conditions[code]||["Conditions unavailable","🌡️"];}
function temp(value){if(value===null||value===undefined||Number.isNaN(Number(value)))return "--";return Math.round(unit==="fahrenheit"?value*9/5+32:value);}
function suffix(){return unit==="fahrenheit"?"°F":"°C";}
function formatTime(value,zone,options={hour:"numeric"}){if(!value)return "--";try{const stable=value.endsWith("Z")?value:value+"Z";return new Intl.DateTimeFormat("en",{...options,timeZone:"UTC"}).format(new Date(stable));}catch{return value.slice(11,16);}}
function formatDate(value,zone){return formatTime(value+"T12:00:00Z",zone,{weekday:"long",month:"long",day:"numeric"});}
function status(message,error=false){ui.status.textContent=message;ui.status.classList.toggle("error",error);}
async function getJSON(url){const response=await fetch(url);if(!response.ok)throw new Error("Weather data is temporarily unavailable. Please try again.");return response.json();}
async function findCity(query){const data=await getJSON(GEOCODING_BASE+"?name="+encodeURIComponent(query)+"&count=8&language=en&format=json");if(!data.results||!data.results.length)throw new Error("We couldn't find that place. Try another city name.");return data.results[0];}
async function loadWeather(nextPlace){
 const request=++activeRequest;ui.refresh.disabled=true;status("Getting the latest forecast for "+nextPlace.name+"…");
 const params=new URLSearchParams({latitude:nextPlace.latitude,longitude:nextPlace.longitude,
 current:"temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover,pressure_msl",
 hourly:"temperature_2m,precipitation_probability,weather_code",
 daily:"weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
 timezone:"auto",forecast_days:"7",forecast_hours:"24"});
 try{const data=await getJSON(API_BASE+"?"+params);if(request!==activeRequest)return;weather=data;place=nextPlace;render();status("Live forecast updated · "+formatTime(data.current.time,data.timezone,{hour:"numeric",minute:"2-digit"})+" local time");}
 finally{if(request===activeRequest)ui.refresh.disabled=false;}
}
function render(){
 if(!weather||!place)return;
 const c=weather.current,d=weather.daily,h=weather.hourly,z=weather.timezone,condition=describe(c.weather_code),unitLabel=suffix();
 const names=[place.name,place.admin1,place.country].filter((part,index,array)=>part&&array.indexOf(part)===index);
 ui.city.textContent=names.join(", ");ui.date.textContent=formatDate(c.time.slice(0,10),z)+" · "+formatTime(c.time,z,{hour:"numeric",minute:"2-digit"});
 ui.temperature.innerHTML=temp(c.temperature_2m)+'<span>°</span>';ui.condition.textContent=condition[0];ui.visual.textContent=condition[1];
 ui.feels.textContent="Feels like "+temp(c.apparent_temperature)+unitLabel;ui.metricFeels.textContent=temp(c.apparent_temperature)+unitLabel;
 ui.range.textContent=temp(d.temperature_2m_max[0])+"° / "+temp(d.temperature_2m_min[0])+"°";
 ui.rain.textContent=(d.precipitation_probability_max[0]??0)+"%";ui.wind.textContent=Math.round(c.wind_speed_10m)+" km/h";ui.humidity.textContent=c.relative_humidity_2m+"%";
 ui.caption.textContent=condition[0]+" today. "+(d.precipitation_probability_max[0]>=50?"Keep an eye on the chance of rain.":"A little planning goes a long way.");
 const uv=d.uv_index_max[0]??0;ui.uv.textContent=Number(uv).toFixed(1);
 ui.uvLabel.textContent=uv<3?"Low UV exposure":uv<6?"Moderate UV exposure":uv<8?"High UV exposure":uv<11?"Very high UV exposure":"Extreme UV exposure";
 ui.clouds.textContent=c.cloud_cover+"%";ui.pressure.textContent=Math.round(c.pressure_msl)+" hPa";
 ui.sunrise.textContent=formatTime(d.sunrise[0],z,{hour:"numeric",minute:"2-digit"});ui.sunset.textContent=formatTime(d.sunset[0],z,{hour:"numeric",minute:"2-digit"});
 renderHourly(h,z);renderForecast(d,z);
}
function renderHourly(hourly,zone){
 const now=weather.current.time;let start=hourly.time.findIndex(value=>value>=now);if(start<0)start=0;
 ui.hourly.innerHTML=hourly.time.slice(start,start+24).map((value,index)=>{
 const i=start+index,condition=describe(hourly.weather_code[i]),time=index===0?"NOW":formatTime(value,zone,{hour:"numeric"});
 return '<article class="hour-card"><span class="hour-time">'+time+'</span><span class="hour-icon" aria-hidden="true">'+condition[1]+'</span><strong class="hour-temp">'+temp(hourly.temperature_2m[i])+'°</strong><span class="hour-rain">☂ '+(hourly.precipitation_probability[i]??0)+'%</span><span class="sr-only">'+condition[0]+'</span></article>';
 }).join("");
}
function renderForecast(daily,zone){
 ui.forecast.innerHTML=daily.time.map((date,index)=>{
 const condition=describe(daily.weather_code[index]),day=index===0?"TODAY":formatTime(date+"T12:00:00",zone,{weekday:"short"}).toUpperCase();
 return '<article class="forecast-card '+(index===0?"today":"")+'"><span class="forecast-day">'+day+'</span><span class="forecast-icon" aria-hidden="true">'+condition[1]+'</span><span class="forecast-condition">'+condition[0]+'</span><div class="forecast-temps"><span>'+temp(daily.temperature_2m_max[index])+'°</span><span class="low">'+temp(daily.temperature_2m_min[index])+'°</span></div></article>';
 }).join("");
}
async function searchAndLoad(query){try{status("Searching for "+query+"…");const result=await findCity(query);await loadWeather(result);}catch(error){status(error.message||"Something went wrong. Please try again.",true);}}
ui.form.addEventListener("submit",event=>{event.preventDefault();const query=ui.input.value.trim();if(query)searchAndLoad(query);});
document.querySelectorAll("[data-city]").forEach(button=>button.addEventListener("click",()=>searchAndLoad(button.dataset.city)));
ui.location.addEventListener("click",()=>{
 if(!navigator.geolocation){status("Location is not supported in this browser. Search for a city instead.",true);return;}
 ui.location.disabled=true;status("Waiting for location permission…");
 navigator.geolocation.getCurrentPosition(async position=>{
  try{await loadWeather({name:"Your location",latitude:position.coords.latitude,longitude:position.coords.longitude});}
  catch(error){status(error.message||"Could not load weather for your location.",true);}
  finally{ui.location.disabled=false;}
 },()=>{status("Location access was unavailable. You can search for a city instead.",true);ui.location.disabled=false;},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
});
ui.refresh.addEventListener("click",()=>{if(place)loadWeather(place).catch(error=>status(error.message,true));});
ui.unitButtons.forEach(button=>button.addEventListener("click",()=>{
 unit=button.dataset.unit;ui.unitButtons.forEach(option=>{const selected=option===button;option.classList.toggle("active",selected);option.setAttribute("aria-pressed",String(selected));});render();
}));
(async()=>{await searchAndLoad("Lagos");})();