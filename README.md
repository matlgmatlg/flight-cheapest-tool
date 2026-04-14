# Flight cheapest route tool

A working **full-stack** demo: Express API + React UI that ranks itineraries by **total estimated price** (fares + taxes + optional baggage and self-transfer booking fees), with **risk flags** and short explanations.

Data is **mock** (schedules and prices centered on **SLC** and major US/European hubs) so you can run everything locally without API keys. The same pipeline can later be wired to Amadeus or aggregators.

## Quick start

```bash
cd flight-cheapest-tool
npm install
npm run dev
```

- **UI:** http://127.0.0.1:5173 (Vite dev server, proxies `/api` to the backend)
- **API:** http://127.0.0.1:8787

Try **SLC → JFK** (or “New York”) to see multi-stop, metro-area (JFK/EWR), and optional **experimental** hidden-city style itineraries (checkbox).

## Production-style single port

Build the client, then start the server (serves `client/dist` and the API on one port):

```bash
npm run build
npm run start -w server
```

Open http://127.0.0.1:8787

## API

- `GET /api/health` — health check
- `GET /api/airports?q=paris&nearbyMiles=150&limit=24` — autocomplete: text matches on city, country, region, IATA, plus **nearby** airports (within `nearbyMiles` of top matches). Response: `{ suggestions: AirportSuggestion[] }`.
- `POST /api/search` — JSON body matches `SearchRequestBody` in `server/src/types.ts`

## Notes

- **Hidden-city** and **self-transfer** strategies are labeled for transparency; many airlines restrict or prohibit throwaway segments; this is not a booking recommendation.
- **JFK** and **EWR** share the **NYC** metro in the demo, so a “JFK” destination search can include Newark if it is cheaper.
