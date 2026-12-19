# JourneyShield — Plan. Adapt. Reach.

**Frost Byte · AWS Winter Hacks**  
A climate-aware travel and disruption-recovery prototype for Indian journeys.

## 1. Run in VS Code (Windows)

Unzip this archive into a NEW folder first. Do not overwrite your existing Git repository without backing it up. Open the extracted JourneyShield folder (the folder containing this README) in VS Code. Stop any previously running JourneyShield servers with Ctrl+C.

Open Terminal → New Terminal, then:

```powershell
py -m backend.server
```

Open **http://127.0.0.1:8000** in Chrome. Keep the terminal running. This version uses one server for both frontend and API; no pip install or extra frontend server is needed. Python 3.10+ recommended. On Linux/macOS use `python3 -m backend.server`.

### Test

In another terminal in the same folder:

```powershell
py -m unittest discover -s tests -v
```

Try the **Winter demo** button on the planner, which intentionally applies a synthetic fog scenario. Choose a service and simulate its delay or cancellation. Also try a normal journey using actual model weather. You can search city names, variants such as Vizag, Bangalore and Hyd, or select the suggested place. Only demo network cities have route data.

## 2. Project structure

```
JourneyShield/
  frontend/
    index.html         Climate, journey planner, recommendations
    style.css          Responsive weather-specific animated themes
    app.js             Weather, AQI, autocomplete, route API, disruption UI
    assistance.html    Multi-service assistance page
    assistance.js      Map/provider links and optional location-link creation
    shared.js          Shared theming and service cards
    config.js          Same-origin API setting
    favicon.svg        Original shield mark
  backend/
    __init__.py
    optimizer.py       Budget-constrained time-dependent graph search
    api.py             JSON API validation and routing
    server.py          Local server including static frontend
    lambda_function.py AWS HTTP API v2 handler
  data/routes.json     Clearly labeled synthetic transport network
  tests/test_journey.py
  template.yaml        AWS SAM CloudFormation configuration
  requirements.txt    No local third-party dependencies
  README.md
  DEMO.md
  .gitignore
```

## 3. How it works

1. User enters origin, destination, budget, departure time, optional arrival deadline, preferred travel modes and ranking priority.
2. Immediate curated suggestions support common aliases and approximate spelling. Open-Meteo geocoding adds Indian place matches after a short debounce. Unknown/multiple matches require a selection; fuzzy matches aren't silently accepted.
3. Open-Meteo weather and air-quality APIs provide modeled current endpoint conditions. Air-quality metric is **US AQI** (not India's CPCB AQI); PM2.5 and PM10 are shown when available. Current model timestamps and timezone are displayed. Missing data is labeled unavailable. The Auto weather theme responds to departure weather, including fog, sunny, rain, snow, storm, cloud and clear night. Explicit themes override it; reduced-motion preferences are respected.
4. Python builds a directed multigraph from demo services. Bounded depth-first enumeration explores up to four connected legs, respects departure/arrival times, daily repeating demo services, mode preferences, a budget and user deadline, and filters impossible transfers. Search window = 36 hours. No cyclic city journeys. Ranking uses cost, elapsed time from requested departure, transfers and synthetic comfort. Origin climate increases the demo transfer buffer in fog and puts a heuristic penalty on selected road/exposed modes; it does not calculate real safety probability.
5. The results list cheapest/fastest/comfort/balanced alternatives according to preference. Each leg has a provider link for independent verification.
6. A simulated delay or cancellation recomputes pre-departure alternatives and shows in-journey recovery from the affected connection location with the remaining budget. Recovery timing uses demo event assumptions; no real transport status.
7. Assistance links locate hotels, hospitals, stations, police, food and other services. Actual availability/prices are not retrieved. Emergency 112 is a user-initiated telephone link in India; the app does not dispatch emergency responders. Optional geolocation stays in the browser and creates a shareable map URL without automatically sending it.

## 4. AWS integration

JourneyShield uses Cedar, an AWS-developed open-source
policy engine, through the cedarpy Python bindings.

Cedar evaluates cumulative journey costs and permitted
transport modes during multimodal graph exploration.

The application runs locally without AWS cloud
credentials. Lambda and SAM deployment configurations
are included, but cloud deployment is pending.

All 11 backend tests passed.

Install dependencies:
py -m pip install -r requirements.txt

Run:
py -m backend.server

The same API and frontend are packaged in an AWS Lambda function using API Gateway HTTP API. SAM template provides a publicly accessible demo site and API, with request throttling and a reserved-concurrency setting. No login is built in; do not send personal information. No AWS resources have been created by this archive.

**You do not need to redeem promotional credits to run the local version.** A free AWS account plan is not eligible for additional promotional credits. Upgrading to a paid account can lead to charges beyond eligible credits, for ineligible services, or after expiry. Verify the account, balance, expiration, applicable services and costs before deploying. Budget alerts and throttling are not a hard total cost cap. Never put a promo code, AWS access key, or credentials in the source or Git.

### Option A: local AWS SAM emulation (no deployed cloud resources)

Install AWS SAM CLI and Docker Desktop from their official sites, start Docker, and run from this folder:

```powershell
sam validate
sam build --use-container
sam local start-api --port 8000
```

Stop the ordinary server first so the port is free. Open http://127.0.0.1:8000. SAM/local Docker images may need to be downloaded. This demonstrates the Lambda/API Gateway integration without a live deployment, subject to your hackathon's rules.

### Option B: cloud (only after confirming billing)

Install AWS CLI v2 and SAM CLI, configure an appropriately permitted IAM identity or an AWS SSO profile (do not create or expose root keys), then:

```powershell
aws sts get-caller-identity
sam validate
sam build --use-container
sam deploy --guided
```

Choose a stack name such as journeyshield-demo and your authorized region. Review the changes before deployment; allow IAM role creation if you understand the purpose. Use the JourneyShieldUrl output in the browser. Keep deployment private while testing if needed; the template's demo endpoint is public and not intended for production. If your account rejects reserved concurrency 2 due to a low account quota, ask your AWS administrator/support about the limit rather than disabling budget protections blindly.

When finished, delete the stack and inspect the account for any remaining SAM artifact buckets, IAM or log resources, and billing usage. Do not delete unrelated resources.

```powershell
sam delete --stack-name journeyshield-demo
```

Official documentation:
- AWS free and paid plans: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html
- AWS promotional code redemption: https://repost.aws/knowledge-center/add-aws-promotional-code
- SAM: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html
- Lambda Python runtime: https://docs.aws.amazon.com/lambda/latest/dg/lambda-python.html

## 5. API

- GET /health — health status
- GET /api/network — cities and supported transport modes
- POST /api/journeys — JSON itinerary and optional disruption

Example body:

```json
{"origin":"Kadapa","destination":"Hyderabad","budget":2000,"priority":"fastest","departure":"08:00","modes":["train","bus","cab"],"climate":{"visibility":150,"code":45,"aqi":165},"disruption":{"id":"T01","type":"delay","minutes":90}}
```

The climate passed to the API is client-provided context, not an authenticated weather observation. Requests deliberately do not include real names, contact details or GPS coordinates.

## 6. AI and limitations

The recommendation engine is explainable graph search and heuristic scoring — not a trained ML model, LLM or real-world risk predictor. Future work: licensed partner schedules/fares, real disruption updates, route-wide weather forecasts, verified service data, accessibility, notification consent, and an optional Amazon Bedrock explanation layer grounded in actual results. Bedrock is not enabled in this prototype, so no unintended model charges can occur.

Transport prices, schedule times, comfort values, routes and simulated events are synthetic. The app is not a booking platform or medical/safety decision system. It only displays climate awareness and links to official weather and emergency resources. Current endpoint conditions aren't a future route forecast. Third-party services may be unavailable or have their own terms and costs. The demo has no account database or persistent journey tracking.

Weather sources: https://open-meteo.com/en/docs and https://open-meteo.com/en/docs/air-quality-api (CAMS model); Indian official weather warnings: https://mausam.imd.gov.in/; Indian emergency system: https://112.gov.in/.

## 7. Git and hackathon submission

If starting a **new** Git repository:

```powershell
git init
git add .
git commit -m "Build JourneyShield climate-aware travel prototype"
```

If you already have a JourneyShield Git repo, preserve its .git directory, back up your original files and copy new files into that repo after review. Run git status and git diff before committing. Create a GitHub repository via your account, then follow GitHub's own push instructions (do not include secrets). Do not run git init again in an existing repository.

Include the demo video, architecture explanation, AWS integration and limitations. Be honest about the synthetic route dataset, weather model and deployment status. ChatGPT assisted with project ideation, code generation, debugging, tests and documentation; review and adapt the code so you can explain it yourself. Confirm current hackathon submission requirements directly with organizers.
