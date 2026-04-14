import cors from "cors";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { searchAirportsWithSuggestions } from "./data/airports.js";
import { searchCheapestRoutes } from "./engine/search.js";
import type { SearchRequestBody } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 8787;

const clientDist = path.resolve(__dirname, "../../client/dist");

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "flight-cheapest-tool" });
});

app.get("/api/airports", (req, res) => {
  const q = String(req.query.q ?? "");
  const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 24));
  const nearbyMiles = Math.min(400, Math.max(50, Number(req.query.nearbyMiles) || 150));
  const suggestions = searchAirportsWithSuggestions(q, limit, nearbyMiles);
  res.json({ suggestions });
});

app.post("/api/search", (req, res) => {
  const body = req.body as Partial<SearchRequestBody>;
  try {
    const result = searchCheapestRoutes({
      originQuery: String(body.originQuery ?? ""),
      destinationQuery: String(body.destinationQuery ?? ""),
      departureDate: String(body.departureDate ?? new Date().toISOString().slice(0, 10)),
      returnDate: body.returnDate,
      tripType: body.tripType === "round_trip" ? "round_trip" : "one_way",
      baggage: body.baggage === "carry_on" || body.baggage === "checked" ? body.baggage : "none",
      maxTravelHours: Number(body.maxTravelHours) || 24,
      currency: String(body.currency ?? "USD").toUpperCase(),
      flexDays: Math.min(14, Math.max(0, Number(body.flexDays) || 0)),
      nearbyMiles: Math.min(500, Math.max(0, Number(body.nearbyMiles) || 0)),
      includeExperimental: Boolean(body.includeExperimental),
    });
    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Search failed", routes: [], warnings: [] });
  }
});

app.use(express.static(clientDist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api")) return next();
  res.sendFile(path.join(clientDist, "index.html"), (err) => {
    if (err) next();
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`flight-cheapest listening on ${PORT} (API + UI when client/dist exists)`);
});
