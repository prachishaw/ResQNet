# ResQNet | Location & Field Operations Prototype

ResQNet is a React + Vite academic prototype for emergency request reporting, volunteer coordination and administrative monitoring. It is **not** a real emergency dispatch service. In a real emergency in India, call **112** immediately. Do not wait for a ResQNet timer, GPS fix, volunteer match or app response.

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). Build with `npm run build`.

Geolocation, motion sensors and device orientation require a secure context: use `https://` when deployed or `http://localhost` during local development. A plain LAN IP over HTTP may not expose these browser APIs. The browser asks for location permission only after the user reads the explanation and selects **Use precise GPS**.

## Roles and workflows

- Requester: create incident, capture precise GPS, adjust a draggable map pin, add landmark/highway notes, share a location pack and track the incident.
- Volunteer: see a coarse 300 m zone before acceptance; after accepting, see the exact pin and location details, request a route, open navigation apps, share a demo GPS marker and mark arrival inside a 30 m geofence.
- Admin: review incident records and run the incident replay demonstration.
- Bystander: open `/report` to launch the no-login demonstration report flow.

Demo records are stored in browser `localStorage`. `BroadcastChannel` and storage events are used for same-browser demo location sharing. Open two tabs in the same browser profile to demonstrate cross-tab events. This is not a secure or internet-wide live location service.

## Location and field features

- High-accuracy `getCurrentPosition` followed by `watchPosition`, GPS accuracy chip and accuracy circle.
- Accuracy warning above 50 m and retry action.
- Draggable incident pin and tap-to-place map selection. Manual selections are labelled approximate and do not pretend to have measured GPS accuracy.
- Reverse geocoding and manual one-shot address search through Nominatim, with a 1.2 s debounce, local cache and app-level request spacing. This browser implementation uses the browser's normal Referer behavior; browsers do not allow web apps to set a custom User-Agent header. For production, put geocoding behind an identified server-side proxy, cache results and provide a provider-switch setting.
- Open Location Code / Plus Code generated locally with `@erikmichelson/open-location-code-ts`.
- Location pack with address, coordinates, GPS accuracy, Plus Code, landmark, highway/direction, Google Maps and OSM links, QR, copy, Web Share, WhatsApp and SMS.
- OSRM route request with straight-line fallback, Google/Apple/OSM navigation links, optional compass, live demo location marker and 30 m arrival prompt.
- Nearby hospitals, police, fire stations and pharmacies from Overpass with sample fallback and in-memory cache.
- Privacy-first volunteer map: approximate zone before acceptance, exact pin after acceptance. Resolution switches the demo location-sharing flag off and appends an audit entry. This local prototype does not enforce server-side access control or a reliable 30-minute deletion job.
- Safe Journey motion experiment with sensitivity control and test mode. It only opens a review form; it never silently dispatches or contacts responders.
- Golden Hour elapsed clock, simulated 90-second escalation ladder, crowd confirmation meter and incident replay timeline.
- Optional photo evidence is resized for local demo storage. The “blur” option blurs the entire preview; it does **not** detect faces or number plates.

## External services, quotas and fallbacks

| Service / API | Purpose | Published limits / caveats | Fallback in this prototype |
|---|---|---|---|
| Browser Geolocation API | GPS position and accuracy | No vendor API quota; requires user permission and secure context. Accuracy varies by device and environment. | Manual address search or map tap; shown as approximate. |
| OpenStreetMap standard tiles | Leaflet map tiles | Best-effort, no SLA. Must show attribution, honour caching and avoid bulk/offline tile downloads. | Map can be switched to another OSM-compatible provider; no offline tile cache is bundled. |
| Nominatim public API | Reverse geocoding and one-shot address search | Maximum 1 request/second per application; moderate user-triggered use only; attribution, valid Referer or identifying User-Agent, cache, and ability to switch provider required. Do not use autocomplete or bulk geocoding. | User-entered address, coordinates and locally generated Plus Code. |
| OSRM public demo | Driving route, distance and duration | Reasonable non-commercial use only, no more than 1 request/second, no uptime/latency guarantee. | Straight-line route and illustrative ETA. |
| Overpass `overpass.private.coffee` | Nearby OSM resource POIs | Operator currently advertises free access without a fixed rate limit; still shared community infrastructure with fair-use expectations and no production SLA. | Cached illustrative sample hospitals, police, fire and pharmacy points. |
| Google Maps URL | Open destination in Google Maps | URL deep link, not a Maps Platform API call; no API key is used by this app. Destination availability is handled by Google Maps. | OSM map link. |
| Apple Maps URL | Open destination in Apple Maps | URL deep link, not a paid Maps API call; best on Apple devices. | Google Maps and OSM links. |
| Web Share / Clipboard / SMS / WhatsApp | Share location pack | Browser/device capability and user gesture dependent; no app-level quota. | Copy-to-clipboard and visible map links. |
| DeviceMotion / DeviceOrientation | Safe Journey and compass demo | Browser/device permission and hardware dependent; iOS may require an explicit permission gesture. | Test-mode crash trigger and map/navigation links. |
| QRCode + Open Location Code | QR and Plus Code generation | Computed locally in the browser; no external API quota. | Coordinates and map URL remain visible. |

**Do not treat public OSM services as emergency infrastructure.** Before public deployment, select providers intentionally, review their current policies, add a provider configuration switch, and use a controlled backend proxy/cache where required. The public Nominatim service must not be used as a generic high-volume geocoding backend.

## Location privacy model

- Before volunteer acceptance: show only a coarse 300 m area; hide exact address, coordinates, landmark and Plus Code in volunteer-facing request rows.
- After acceptance: reveal exact incident location to that demo volunteer role.
- Requester and admin views can see the exact location in this prototype.
- On resolution: turn off the local location-sharing flag and append an audit entry.
- The current localStorage implementation is a UI demonstration only. Real privacy requires server-side authorization, authenticated realtime channels, consent, retention/deletion jobs, access logs and security testing.

## Viva demonstration script

1. Open Requester and create a new Accident request.
2. Explain GPS permission before granting it. Show the GPS accuracy chip, accuracy circle, retry above 50 m, draggable pin and live coordinates.
3. Search a landmark or tap the map. Show the readable address fallback and generated Plus Code.
4. Add a landmark and highway direction. Generate the QR and share/copy the location pack.
5. Submit the request. Switch to Volunteer in a second tab or same browser demo profile.
6. Show the blurred/coarse zone and explain why exact location is hidden before acceptance.
7. Accept the request. Show exact pin, route/fallback ETA, navigation links, compass permission and nearby resource layer.
8. Enable volunteer GPS in the demo and show the moving marker on the Requester tab. Approach within 30 m in a controlled demo or explain the geofence prompt.
9. Open Safe Journey and use Test mode. Cancel once, then repeat and allow the countdown to open a draft request for review.
10. Switch to Admin and play the incident replay. Explain that event positions and the escalation ladder are illustrative.

## Important implementation boundaries

This is an academic demonstration. Browser GPS can be inaccurate; the OSM address/route/resource services are public community services; demo location sharing works only within the same browser profile; crash detection is experimental and not validated; volunteer ETAs, map resources and event replay may be illustrative; no automatic call, SMS, dispatch or external emergency notification is sent. Do not use the prototype for real emergency coordination.

## Optional Supabase foundation

Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Run `supabase/schema.sql` in the Supabase SQL editor. The main demo workflow still uses localStorage. Before production, implement authenticated roles, server-enforced row-level policies, secure assignment transactions, realtime subscriptions, retention/deletion, monitoring and abuse prevention. Never expose a Supabase service-role key in browser code.
