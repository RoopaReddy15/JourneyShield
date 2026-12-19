"""Time-dependent directed graph with budget, mode and transfer constraints."""
from .policy import route_allowed
import json
import math
from pathlib import Path
from collections import defaultdict

DATA = Path(__file__).resolve().parents[1] / "data" / "routes.json"
ROUTES = json.loads(DATA.read_text(encoding="utf-8"))["routes"]
CITIES = sorted({city for route in ROUTES for city in route[1:3]})
MODES = {"train", "bus", "cab", "flight", "metro", "bike taxi"}
ALIASES = {"vizag":"Visakhapatnam","visakhapatnam":"Visakhapatnam","vishakhapatnam":"Visakhapatnam",
           "bangalore":"Bengaluru","cuddapah":"Kadapa","hyd":"Hyderabad","vijaywada":"Vijayawada",
           "secunderabad":"Secunderabad","tirupathi":"Tirupati","madras":"Chennai",
           "bombay":"Mumbai","bom":"Mumbai","mumbay":"Mumbai","new delhi":"Delhi","dilli":"Delhi","del":"Delhi",
           "calcutta":"Kolkata","ccu":"Kolkata","poona":"Pune","pnq":"Pune","baroda":"Vadodara","cochin":"Kochi",
           "ernakulam":"Kochi","mysore":"Mysuru","nasik":"Nashik","panaji":"Goa","panjim":"Goa","simla":"Shimla",
           "gauhati":"Guwahati","bhubaneshwar":"Bhubaneswar","ahmadabad":"Ahmedabad","amd":"Ahmedabad","kovai":"Coimbatore"}
def city_name(value):
    if not isinstance(value, str):
        raise ValueError("Enter a city name.")
    name = value.split(",")[0].strip()
    return ALIASES.get(name.casefold(), next((c for c in CITIES if c.casefold()==name.casefold()), name))

def minutes(value):
    if not isinstance(value, str) or len(value)!=5 or value[2]!=":" or not value.replace(":","").isdigit():
        raise ValueError("Time must be HH:MM.")
    h,m = map(int,value.split(":"))
    if not (0<=h<24 and 0<=m<60):
        raise ValueError("Time must be HH:MM.")
    return 60*h+m

def clock(t):
    day, time = divmod(t, 1440)
    h,m = divmod(time,60)
    return (f"Day {day+1}, " if day else "")+f"{h:02d}:{m:02d}"

def number(value, low, high, name):
    if isinstance(value, bool) or not isinstance(value,(float,int)) or not math.isfinite(value) or not low<=value<=high:
        raise ValueError(f"{name} must be between {low} and {high}.")
    return value

def weather_context(raw):
    result = {}
    if not isinstance(raw,dict):
        return result
    for key, bounds in {"visibility":(0,150000),"aqi":(0,1000),"temperature":(-100,70),"code":(0,99)}.items():
        x = raw.get(key)
        if isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x) and bounds[0]<=x<=bounds[1]:
            result[key]=x
    return result

def advice(weather):
    messages=[]
    if not weather:
        return ["Climate data unavailable. Check official advisories and your operator before departure."]
    vis,aqi,code,temp=(weather.get(k) for k in ("visibility","aqi","code","temperature"))
    if (vis is not None and vis<1000) or code in (45,48):
        messages.append("Low visibility or fog signal: check operator updates and official weather advisories; consider a later departure.")
    if code is not None and (51<=code<=86 or code>=95):
        messages.append("Precipitation or storm signal: check travel advisories and provider updates; allow a larger connection buffer.")
    if aqi is not None and aqi>100:
        messages.append("Elevated modeled US AQI: review local air-quality advisories and reduce unnecessary exposure, especially while waiting outdoors.")
    if temp is not None and (temp<8 or temp>35):
        messages.append("Temperature extremes may affect comfort; plan suitable shelter and clothing.")
    if not messages:
        messages.append("No high-priority signal in the supplied climate fields. This is not a guarantee of safe travel; check official alerts.")
    return messages

def climate_penalty(route, climate):
    # Contextual demo score, not a calibrated safety or delay prediction.
    vis,aqi,code=(climate.get(k) for k in ("visibility","aqi","code"))
    poor = (vis is not None and vis<1000) or code in (45,48) or (code is not None and (51<=code<=86 or code>=95))
    road=sum(l["mode"] in {"bus","cab","bike taxi"} for l in route["legs"])
    exposed=sum(l["mode"]=="bike taxi" for l in route["legs"])
    return (road*30 if poor else 0)+(exposed*40 if aqi is not None and aqi>100 else 0)

def search(origin, destination, budget, modes, start, priority, climate=None, disturbance=None, deadline=None, buffer=20):
    climate=climate or {}
    disturbance=disturbance or {}
    adjacency=defaultdict(list)
    for row in ROUTES:
        adjacency[row[1]].append(row)
    found=[]
    horizon=start+2160
    if deadline is not None:
        horizon=min(horizon,deadline)
    def visit(city, now, cost, legs, visited):
        if city==destination and legs:
            duration=now-start
            found.append({"legs":legs,"cost":cost,"duration":duration,"arrival":clock(now),"arrival_minute":now,
                          "transfers":len(legs)-1,"comfort":round(sum(l["comfort"] for l in legs)/len(legs),1)})
            return
        if len(legs)>=4:
            return
        for rid,src,dst,mode,dep,dur,price,comfort in adjacency[city]:
            if dst in visited or not route_allowed(cost + price, budget, [mode], modes):
                continue
            hit=rid==disturbance.get("id")
            if hit and disturbance.get("type")=="cancel":
                continue
            earliest=now+(buffer if legs else 0)
            departure=minutes(dep)
            departure+=max(0,math.ceil((earliest-departure)/1440))*1440
            arrival=departure+dur+(disturbance.get("minutes",0) if hit and disturbance.get("type")=="delay" else 0)
            if arrival>horizon:
                continue
            leg={"id":rid,"from":src,"to":dst,"mode":mode,"departure":clock(departure),
                 "arrival":clock(arrival),"departure_minute":departure,"arrival_minute":arrival,
                 "cost":price,"comfort":comfort,"delayed":bool(hit and disturbance.get("type")=="delay")}
            visit(dst,arrival,cost+price,legs+[leg],visited|{dst})
    visit(origin,start,0,[],{origin})
    for r in found:
        p=climate_penalty(r,climate)
        r["climate_penalty"]=p
        if priority=="fastest": score=r["duration"]+p
        elif priority=="cheapest": score=r["cost"]+p
        elif priority=="comfort": score=(5-r["comfort"])*100+r["transfers"]*45+r["duration"]*.15+p
        else: score=r["duration"]*.45+r["cost"]*.25+r["transfers"]*30+(5-r["comfort"])*20+p
        r["score"]=round(score,1)
        r["explanation"]=f"{r['transfers']} transfer(s), ₹{r['cost']}, arrives {r['arrival']}. "+(
            "Climate context adds a heuristic penalty to certain modes; not a safety prediction." if p else
            "Ranked using your selected priority, budget, and available demo services.")
    return sorted(found,key=lambda r:(r["score"],r["arrival_minute"],r["cost"]))[:8]

def plan(payload):
    if not isinstance(payload,dict):
        raise ValueError("Expected a JSON object.")
    origin=city_name(payload.get("origin",""))
    destination=city_name(payload.get("destination",""))
    if not origin or not destination or origin==destination:
        raise ValueError("Choose two different cities.")
    budget=number(payload.get("budget",2000),0,100000,"Budget")
    modes=payload.get("modes",list(MODES))
    if not isinstance(modes,list) or not modes or any(not isinstance(m,str) or m not in MODES for m in modes):
        raise ValueError("Select at least one valid transport mode.")
    priority=payload.get("priority","balanced")
    if priority not in ("fastest","cheapest","comfort","balanced"):
        raise ValueError("Invalid travel priority.")
    start=minutes(payload.get("departure","08:00"))
    deadline=None
    if payload.get("deadline"):
        deadline=minutes(payload["deadline"])
        if deadline<start: deadline+=1440
    climate=weather_context(payload.get("climate"))
    buffer=45 if ((climate.get("visibility",100000)<1000) or climate.get("code") in (45,48)) else 20
    event=payload.get("disruption") or {}
    if not isinstance(event,dict): raise ValueError("Invalid disruption.")
    if event:
        if event.get("id") not in {r[0] for r in ROUTES} or event.get("type") not in ("delay","cancel"):
            raise ValueError("Invalid simulated service or event type.")
        event={"id":event["id"],"type":event["type"],"minutes":int(number(event.get("minutes",90),0,720,"Delay"))}
    results=search(origin,destination,budget,set(modes),start,priority,climate,event,deadline,buffer)
    supported=origin in CITIES and destination in CITIES
    summary=("The route network is a limited synthetic demonstration; this city pair is not covered." if not supported else
             "No matching demo routes. Try a larger budget, more modes, a later deadline, or a different departure time." if not results else
             f"{len(results)} matching demo option(s). Ranked by {priority} with climate context.")
    recovery=None
    # In-journey recovery: only if the affected service belongs to the selected original route.
    if event:
        original=search(origin,destination,budget,set(modes),start,priority,climate,{},deadline,buffer)
        affected=next((r for r in original if any(l["id"]==event["id"] for l in r["legs"])),None)
        if affected:
            prefix=[]
            for leg in affected["legs"]:
                if leg["id"]==event["id"]:
                    if event["type"]=="delay":
                        prefix.append(leg)
                        location=leg["to"]
                        ready=leg["arrival_minute"]+event["minutes"]
                    else:
                        location=leg["from"]
                        ready=leg["departure_minute"]
                    break
                prefix.append(leg)
            spent=sum(l["cost"] for l in prefix)
            alternate=[] if location==destination else search(location,destination,budget-spent,set(modes),ready+buffer,priority,climate,event,deadline,buffer)
            recovery={"city":location,"ready":clock(ready),"spent":spent,"remaining_budget":budget-spent,
                      "options":alternate,"arrived":location==destination,
                      "note":"Simulated in-journey recovery. Alternatives start at the affected location, not the original departure."}
    return {"origin":origin,"destination":destination,"supported":supported,"summary":summary,"routes":results,
            "climate_advice":advice(climate),"connection_buffer":buffer,"recovery":recovery,
            "data_source":"Synthetic demo schedules, fares, comfort and disruptions; not live booking data.",
            "supported_cities":CITIES}
