const API_BASE = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_BASE = "https://geocoding-api.open-meteo.com/v1/search";
const $ = selector => document.querySelector(selector);
const ui = {
 form:$("#weather-search"),input:$("#city-search"),location:$("#location-button"),refresh:$("#refresh-button"),status:$("#status-message"),
 city:$("#current-city"),date:$("#local-date"),temperature:$("#temperature"),condition:$("#condition"),feels:$("#feels-like"),visual:$("#weather-visual"),
 range:$("#today-range"),rain:$("#rain-chance"),wind:$("#wind-speed"),humidity:$("#humidity"),hourly:$("#hourly-row"),
 forecast:$("#forecast-row"),arcSun:$("#arc-sun"),uv:$("#uv-index"),uvLabel:$("#uv-label"),clouds:$("#cloud-cover"),pressure:$("#pressure"),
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
// Match a weather code to one of the hero skies in style.css.
function skyFor(code){
 if(code>=95)return "storm";
 if((code>=71&&code<=77)||code===85||code===86)return "snow";
 if(code>=51)return "rain";
 if(code>=45)return "fog";
 return code>=2?"cloudy":"clear";
}
function describe(code,isDay=1){
 const [label,icon]=conditions[code]||["Conditions unavailable","🌡️"];
 return [label,isDay===0&&code<=1?"🌙":isDay===0&&code===2?"☁️":icon];
}
function temp(value){if(value===null||value===undefined||Number.isNaN(Number(value)))return "--";return Math.round(unit==="fahrenheit"?value*9/5+32:value);}
function suffix(){return unit==="fahrenheit"?"°F":"°C";}
function formatTime(value,zone,options={hour:"numeric"}){if(!value)return "--";try{const stable=value.endsWith("Z")?value:value+"Z";return new Intl.DateTimeFormat("en",{...options,timeZone:"UTC"}).format(new Date(stable));}catch{return value.slice(11,16);}}
function formatDate(value,zone){return formatTime(value+"T12:00:00Z",zone,{weekday:"long",month:"long",day:"numeric"});}
function status(message,error=false){ui.status.textContent=message;ui.status.classList.toggle("error",error);}
// Explain what went wrong and what the page is still showing.
function problem(error){
 const message=error instanceof TypeError?"Could not reach the weather service. Check your connection and try again.":error.message;
 return message+(weather?"":" Showing sample data.");
}
async function getJSON(url){const response=await fetch(url);if(!response.ok)throw new Error("Weather data is temporarily unavailable. Please try again.");return response.json();}
async function findCity(query){const data=await getJSON(GEOCODING_BASE+"?name="+encodeURIComponent(query)+"&count=8&language=en&format=json");if(!data.results||!data.results.length)throw new Error("We couldn't find that place. Try another city name.");return data.results[0];}
async function loadWeather(nextPlace){
 const request=++activeRequest;ui.refresh.disabled=true;status("Getting the latest forecast for "+nextPlace.name+"…");
 const params=new URLSearchParams({latitude:nextPlace.latitude,longitude:nextPlace.longitude,
 current:"temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover,pressure_msl",
 hourly:"temperature_2m,precipitation_probability,weather_code,is_day",
 daily:"weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
 timezone:"auto",forecast_days:"7",forecast_hours:"24"});
 try{const data=await getJSON(API_BASE+"?"+params);if(request!==activeRequest)return;weather=data;place=nextPlace;render();status("Live forecast updated · "+formatTime(data.current.time,data.timezone,{hour:"numeric",minute:"2-digit"})+" local time");}
 finally{if(request===activeRequest)ui.refresh.disabled=false;}
}
function render(){
 if(!weather||!place)return;
 const c=weather.current,d=weather.daily,h=weather.hourly,z=weather.timezone,condition=describe(c.weather_code,c.is_day),unitLabel=suffix();
 const names=[place.name,place.admin1,place.country].filter((part,index,array)=>part&&array.indexOf(part)===index);
 ui.city.textContent=names.join(", ");ui.date.textContent=formatDate(c.time.slice(0,10),z)+" · "+formatTime(c.time,z,{hour:"numeric",minute:"2-digit"});
 ui.temperature.textContent=temp(c.temperature_2m)+"°";ui.condition.textContent=condition[0];ui.visual.textContent=condition[1];
 ui.feels.textContent="Feels like "+temp(c.apparent_temperature)+unitLabel;
 document.body.dataset.sky=skyFor(c.weather_code);document.body.dataset.time=c.is_day===0?"night":"day";
 ui.range.textContent=temp(d.temperature_2m_max[0])+"° / "+temp(d.temperature_2m_min[0])+"°";
 ui.rain.textContent=(d.precipitation_probability_max[0]??0)+"%";ui.wind.textContent=Math.round(c.wind_speed_10m)+" km/h";ui.humidity.textContent=c.relative_humidity_2m+"%";
 const uv=d.uv_index_max[0]??0;ui.uv.textContent=Number(uv).toFixed(1);
 ui.uvLabel.textContent=uv<3?"Low":uv<6?"Moderate":uv<8?"High":uv<11?"Very high":"Extreme";
 ui.clouds.textContent=c.cloud_cover+"%";ui.pressure.textContent=Math.round(c.pressure_msl)+" hPa";
 ui.sunrise.textContent=formatTime(d.sunrise[0],z,{hour:"numeric",minute:"2-digit"});ui.sunset.textContent=formatTime(d.sunset[0],z,{hour:"numeric",minute:"2-digit"});
 ui.unitButtons.forEach(button=>{button.disabled=false;});
 moveSun(c.time,d.sunrise[0],d.sunset[0]);renderHourly(h,z);renderForecast(d,z);
}
// Place the sun along the curve drawn in index.html (M30 150 Q200 -90 370 150).
function moveSun(now,sunrise,sunset){
 const [n,start,end]=[now,sunrise,sunset].map(value=>Date.parse(value+"Z"));
 const t=(n-start)/(end-start),up=t>=0&&t<=1;
 ui.arcSun.setAttribute("visibility",up?"visible":"hidden");
 if(!up)return;
 ui.arcSun.setAttribute("cx",30+340*t);
 ui.arcSun.setAttribute("cy",150-480*t*(1-t));
}
function renderHourly(hourly,zone){
 // Compare whole hours, so 9:15 starts at the 9:00 card instead of skipping it.
 const now=weather.current.time.slice(0,13);let start=hourly.time.findIndex(value=>value.slice(0,13)>=now);if(start<0)start=0;
 ui.hourly.innerHTML=hourly.time.slice(start,start+24).map((value,index)=>{
 const i=start+index,condition=describe(hourly.weather_code[i],hourly.is_day?.[i]),time=index===0?"Now":formatTime(value,zone,{hour:"numeric"});
 return '<article class="hour-card"><span class="hour-time">'+time+'</span><span class="hour-icon" aria-hidden="true">'+condition[1]+'</span><strong class="hour-temp">'+temp(hourly.temperature_2m[i])+'°</strong><span class="hour-rain">'+(hourly.precipitation_probability[i]??0)+'% rain</span><span class="sr-only">'+condition[0]+'</span></article>';
 }).join("");
}
function renderForecast(daily,zone){
 ui.forecast.innerHTML=daily.time.map((date,index)=>{
 const condition=describe(daily.weather_code[index]),day=index===0?"Today":formatTime(date+"T12:00:00",zone,{weekday:"short"});
 return '<article class="forecast-card '+(index===0?"today":"")+'"><h3 class="forecast-day">'+day+'</h3><span class="forecast-icon" aria-hidden="true">'+condition[1]+'</span><p class="forecast-condition">'+condition[0]+'</p><p class="forecast-temps"><span class="high">'+temp(daily.temperature_2m_max[index])+'°</span> <span class="low">'+temp(daily.temperature_2m_min[index])+'°</span></p></article>';
 }).join("");
}
async function searchAndLoad(query){try{status("Searching for "+query+"…");const result=await findCity(query);await loadWeather(result);}catch(error){status(problem(error),true);}}
ui.form.addEventListener("submit",event=>{event.preventDefault();const query=ui.input.value.trim();if(query)searchAndLoad(query);});
document.querySelectorAll("[data-city]").forEach(button=>button.addEventListener("click",()=>searchAndLoad(button.dataset.city)));
ui.location.addEventListener("click",()=>{
 if(!navigator.geolocation){status("Location is not supported in this browser. Search for a city instead.",true);return;}
 ui.location.disabled=true;status("Waiting for location permission…");
 navigator.geolocation.getCurrentPosition(async position=>{
  try{await loadWeather({name:"Your location",latitude:position.coords.latitude,longitude:position.coords.longitude});}
  catch(error){status(problem(error),true);}
  finally{ui.location.disabled=false;}
 },()=>{status("Location access was unavailable. You can search for a city instead.",true);ui.location.disabled=false;},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
});
ui.refresh.addEventListener("click",()=>{if(place)loadWeather(place).catch(error=>status(problem(error),true));else searchAndLoad("Lagos");});
ui.unitButtons.forEach(button=>button.addEventListener("click",()=>{
 unit=button.dataset.unit;ui.unitButtons.forEach(option=>{const selected=option===button;option.classList.toggle("active",selected);option.setAttribute("aria-pressed",String(selected));});render();
}));
(async()=>{await searchAndLoad("Lagos");})();
