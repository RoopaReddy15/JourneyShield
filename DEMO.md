# JourneyShield demo outline (about 3 minutes)

1. **Problem** (20 seconds): Fog and winter disruption can make a connected journey fail. Travelers need both trip alternatives and a way to find help.
2. **Climate** (30 seconds): Show real modeled departure and destination data, AQI scale, visibility, timestamps, theme selection. Explain the difference between model estimates and official warnings.
3. **Connected journeys** (40 seconds): Choose Kadapa to Hyderabad, ₹2,000, train/bus/cab, 08:00, fastest. Use normal climate or the Winter demo button. Show multilayer route cards, synthetic schedules clearly labeled.
4. **Recovery** (50 seconds): Select T01 if available, simulate 90 minutes delay, compare alternate routes and onward recovery in Kurnool. Show budget and missed connection handling. Try cancellation as a second scenario if time permits.
5. **Assistance** (20 seconds): Open accommodation or mobility hub, show location-specific search links. Explain external data limitations. Never test an emergency call.
6. **AWS architecture** (20 seconds): Show local SAM/Lambda or deployed URL (only if actually deployed), request path, optimizer and data. Show tests. Clearly say whether AWS ran locally or in the cloud.

Architecture: Browser → Open-Meteo weather / CAMS AQI / geocoding; Browser → API Gateway HTTP API → Lambda Python → Graph optimizer → Synthetic network JSON → Browser recommendation cards. Local mode uses the same backend via Python HTTP server.

Core innovation: combine climate context + multi-stage travel constraints + disruption recovery rather than a simple list of transport links.
