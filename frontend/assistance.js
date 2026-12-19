"use strict";
const params=new URLSearchParams(location.search);
let service=SERVICES.find(s=>s.id===params.get("service"))||SERVICES[0];
let city=(params.get("city")||"").trim().slice(0,120);
$("city").value=city;
$("service-icon").textContent=service.icon;$("service-title").textContent=service.title;$("service-description").textContent=service.description;
const resources={
 mobility:[["Train tickets","IRCTC official booking","https://www.irctc.co.in/"],["Bus tickets","Compare buses on provider site","https://www.redbus.in/"],["Cab booking","Open Uber service website","https://www.uber.com/in/en/"],["Bike taxi","Open Rapido service website","https://www.rapido.bike/"],["Railway stations","Search maps","railway stations"],["Bus terminals","Search maps","bus terminals"],["Flights","Compare flight options","https://www.google.com/travel/flights"]],
 stay:[["Hotels","Search local accommodation","hotels"],["Budget stays","Search budget hotels and hostels","budget hotels"],["Railway retiring rooms","Check official railway provider","https://www.irctctourism.com/"]],
 care:[["Hospitals","Search facilities; verify hours and capacity","hospitals"],... [["Pharmacies","pharmacies"],["Clinics","clinics"]].map(([a,b])=>[a,"Search maps",b])],
 guardian:[["IMD warnings","Official India Meteorological Department","https://mausam.imd.gov.in/"],["Air quality","Check Central Pollution Control Board resources","https://cpcb.nic.in/"],["Sheltered waiting","Search sheltered public transport facilities","railway station waiting room"]],
 emergency:[["Emergency response","India's official emergency service portal","https://112.gov.in/"],["Police stations","Find nearby stations","police station"],["Hospitals","Find nearby hospitals","hospital"]],
 essentials:[["Food","Search restaurants","restaurants"],["Water and supplies","Search grocery stores","grocery stores"],["ATMs","Find ATMs","ATM"],["Public transport","Find transit stops","bus stops"]]
};
function draw(){
 $("resource-status").textContent=city?"External help resources for "+city+". Verify prices, opening hours and availability independently.":"Enter a city to enable place searches. Provider links work without a city.";
 $("resource-grid").replaceChildren();
 for(const [title,description,query] of resources[service.id]){
   const card=make("article","service-card");card.append(make("h3","",title),make("p","",description));if(query.startsWith("https://"))card.append(link("Open website ↗",query));else if(city)card.append(link("Search in maps ↗",maps(query+" near "+city+", India")));else card.append(make("p","","Choose a city first."));$("resource-grid").append(card);
 }
 $("related").replaceChildren(...SERVICES.filter(s=>s.id!==service.id).map(s=>serviceCard(s,city)));
}
$("update-city").addEventListener("click",()=>{city=$("city").value.trim().slice(0,120);draw();});$("city").addEventListener("keydown",e=>{if(e.key==="Enter"){$("update-city").click();}});
$("emergency-tools").hidden=service.id!=="emergency";
$("location").addEventListener("click",()=>{
 const status=$("location-status");if(!navigator.geolocation){status.textContent="Location is not available on this device.";return;}
 status.textContent="Your browser may request permission. Your coordinates are used only to create the link below.";
 navigator.geolocation.getCurrentPosition(p=>{const value="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.coords.latitude+","+p.coords.longitude);$("location-link").value=value;$("location-link").hidden=false;$("copy-location").hidden=false;status.textContent="Link created. Share it only with people you trust. No alert has been sent."},()=>{status.textContent="Location unavailable or permission declined.";},{timeout:10000,enableHighAccuracy:false});
});
$("copy-location").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("location-link").value);$("location-status").textContent="Link copied. It has not been sent.";}catch{$("location-link").select();$("location-status").textContent="Select and copy the link manually.";}});draw();
