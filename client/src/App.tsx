import { type FormEvent, useMemo, useState } from "react";
import { AirportAutocomplete } from "./AirportAutocomplete";
import { searchRoutes, type RouteResult, type SearchPayload } from "./api";

function formatHrsMin(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function riskClass(r: RouteResult["risk"]): string {
  if (r === "low") return "r-low";
  if (r === "medium") return "r-med";
  return "r-high";
}

export default function App() {
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [origin, setOrigin] = useState({ query: "SLC", label: "Salt Lake City · SLC" });
  const [destination, setDestination] = useState({ query: "JFK", label: "New York · JFK" });
  const [departureDate, setDepartureDate] = useState(today);
  const [returnDate, setReturnDate] = useState("");
  const [tripType, setTripType] = useState<SearchPayload["tripType"]>("one_way");
  const [baggage, setBaggage] = useState<SearchPayload["baggage"]>("none");
  const [maxTravelHours, setMaxTravelHours] = useState(30);
  const [currency, setCurrency] = useState("USD");
  const [flexDays, setFlexDays] = useState(2);
  const [nearbyMiles, setNearbyMiles] = useState(100);
  const [includeExperimental, setIncludeExperimental] = useState(false);
  const [loading, setLoading] = useState(false);
  const [routes, setRoutes] = useState<RouteResult[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload: SearchPayload = {
        originQuery: origin.query.trim(),
        destinationQuery: destination.query.trim(),
        departureDate,
        returnDate: returnDate || undefined,
        tripType,
        baggage,
        maxTravelHours,
        currency,
        flexDays,
        nearbyMiles,
        includeExperimental,
      };
      const data = await searchRoutes(payload);
      setRoutes(data.routes);
      setWarnings(data.warnings);
    } catch {
      setError("Could not reach the API. Run `npm run dev` from the project root.");
      setRoutes([]);
      setWarnings([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <header>
        <h1>Cheapest flight routes</h1>
        <p>
          Cost-first routing with multi-leg itineraries, nearby airports, baggage fee modeling, and risk flags. Fares and
          schedules are <strong>demo data</strong> (no Amadeus). If you see ranked itineraries with prices and legs, the
          app is working — live shopping would replace the mock catalog only.
        </p>
        <p className="info-strip">
          Tip: type a city, country, or region (e.g. <em>France</em>, <em>Asia</em>) and pick an airport, or choose a{" "}
          <strong>Nearby</strong> airport in the list.
        </p>
      </header>

      <form className="card grid form-grid" onSubmit={onSubmit}>
        <AirportAutocomplete
          id="origin"
          label="Origin"
          placeholder="Type city, country, or code…"
          value={origin}
          onChange={setOrigin}
          nearbyMiles={nearbyMiles}
        />
        <AirportAutocomplete
          id="dest"
          label="Destination"
          placeholder="Type city, country, or code…"
          value={destination}
          onChange={setDestination}
          nearbyMiles={nearbyMiles}
        />
        <div>
          <label htmlFor="dep">Departure</label>
          <input id="dep" type="date" value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="rt">Trip</label>
          <select id="rt" value={tripType} onChange={(e) => setTripType(e.target.value as SearchPayload["tripType"])}>
            <option value="one_way">One way</option>
            <option value="round_trip">Round trip</option>
          </select>
        </div>
        {tripType === "round_trip" ? (
          <div>
            <label htmlFor="ret">Return (optional)</label>
            <input id="ret" type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
          </div>
        ) : null}
        <div>
          <label htmlFor="bag">Baggage</label>
          <select id="bag" value={baggage} onChange={(e) => setBaggage(e.target.value as SearchPayload["baggage"])}>
            <option value="none">No checked/carry-on fee tier</option>
            <option value="carry_on">Carry-on (ULCC fee model)</option>
            <option value="checked">Checked bag (fee model)</option>
          </select>
        </div>
        <div className="row" style={{ gridColumn: "1 / -1" }}>
          <div>
            <label htmlFor="maxh">Max travel time (hours)</label>
            <input
              id="maxh"
              type="number"
              min={2}
              max={72}
              value={maxTravelHours}
              onChange={(e) => setMaxTravelHours(Number(e.target.value))}
            />
          </div>
          <div>
            <label htmlFor="cur">Currency</label>
            <select id="cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="BRL">BRL</option>
              <option value="JPY">JPY</option>
            </select>
          </div>
          <div>
            <label htmlFor="flex">± days (scan width)</label>
            <input
              id="flex"
              type="number"
              min={0}
              max={14}
              value={flexDays}
              onChange={(e) => setFlexDays(Number(e.target.value))}
            />
          </div>
          <div>
            <label htmlFor="near">Nearby airports (miles)</label>
            <input
              id="near"
              type="number"
              min={0}
              max={500}
              value={nearbyMiles}
              onChange={(e) => setNearbyMiles(Number(e.target.value))}
            />
          </div>
        </div>
        <div style={{ gridColumn: "1 / -1" }} className="chk">
          <input
            id="exp"
            type="checkbox"
            checked={includeExperimental}
            onChange={(e) => setIncludeExperimental(e.target.checked)}
          />
          <label htmlFor="exp" style={{ margin: 0, fontWeight: 500, color: "var(--text)" }}>
            Include experimental strategies (hidden-city style — higher risk; may violate airline rules)
          </label>
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Searching…" : "Find cheapest routes"}
          </button>
        </div>
      </form>

      {error ? <p className="empty">{error}</p> : null}

      {warnings.length > 0 ? (
        <div className="warn-banner">
          {warnings.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
      ) : null}

      <section className="results">
        {routes.length === 0 && !loading && !error ? (
          <p className="empty">Submit the form to see ranked itineraries.</p>
        ) : null}
        {routes.map((r) => (
          <article key={r.rank + r.legs.map((l) => l.flightNo).join()} className="route-card">
            <div className="route-head">
              <div>
                <span className="price">
                  {r.currency} {r.totalPrice.toFixed(2)}
                </span>
                <span className="meta" style={{ marginLeft: "0.75rem" }}>
                  {formatHrsMin(r.totalTravelMin)} total
                </span>
              </div>
              <div className="badges">
                <span className={"badge " + riskClass(r.risk)}>Risk: {r.risk}</span>
                <span className="badge">Score {r.riskScore}</span>
                {r.selfTransfer ? <span className="badge flag">Self-transfer</span> : null}
                {r.hiddenCity ? <span className="badge flag">Hidden-city</span> : null}
                {r.budgetFeesApplied ? <span className="badge flag">ULCC fees</span> : null}
              </div>
            </div>
            <div className="timeline">
              {r.legs.map((leg, idx) => (
                <div key={leg.flightNo + idx}>
                  <div className="leg">
                    <code>
                      {leg.depIata} {leg.depLocal}
                    </code>
                    <div>
                      <strong>
                        {leg.airline} {leg.flightNo}
                      </strong>
                      <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                        {formatHrsMin(leg.durationMin)} in air
                      </div>
                    </div>
                    <code>
                      {leg.arrIata} {leg.arrLocal}
                    </code>
                  </div>
                  {idx < r.layoversMin.length ? (
                    <div className="lay">Layover {formatHrsMin(r.layoversMin[idx] ?? 0)} at {r.legs[idx]?.arrIata}</div>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="why">
              <strong>Why this price / risk</strong>
              <ul>
                {r.whyCheap.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      <footer>
        Educational demo — not flight advice. Hidden-city and split-ticket strategies can breach airline contracts; verify
        rules before booking.
      </footer>
    </div>
  );
}
