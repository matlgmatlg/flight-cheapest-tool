import type { AirportDto, AirportSuggestionDto } from "./api";
import catalogRaw from "./data/airportsCatalog.json";
import { COUNTRY_NAME, COUNTRY_REGION } from "./data/countryMeta";

type Airport = AirportDto;

function enrich(a: Airport): Airport {
  const countryName = COUNTRY_NAME[a.country] ?? a.country;
  const region = COUNTRY_REGION[a.country] ?? "Other";
  return { ...a, countryName, region };
}

const AIRPORTS: Airport[] = (catalogRaw as Airport[]).map(enrich);

function scoreAirport(q: string, a: Airport): number {
  if (!q) return 0;
  const s = q.toLowerCase().trim();
  const iata = a.iata.toLowerCase();
  const city = a.city.toLowerCase();
  const name = a.name.toLowerCase();
  const country = a.country.toLowerCase();
  const countryName = (a.countryName ?? "").toLowerCase();
  const region = (a.region ?? "").toLowerCase();
  const metro = (a.metro ?? "").toLowerCase();

  let score = 0;
  if (iata === s) score += 1200;
  else if (iata.startsWith(s)) score += 700;
  else if (iata.includes(s)) score += 400;

  if (city === s) score += 900;
  else if (city.startsWith(s)) score += 550;
  else if (city.includes(s)) score += 350;

  if (metro && (metro === s || metro.startsWith(s))) score += 500;

  if (name.includes(s)) score += 280;
  if (country === s || countryName.includes(s)) score += 320;
  if (region.includes(s)) score += 300;

  if (s === "uk" && a.country === "GB") score += 250;
  if (s === "usa" && a.country === "US") score += 250;
  if (s === "u.s." || s === "america") score += a.country === "US" ? 200 : 0;

  return score;
}

function searchAirports(q: string, limit = 20): Airport[] {
  const s = q.trim().toLowerCase();
  if (!s) return AIRPORTS.slice(0, limit);
  const ranked = AIRPORTS.map((a) => ({ a, score: scoreAirport(s, a) }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
  if (ranked.length) return ranked.slice(0, limit);
  return AIRPORTS.filter(
    (a) =>
      a.iata.toLowerCase().includes(s) ||
      a.city.toLowerCase().includes(s) ||
      a.name.toLowerCase().includes(s)
  ).slice(0, limit);
}

function distanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Same behavior as the server — used when `/api` is missing (e.g. static Vercel) or fails. */
export function searchAirportsWithSuggestionsLocal(
  q: string,
  limit = 24,
  nearbyMiles = 150
): AirportSuggestionDto[] {
  const s = q.trim();
  if (!s) {
    return AIRPORTS.slice(0, Math.min(12, limit)).map((a) => ({ airport: a, kind: "match" as const }));
  }

  const matches = searchAirports(s, 40);
  const out: AirportSuggestionDto[] = [];
  const seen = new Set<string>();

  for (const a of matches) {
    if (seen.has(a.iata)) continue;
    seen.add(a.iata);
    out.push({ airport: a, kind: "match" });
    if (out.length >= limit) return out;
  }

  const anchors = matches.slice(0, 6);
  for (const anchor of anchors) {
    for (const other of AIRPORTS) {
      if (other.iata === anchor.iata) continue;
      if (seen.has(other.iata)) continue;
      const dist = distanceMiles(anchor.lat, anchor.lon, other.lat, other.lon);
      if (dist > 0 && dist <= nearbyMiles) {
        seen.add(other.iata);
        out.push({
          airport: other,
          kind: "nearby",
          nearOf: anchor.iata,
          nearCity: anchor.city,
          distanceMi: Math.round(dist),
        });
        if (out.length >= limit) return out;
      }
    }
  }

  return out;
}
