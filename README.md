# ◈ JourneyShield

**Plan. Adapt. Reach.**

*A climate-aware multimodal travel planner that helps travellers plan connected journeys, understand environmental conditions, and recover when their travel plans change.*

**Team:** Frost Byte · **Event:** AWS Winter Hacks · **Status:** Working local prototype

[Project idea](#the-idea) · [Features](#key-features) · [Architecture](#system-architecture) · [Run locally](#getting-started) · [Demo](#demonstration) · [Testing](#testing)
## 🎥 Demo Video

[Watch JourneyShield in action on YouTube](https://youtu.be/c3Jt9tdAU3E)

![JourneyShield home screen](docs/screenshots/home.jpg)

*Actual prototype screenshot. Live external weather was unavailable during this capture; the winter scenario below uses explicitly simulated conditions.*

## The idea

### The problem

A journey is rarely a single ticket. Imagine booking a train from Mumbai to Pune and then a connecting train to Hyderabad. A simulated fog-related delay on the first train means the second connection is missed. The traveller must now work out what to do next: wait for another train, take a bus, hire a cab, find a place to stay, or seek assistance.

Weather, air quality, travel schedules, personal preferences and contingency plans often live in separate tools. JourneyShield explores how these can work together.

### Our solution

JourneyShield began as a fog-focused connecting-train concept and evolved into a **many-to-many, multimodal travel and disruption-recovery system**. Instead of treating a trip as a single transport choice, it represents locations as nodes and scheduled transport services as directed edges in a graph.

The application combines environmental context, budget, arrival constraints and permitted modes to present feasible connected journeys. If an interruption occurs, it recomputes alternatives both before departure and from the affected location during the journey. When continuing is difficult, a separate assistance centre helps travellers discover nearby services.

The central idea is not simply to find transport. It is to **help a traveller decide what to do next when the original journey no longer works**.

## Key features

| Feature | What JourneyShield does |
| --- | --- |
| 🌦️ Climate intelligence | Displays modeled temperature, visibility, humidity, wind, weather conditions, US AQI, and particulate-matter values when available. Compares departure and destination conditions. |
| 🎨 Weather-responsive interface | Changes the atmosphere and theme for fog, rain, sunshine, snow, storm, clouds and clear-night conditions. Manual appearance choices are also available. |
| 📍 Smart location search | Suggests locations while typing, using curated aliases and approximate matching alongside Open-Meteo geocoding. |
| 🚆 Multimodal planning | Searches connected train, bus, cab, flight, metro and bike-taxi services within an expanded network of 40 locations and 166 synthetic service records. |
| 🎯 Personalised recommendations | Considers budget, departure time, optional arrival deadline, allowed modes and priorities such as fastest, cheapest, higher demo comfort and balanced. |
| 🛡️ Cedar policy checks | Uses the AWS-developed Cedar policy engine to evaluate candidate journey costs and permitted modes during search. |
| 🔄 Disruption recovery | Simulates delays or cancellations, recomputes feasible routes, and recommends onward travel from the affected location. |
| 🏨 Travel assistance | Provides location-specific searches for transport, accommodation, healthcare, police and everyday essentials. |

### Expanded transport network

The bundled network now represents 40 locations and 166 fictional, daily-repeating transport services, including Mumbai, Delhi, Kolkata, Pune, Ahmedabad, Jaipur, Bengaluru, Hyderabad and regional or airport connections. The planner displays the actual network size and an expandable list of supported locations; location lookup is not the same as transport coverage. Not every city pair, time window or mode combination has a matching itinerary.

![Expanded network coverage](docs/screenshots/network.jpg)

### Climate comes first

The weather dashboard is positioned before the journey planner because environmental context is a core part of the decision engine, not just decoration. Low-visibility or fog conditions increase the modeled transfer buffer from 20 to 45 minutes; certain road or exposed transport modes receive heuristic ranking penalties under specified conditions. These are demonstration rules, not verified safety or delay predictions. The **Simulate winter fog** button preserves the selected route, budget, time and modes and applies a clearly labeled synthetic departure-weather scenario without requiring external weather access. For model endpoint weather, use Find journey options.

| Winter scenario — simulated fog | Manual rain-theme preview |
| --- | --- |
| ![Winter scenario showing fog and simulated AQI](docs/screenshots/climate-fog.jpg) | ![Rain theme preview](docs/screenshots/rain-theme.jpg) |

### Personalised route selection

![Location autocomplete in the journey planner](docs/screenshots/planner.jpg)

JourneyShield shows possible routes first, including their individual legs, cost, elapsed time, transfers, arrival time and demo comfort. Travellers can review a route before following an external transport-provider link.

![Ranked simulated multimodal journey options](docs/screenshots/route-options.jpg)

### Recovery and assistance

![Onward route options from Pune after a simulated delay](docs/screenshots/disruption-recovery.jpg)

Recovery accounts for the affected location, modeled time of the event, money already spent and remaining budget.

![JourneyShield assistance centre](docs/screenshots/assistance.jpg)

The assistance centre includes Mobility Hub, Stay Finder, Care Finder, Travel Guardian, Emergency Assistance and Nearby Essentials. These are discovery links and guidance, not verified bookings, dispatch services or live availability feeds.

## System architecture

```mermaid
flowchart TD
    U["Traveller"] --> UI["Responsive web interface"]
    UI --> GEO["Open-Meteo geocoding"]
    UI --> WX["Open-Meteo weather / CAMS air quality"]
    GEO --> UI
    WX --> UI
    UI --> LOCAL["Python HTTP server - tested local runtime"]
    UI -. "Optional cloud deployment" .-> GW["Amazon API Gateway - HTTP API"]
    GW -.-> L["AWS Lambda - Python handler"]
    LOCAL --> API["Shared JSON API"]
    L -.-> API
    API --> OPT["Time-dependent graph optimizer"]
    DATA["Synthetic transport network"] --> OPT
    OPT <--> CEDAR["Cedar policy engine / cedarpy"]
    OPT --> R["Ranked routes + recovery options"]
    R --> API
    UI --> A["External transport and assistance searches"]
```

The solid paths represent the locally implemented application; dotted paths represent deployment configuration and a handler tested locally, not a deployed AWS endpoint.

### Recommendation workflow

1. Normalize the selected origin and destination, validate preferences and retrieve available model weather.
2. Represent scheduled services as edges with transport mode, cost, departure, duration and synthetic comfort.
3. Enumerate feasible acyclic journeys with up to four legs, within a 36-hour search horizon.
4. Apply Cedar checks for cumulative cost and permitted transport modes; enforce scheduling, transfer buffers and the optional arrival deadline.
5. Rank the matching options using the selected priority and climate-context penalties.
6. If a delay or cancellation is simulated, recalculate pre-departure options and onward alternatives using the remaining budget.

This is an explainable graph-based decision system with heuristic scoring, not an LLM or trained machine-learning model.

## AWS integration

JourneyShield integrates **Cedar**, an open-source policy language and engine developed by AWS, through the `cedarpy` Python package.

The policy in [backend/policy.py](backend/policy.py) is evaluated during route exploration:

```cedar
permit(principal, action, resource)
when {
    context.cost <= context.budget &&
    context.allowedModes.containsAll(context.usedModes)
};
```

For each candidate leg, the optimizer passes the proposed cumulative cost and transport mode to Cedar. The policy engine returns an ALLOW or DENY decision. The search discards disallowed candidates. Other journey constraints are handled by the Python optimizer.

| AWS component | Implementation status |
| --- | --- |
| Cedar policy engine | Integrated and exercised in the working local prototype |
| AWS Lambda handler | Implemented; tested locally with HTTP API v2 event objects |
| Amazon API Gateway | Configured in the AWS SAM template; cloud deployment pending |
| AWS SAM / CloudFormation | Deployment template included; not deployed or verified in an AWS account |

No AWS cloud credentials are needed to run or demonstrate the current local prototype. Amazon Bedrock is a possible future enhancement, not an integrated service.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python, standard-library HTTP server, JSON API |
| Route intelligence | Directed multigraph, time-dependent search, heuristic ranking |
| Policy enforcement | Cedar via `cedarpy==4.12.2` |
| Environment data | Open-Meteo weather and geocoding, CAMS air-quality model |
| Transport data | Local JSON dataset (166 synthetic service records across 40 network locations) |
| Cloud readiness | AWS Lambda, API Gateway and AWS SAM template |
| Testing | Python `unittest` |
| Version control | Git and GitHub |

## Project structure

```text
JourneyShield/
├── frontend/
│   ├── index.html          # Climate dashboard, planner and results
│   ├── style.css           # Responsive layout and weather themes
│   ├── app.js              # Weather, search, routes and recovery UI
│   ├── assistance.html     # Assistance page
│   ├── assistance.js       # Location-specific service discovery
│   ├── shared.js           # Shared theme and service logic
│   ├── config.js           # API base URL configuration
│   └── favicon.svg         # Project icon
├── backend/
│   ├── __init__.py         # Python package
│   ├── optimizer.py        # Multimodal graph search and recovery
│   ├── policy.py           # Cedar policy evaluation
│   ├── api.py              # Shared API routing and validation
│   ├── server.py           # Local web and API server
│   └── lambda_function.py  # AWS Lambda HTTP API handler
├── data/
│   └── routes.json         # Synthetic transport network
├── tests/
│   └── test_journey.py      # Automated backend tests
├── docs/
│   └── screenshots/        # Actual prototype screenshots
├── requirements.txt       # Python dependency
├── template.yaml           # AWS SAM deployment outline
├── .gitignore              # Excludes local and sensitive files
└── README.md
```

## Getting started

### Prerequisites

- Python 3.13 or 3.14 is recommended (Python 3.14 was used during development; the Lambda template targets Python 3.13).
- Git and a modern web browser.
- Internet access for external weather, geocoding and provider searches. The bundled transport network and winter scenario work locally.

### Windows — PowerShell

```powershell
git clone https://github.com/RoopaReddy15/JourneyShield.git
cd JourneyShield
py -m pip install -r requirements.txt
py -m backend.server
```

### macOS / Linux

```bash
git clone https://github.com/RoopaReddy15/JourneyShield.git
cd JourneyShield
python3 -m pip install -r requirements.txt
python3 -m backend.server
```

You may use a virtual environment to isolate dependencies. If you already have the repository, open that folder and skip cloning.

Open **http://127.0.0.1:8000/** in a browser. Keep the terminal running; use Ctrl+C to stop the server when finished. There is no separate frontend development server, database, npm installation or AWS key required for local use.

## Demonstration

### Scenario: Mumbai to Hyderabad — disrupted connection

Set these inputs:

| Preference | Value |
| --- | --- |
| Departure | Mumbai |
| Destination | Hyderabad |
| Budget | ₹3,500 |
| Departure time | 08:00 |
| Priority | Urgent arrival / fastest |
| Modes | Train, bus, cab, flight, metro |
| Climate scenario | Simulate winter fog: visibility 150 m, US AQI 165 |

1. Type **Bombay** in the departure field and choose Mumbai from the location suggestions. Choose Hyderabad for the destination.
2. Set the preferences above, then click **Simulate winter fog**. The application applies a 45-minute connection buffer without replacing the user's inputs.
3. Compare the ranked connected itineraries. Temporarily increase the budget to ₹6,000 and repeat the simulation to discover the flight + bus option.
4. Restore the budget to ₹3,500, simulate winter fog again, and select service X001 in **Test a disruption**. Simulate a 90-minute delay.
5. Select **Replan journey**. Compare the before-departure alternatives with the separate recovery options from Pune.
6. Open Stay Finder from the recovery section to explore accommodation searches in Pune.

| Actual output from the demo engine | Result |
| --- | --- |
| Top-ranked route before delay (₹3,500 budget) | Train → Train via Pune, ₹1,200, arrival 20:15 |
| Top-ranked route at ₹6,000 budget | Flight → Bus via Hyderabad Airport, ₹5,500, arrival 14:30 |
| Top-ranked pre-departure alternative after delay | Direct bus, ₹1,600, arrival 21:10 |
| Affected location during travel | Pune, ready at 12:45 |
| Remaining budget | ₹3,050 |
| Top-ranked onward alternative | Bus, ₹950, departure 14:00, arrival 22:00 |

![Higher-budget alternative](docs/screenshots/flight-option.jpg)

These outputs were verified by executing the expanded project. They are fictional schedules and fares, not actual transport availability. The “fastest” priority uses the climate-adjusted ranking score, not a guarantee of earliest real arrival. The original Kadapa–Hyderabad demonstration remains supported.

<!-- After uploading the updated video to YouTube, optionally add its public or unlisted URL here. -->

## API reference

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Service health status |
| GET | `/api/network` | Supported locations, modes, service count and data-source label |
| POST | `/api/journeys` | Plan journeys with optional climate and disruption context |

Example request body for `POST /api/journeys`:

```json
{
  "origin": "Mumbai",
  "destination": "Hyderabad",
  "budget": 3500,
  "departure": "08:00",
  "priority": "fastest",
  "modes": ["train", "bus", "cab", "flight", "metro"],
  "climate": {"visibility": 150, "code": 45, "aqi": 165},
  "disruption": {"id": "X001", "type": "delay", "minutes": 90}
}
```

The API returns ranked routes, individual journey legs, climate advice, the connection buffer, and recovery details when available. Climate fields in an API request are untrusted client-provided context.

## Testing

Run from the project root after installing dependencies:

```powershell
py -m unittest discover -s tests -v
```

On macOS/Linux, replace `py` with `python3`.

**Verification: all 16 backend tests passed** on the expanded local build. Tests cover connected journeys and prices, delay recovery, cancellation, budget/mode constraints, fog-aware transfer buffers, aliases, unsupported locations, invalid inputs, arrival deadlines, network integrity and service counts, Mumbai and Delhi coverage, changing budgets, and local Lambda handler behavior.

## Optional AWS deployment

[template.yaml](template.yaml) defines a Lambda function and API Gateway HTTP API with throttling and reserved concurrency. Cloud deployment is optional and **has not been completed**. The current demonstrable AWS technology integration is Cedar.

For local SAM emulation, install AWS SAM CLI and Docker, then run `sam validate`, `sam build --use-container`, and `sam local start-api --port 8000` when the ordinary server is stopped. This workflow has not been verified in a SAM container for the submitted prototype.

For a future cloud deployment, review [AWS SAM documentation](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html) and the template with an authorized AWS identity. Verify account activation, service eligibility, credits and billing before creating resources. An AWS budget alert is not a hard spending cap. Never commit credentials or promotional codes to Git.

## What makes JourneyShield different?

- Climate conditions inform travel decisions and visual presentation.
- Recommendations represent connected journeys rather than isolated tickets.
- A policy engine constrains candidate routes according to traveller choices.
- Recovery can start from the disrupted connection location instead of forcing a complete restart.
- Transport alternatives and useful assistance resources are brought together in a single experience.

## Current limitations and future scope

**Current limitations**

- Routes, schedules, fares, comfort scores and disruptions are synthetic.
- The expanded network represents 40 locations and 166 synthetic services, not all of India. Arbitrary city pairs or user constraints may have no demo route.
-- Weather and air-quality information is modeled current endpoint data, not a route-wide future forecast or official warning.
- US AQI is not India's CPCB AQI scale. External services may be unavailable.
- Climate penalties are heuristics, not calibrated risk estimates.
- External service links do not confirm bookings, opening hours, prices or availability.
- No user accounts, real-time tracking, automated emergency dispatch or deployed cloud endpoint.

**Future improvements**

- Licensed rail, bus and flight schedules with live fare and delay feeds.
- Route-wide forecasts, official warning integration and time-aware weather updates.
- Larger network coverage, accessibility-aware preferences and more first/last-mile combinations.
- Optional Amazon Bedrock grounded explanations using verified route data, without inventing fares or schedules.
- Consent-based alerts, saved journeys and authenticated cloud deployment.

## References and acknowledgements

- [Open-Meteo weather API](https://open-meteo.com/en/docs) and [air quality API](https://open-meteo.com/en/docs/air-quality-api)
- [Cedar policy language](https://www.cedarpolicy.com/)
- [cedarpy](https://pypi.org/project/cedarpy/)
- [AWS SAM documentation](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html)
- [India Meteorological Department](https://mausam.imd.gov.in/) — official weather advisories

Built by Team Frost Byte for AWS Winter Hacks. ChatGPT assisted with ideation, code generation, debugging, testing, documentation and the captioned demo walkthrough.

---

**JourneyShield · Plan. Adapt. Reach.**
