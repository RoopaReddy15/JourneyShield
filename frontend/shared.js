"use strict";
const $ = id=>document.getElementById(id);
const SERVICES = [
 {id:"mobility",icon:"🚆",title:"Mobility hub",description:"Transport alternatives, stations and booking providers."},
 {id:"stay",icon:"🏨",title:"Stay finder",description:"Find accommodation when a connection is missed."},
 {id:"care",icon:"✚",title:"Care finder",description:"Search for hospitals, clinics and pharmacies."},
 {id:"guardian",icon:"🛡",title:"Travel guardian",description:"Climate advisories and practical travel precautions."},
 {id:"emergency",icon:"☎",title:"Emergency assistance",description:"Find emergency contacts and share a location link."},
 {id:"essentials",icon:"☕",title:"Nearby essentials",description:"Find food, shelter, supplies and other services."}
];
function make(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
function maps(query){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query);}
function serviceURL(id,city){return "assistance.html?"+new URLSearchParams({service:id,city:city||""});}
function link(text,url,cls="text-link"){const el=make("a",cls,text);el.href=url;if(/^https:\/\//.test(url)){el.target="_blank";el.rel="noopener noreferrer";}return el;}
function serviceCard(service,city){const a=link("",serviceURL(service.id,city),"service-card");a.append(make("span","service-icon",service.icon),make("h3","",service.title),make("p","",service.description),make("span","text-link","Explore ↗"));return a;}
function labelWeather(code){
 if(code===0)return "Clear sky";if([1,2,3].includes(code))return "Cloudy";if([45,48].includes(code))return "Fog";
 if(code>=51&&code<=57)return "Drizzle";if(code>=61&&code<=67)return "Rain";if([71,73,75,77,85,86].includes(code))return "Snow";
 if(code>=80&&code<=82)return "Rain showers";if(code>=95)return "Thunderstorm";return "Other conditions";
}
function themeFor(weather){if(!weather)return "dark";const c=weather.weather_code;
 if(c>=95)return "storm";if([45,48].includes(c)||(typeof weather.visibility==='number'&&weather.visibility<1000))return "fog";if([71,73,75,77,85,86].includes(c))return "snow";
 if(c>=51&&c<=82)return "rain";if([1,2,3].includes(c))return "cloudy";if(c===0)return weather.is_day===1?"sunny":"night";return "dark";}
const VALID_THEMES=["auto","dark","light","fog","sunny","rain","snow","storm","cloudy"];
function readTheme(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
function saveTheme(key,value){try{localStorage.setItem(key,value);}catch{}}
function applyTheme(){const selected=$("theme")?.value||"auto";const auto=readTheme("js-weather","dark");document.documentElement.dataset.theme=selected==="auto"?auto:selected;saveTheme("js-theme",selected);}
function setWeatherTheme(weather){saveTheme("js-weather",themeFor(weather));applyTheme();}
if($("theme")){let selected=readTheme("js-theme","auto");$("theme").value=VALID_THEMES.includes(selected)?selected:"auto";$("theme").addEventListener("change",applyTheme);applyTheme();}
