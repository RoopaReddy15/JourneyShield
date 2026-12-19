"use strict";
const citySeeds=[
 ["Kadapa","Andhra Pradesh",14.4753,78.8355,["cuddapah","kadapa","kdp"]],
 ["Kurnool","Andhra Pradesh",15.8281,78.0373,["kurnool"]],
 ["Hyderabad","Telangana",17.385,78.4867,["hyd","hyderabad","hyderbad"]],
 ["Hyderabad Airport","Telangana",17.2403,78.4294,["rgia","airport","hyd airport"]],
 ["Visakhapatnam","Andhra Pradesh",17.6868,83.2185,["vizag","vishakhapatnam","visakapatnam","visakhapatnam","vskp"]],
 ["Vijayawada","Andhra Pradesh",16.5062,80.648,["vijaywada","bezawada","bza"]],
 ["Tirupati","Andhra Pradesh",13.6288,79.4192,["tirupathi","tpty"]],
 ["Chennai","Tamil Nadu",13.0827,80.2707,["madras"]],
 ["Bengaluru","Karnataka",12.9716,77.5946,["bangalore","blr"]],
 ["Secunderabad","Telangana",17.4399,78.4983,["sec","secunderbad"]],
 ["Delhi","Delhi",28.6139,77.209,["new delhi","dilli","del"]],
 ["Mumbai","Maharashtra",19.076,72.8777,["bombay","bom","mumbay"]],
 ["Kolkata","West Bengal",22.5726,88.3639,["calcutta","ccu"]],
 ["Pune","Maharashtra",18.5204,73.8567,["poona","pnq"]],
 ["Shimla","Himachal Pradesh",31.1048,77.1734,["simla"]],
 ["Manali","Himachal Pradesh",32.2396,77.1887,[]],
 ["Srinagar","Jammu and Kashmir",34.0837,74.7973,[]],
 ["Nashik","Maharashtra",19.9975,73.7898,["nasik"]],
 ["Surat","Gujarat",21.1702,72.8311,[]],
 ["Vadodara","Gujarat",22.3072,73.1812,["baroda"]],
 ["Ahmedabad","Gujarat",23.0225,72.5714,["amd","ahmadabad"]],
 ["Jaipur","Rajasthan",26.9124,75.7873,["jai"]],
 ["Chandigarh","Chandigarh",30.7333,76.7794,["ixc"]],
 ["Amritsar","Punjab",31.634,74.8723,[]],
 ["Agra","Uttar Pradesh",27.1767,78.0081,[]],
 ["Lucknow","Uttar Pradesh",26.8467,80.9462,["lko"]],
 ["Kanpur","Uttar Pradesh",26.4499,80.3319,[]],
 ["Patna","Bihar",25.5941,85.1376,[]],
 ["Bhubaneswar","Odisha",20.2961,85.8245,["bhubaneshwar","bbsr"]],
 ["Nagpur","Maharashtra",21.1458,79.0882,[]],
 ["Bhopal","Madhya Pradesh",23.2599,77.4126,[]],
 ["Indore","Madhya Pradesh",22.7196,75.8577,[]],
 ["Goa","Goa",15.4909,73.8278,["panaji","panjim"]],
 ["Mysuru","Karnataka",12.2958,76.6394,["mysore"]],
 ["Coimbatore","Tamil Nadu",11.0168,76.9558,["kovai"]],
 ["Kochi","Kerala",9.9312,76.2673,["cochin","ernakulam"]],
 ["Guwahati","Assam",26.1445,91.7362,["gauhati"]],
 ["Delhi Airport","Delhi",28.5562,77.1,["igi airport","del airport"]],
 ["Mumbai Airport","Maharashtra",19.0896,72.8656,["bom airport"]],
 ["Pune Junction","Maharashtra",18.5289,73.8748,["pune station"]]
].map(([name,admin1,latitude,longitude,aliases])=>({name,admin1,latitude,longitude,aliases}));
const norm=s=>s.trim().toLowerCase().replace(/\s+/g," ");
const cityCache=new Map();
for(const c of citySeeds)for(const k of [c.name,...c.aliases,c.name+", "+c.admin1])cityCache.set(norm(k),c);
let planPayload=null,originalRoutes=[],currentClimate=null,activeCity="Kadapa",planning=false;
const api=window.JOURNEY_API||"";
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const format=(v,unit)=>finite(v)?v.toLocaleString("en-IN")+" "+unit:"Unavailable";
function editDistance(a,b){let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}return row[b.length];}
function localMatches(query){const q=norm(query);return citySeeds.map(c=>({c,score:Math.min(...[c.name,...c.aliases].map(k=>{let s=norm(k);return s===q?0:s.startsWith(q)?1:s.includes(q)?2:editDistance(s,q)<=2&&q.length>=4?3:99;}))})).filter(x=>x.score<99).sort((a,b)=>a.score-b.score).map(x=>x.c).slice(0,6);}
async function fetchJSON(url,options={}){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);try{const res=await fetch(url,{...options,signal:controller.signal});const data=await res.json();if(!res.ok)throw Error(data.error||"Service unavailable");return data;}finally{clearTimeout(timer);}}
async function geoSearch(query){const data=await fetchJSON("https://geocoding-api.open-meteo.com/v1/search?"+new URLSearchParams({name:query,count:8,language:"en",countryCode:"IN"}));return (data.results||[]).filter(c=>c.country_code==="IN");}
function cacheLocation(c){cityCache.set(norm(c.name+", "+(c.admin1||"India")),c);}
function setupAutocomplete(id){
 const input=$(id),box=$(id+"-list");let items=[],active=-1,timer=null,seq=0;
 const close=()=>{box.hidden=true;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant");active=-1;};
 function select(c){cacheLocation(c);input.value=c.name+", "+(c.admin1||"India");input.dataset.selected="yes";++seq;close();}
 function draw(candidates){items=candidates.slice(0,8);box.replaceChildren();active=-1;items.forEach((c,i)=>{const b=make("button","suggestion",c.name+", "+(c.admin1||"India")+(c.admin2?" · "+c.admin2:""));b.type="button";b.id=id+"-option-"+i;b.setAttribute("role","option");b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",()=>select(c));box.append(b);});box.hidden=!items.length;input.setAttribute("aria-expanded",String(!!items.length));}
 input.addEventListener("input",()=>{delete input.dataset.selected;clearTimeout(timer);const n=++seq,q=input.value.trim(),local=q?localMatches(q):citySeeds.slice(0,6);draw(local);if(q.length<3)return;timer=setTimeout(async()=>{try{const remote=await geoSearch(q);if(n!==seq)return;const combined=[...local,...remote].filter((c,i,a)=>a.findIndex(x=>norm(x.name)===norm(c.name)&&norm(x.admin1||"")===norm(c.admin1||""))===i);draw(combined);}catch{/* Local suggestions remain available. */}},250);});
 input.addEventListener("keydown",e=>{if(box.hidden)return;if(e.key==="Escape"){close();return;}if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();active=active<0?(e.key==="ArrowDown"?0:items.length-1):(active+(e.key==="ArrowDown"?1:-1)+items.length)%items.length;Array.from(box.children).forEach((b,i)=>{b.classList.toggle("active",i===active);b.setAttribute("aria-selected",String(i===active));});input.setAttribute("aria-activedescendant",box.children[active].id);}if(e.key==="Enter"&&active>=0){e.preventDefault();select(items[active]);}});
 input.addEventListener("blur",()=>{++seq;clearTimeout(timer);setTimeout(close,120);});
}
async function resolveCity(value){
 const q=norm(value),known=cityCache.get(q);if(known)return known;
 let remote=[];try{remote=await geoSearch(value.split(",")[0].trim());}catch{}
 const exact=remote.filter(c=>norm(c.name)===norm(value.split(",")[0]));
 if(exact.length===1){cacheLocation(exact[0]);return exact[0];}
 const suggestions=[...localMatches(q),...remote].map(c=>c.name).filter((x,i,a)=>a.indexOf(x)===i).slice(0,4);
 throw Error("Choose a matching city from the suggestions"+(suggestions.length?". Try "+suggestions.join(", ")+".":"."));
}
async function climateAt(c){
 const query=new URLSearchParams({latitude:c.latitude,longitude:c.longitude,timezone:"auto"});
 const w="https://api.open-meteo.com/v1/forecast?"+query+"&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,visibility,is_day";
 const a="https://air-quality-api.open-meteo.com/v1/air-quality?"+query+"&current=us_aqi,pm2_5,pm10";
 const [weather,air]=await Promise.allSettled([fetchJSON(w),fetchJSON(a)]);
 return {weather:weather.status==="fulfilled"?weather.value.current:null,timezone:weather.status==="fulfilled"?weather.value.timezone:"",air:air.status==="fulfilled"?air.value.current:null,airTimezone:air.status==="fulfilled"?air.value.timezone:""};
}
function showClimate(c,result){
 const w=result.weather||{},a=result.air||{};
 $("climate-badge").textContent="Model conditions";
 $("temperature").textContent=format(w.temperature_2m,"°C");$("visibility").textContent=format(w.visibility,"m");$("humidity").textContent=format(w.relative_humidity_2m,"%");$("wind").textContent=format(w.wind_speed_10m,"km/h");
 $("conditions").textContent=finite(w.weather_code)?labelWeather(w.weather_code):"Unavailable";$("aqi").textContent=format(a.us_aqi,"US AQI");
 $("weather-status").textContent=c.name+", "+(c.admin1||"India")+" · Weather: "+(result.weather?"Open-Meteo "+w.time?.replace("T"," ")+" "+result.timezone:"unavailable")+" · Air: "+(result.air?"CAMS / Open-Meteo "+a.time?.replace("T"," ")+" "+result.airTimezone+" · PM2.5 "+format(a.pm2_5,"µg/m³")+" · PM10 "+format(a.pm10,"µg/m³"):"unavailable");
 $("hero-temperature").textContent=format(w.temperature_2m,"°C");$("hero-weather").textContent=c.name+" · "+$("conditions").textContent;
 $("hero-icon").textContent=({fog:"🌫",rain:"🌧",snow:"❄",storm:"⛈",cloudy:"☁",sunny:"☀",night:"☾",dark:"◈"})[themeFor(result.weather)]||"☁";
 setWeatherTheme(result.weather);currentClimate={temperature:w.temperature_2m,visibility:w.visibility,code:w.weather_code,aqi:a.us_aqi};
 $("climate-advice").replaceChildren(make("li","","Modeled current conditions at departure. Check official local advisories before traveling."));
}
function showDestination(c,result){const w=result.weather||{},a=result.air||{};$("destination-weather").textContent=c.name+" · "+format(w.temperature_2m,"°C")+" · "+(finite(w.weather_code)?labelWeather(w.weather_code):"Weather unavailable")+" · "+format(a.us_aqi,"US AQI")+" · "+(w.time?.replace("T"," ")||"No weather timestamp")+" "+result.timezone;}
function displayAdvice(messages){$("climate-advice").replaceChildren(...messages.map(m=>make("li","",m)));}
function renderServices(city){$("service-grid").replaceChildren(...SERVICES.map(s=>serviceCard(s,city)));}
const modeIcons={train:"🚆",bus:"🚌",cab:"🚕",flight:"✈",metro:"🚇","bike taxi":"🏍"};
const providers={train:["IRCTC","https://www.irctc.co.in/"],bus:["redBus","https://www.redbus.in/"],cab:["Uber","https://www.uber.com/in/en/"],flight:["Google Flights","https://www.google.com/travel/flights"],metro:["Transit maps",null],"bike taxi":["Rapido","https://www.rapido.bike/"]};
function renderRoute(route,i){
 const card=make("article","route-card"+(i===0?" best":""));
 card.append(make("span","eyebrow",i===0?"★ Best ranked demo match":"Alternative journey"),make("h3","",route.legs.map(l=>modeIcons[l.mode]+" "+l.mode.toUpperCase()).join(" → ")));
 card.append(make("div","route-price","₹"+route.cost.toLocaleString("en-IN")+" · "+Math.floor(route.duration/60)+"h "+(route.duration%60)+"m"),make("p","","Arrive "+route.arrival+" · "+route.transfers+" transfers · Demo comfort "+route.comfort+"/5"),make("p","",route.explanation));
 const details=make("details");details.open=i===0;details.append(make("summary","","View complete journey"));
 for(const l of route.legs){const leg=make("div","leg");leg.append(make("strong","",l.from+" → "+l.to+" · "+l.mode.toUpperCase()),make("div","",l.departure+" → "+l.arrival+" · ₹"+l.cost+" · "+l.id+(l.delayed?" · simulated delay":"")));let p=providers[l.mode];leg.append(link("Check "+p[0]+" ↗",p[1]||maps("metro stations near "+l.from)));details.append(leg);}
 card.append(details);return card;
}
async function requestPlan(payload){return fetchJSON(api+"/api/journeys",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});}
function displayPlan(result,scenario=false){
 $("route-status").textContent=result.summary+" · "+result.data_source+" · Transfer buffer: "+result.connection_buffer+" min.";
 $("route-results").replaceChildren(...result.routes.map(renderRoute));displayAdvice(result.climate_advice);
 if(!scenario){originalRoutes=result.routes;const services=new Map();for(const r of originalRoutes)for(const l of r.legs)services.set(l.id,l);$("affected").replaceChildren(...[...services.values()].map(l=>{const o=make("option","",l.id+" · "+l.from+" → "+l.to+" ("+l.mode+")");o.value=l.id;return o;}));$("simulation").hidden=!services.size;$("recovery").replaceChildren();}
 if(!result.routes.length){$("route-results").append(make("div","route-card","Supported demo cities: "+result.supported_cities.join(", ")));$("route-results").append(serviceCard(SERVICES[0],result.origin));}
 if(scenario){
  const area=$("recovery");area.replaceChildren(make("h3","","In-journey recovery"));
  const r=result.recovery;if(!r){area.append(make("p","","No original matching journey contains this service."));return;}
  area.append(make("p","",r.note+" Location: "+r.city+" · Ready "+r.ready+" · Remaining budget ₹"+r.remaining_budget));
  if(r.arrived){area.append(make("p","","The simulated affected leg reaches your destination."));return;}
  if(r.options.length){const grid=make("div","route-grid");grid.append(...r.options.map(renderRoute));area.append(grid);}
  else{area.append(make("p","","No onward demo connection fits the remaining constraints. Consider checking accommodation and operator alternatives."));}
  const support=make("div","service-grid");support.append(...[SERVICES[0],SERVICES[1],SERVICES[2]].map(s=>serviceCard(s,r.city)));area.append(support);
 }
}
async function planJourney(fogDemo=false){
 if(planning)return;planning=true;$("submit").disabled=true;$("demo").disabled=true;$("route-status").textContent="Resolving cities, loading climate and optimizing…";$("route-results").replaceChildren();$("simulation").hidden=true;
 try{
  const modes=[...document.querySelectorAll('input[name="mode"]:checked')].map(x=>x.value);if(!modes.length)throw Error("Select at least one transport mode.");
  const [origin,destination]=await Promise.all([resolveCity($("origin").value),resolveCity($("destination").value)]);
  if(origin.name===destination.name)throw Error("Choose different departure and destination cities.");
  activeCity=origin.name;renderServices(activeCity);$("weather-status").textContent="Loading endpoint model estimates…";
  if(!fogDemo){
   const [o,d]=await Promise.all([climateAt(origin),climateAt(destination)]);showClimate(origin,o);showDestination(destination,d);
  }else{
   $("destination-weather").textContent=destination.name+" · Not simulated. Find journey options to request model weather.";
  }
  if(fogDemo){currentClimate={temperature:8,visibility:150,code:45,aqi:165};showClimate(origin,{weather:{temperature_2m:8,visibility:150,weather_code:45,relative_humidity_2m:95,wind_speed_10m:8,is_day:1,time:"Simulated"},air:{us_aqi:165,pm2_5:null,pm10:null,time:"Simulated"},timezone:"",airTimezone:""});$("weather-status").textContent="WINTER DEMO · Simulated fog and AQI at "+origin.name+" (not actual observations). Destination weather is not simulated.";$("climate-badge").textContent="Simulated scenario";}
  planPayload={origin:origin.name,destination:destination.name,budget:Number($("budget").value),priority:$("priority").value,departure:$("departure").value,deadline:$("deadline").value,modes,climate:currentClimate};
  const result=await requestPlan(planPayload);displayPlan(result);$("results").scrollIntoView({behavior:"smooth"});
 }catch(e){$("route-status").textContent=e.message||"Unable to plan journey.";planPayload=null;}finally{planning=false;$("submit").disabled=false;$("demo").disabled=false;}
}
setupAutocomplete("origin");setupAutocomplete("destination");renderServices(activeCity);
(async()=>{try{const network=await fetchJSON(api+"/api/network");$("network-coverage").textContent=network.cities.length+" network locations · "+network.service_count+" synthetic services · "+network.modes.length+" transport modes";$("network-locations").textContent=network.cities.join(" · ");}catch{$("network-coverage").textContent="Demo network coverage unavailable.";$("network-locations").textContent="Unavailable."}})();
$("journey-form").addEventListener("submit",e=>{e.preventDefault();planJourney();});
$("demo").addEventListener("click",()=>{if(planning)return;planJourney(true);});
$("simulate").addEventListener("click",async()=>{if(!planPayload||planning)return;planning=true;$("simulate").disabled=true;try{const delay=Number($("delay").value);if(!Number.isFinite(delay)||delay<0||delay>720)throw Error("Choose a delay from 0 to 720 minutes.");const result=await requestPlan({...planPayload,disruption:{id:$("affected").value,type:$("event-type").value,minutes:delay}});displayPlan(result,true);}catch(e){$("route-status").textContent=e.message;}finally{planning=false;$("simulate").disabled=false;}});
$("reset-simulation").addEventListener("click",async()=>{if(!planPayload||planning)return;planning=true;try{displayPlan(await requestPlan(planPayload));}catch(e){$("route-status").textContent=e.message;}finally{planning=false;}});
(async()=>{try{const loc=cityCache.get("kadapa"),result=await climateAt(loc);if(!planning&&!planPayload)showClimate(loc,result);}catch{$("weather-status").textContent="Weather service unavailable. Try planning a journey.";}})();
