import { searchAirportsWithSuggestionsLocal } from "./airportSearchLocal";

export type BaggageOption = "none" | "carry_on" | "checked";
export type TripType = "one_way" | "round_trip";

/** `query` = value sent to search API (IATA after pick, or free text while typing) */
export interface AirportFieldValue {
  query: string;
  label: string;
}

export interface AirportDto {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  metro?: string;
  countryName?: string;
  region?: string;
}

export interface AirportSuggestionDto {
  airport: AirportDto;
  kind: "match" | "nearby";
  nearOf?: string;
  nearCity?: string;
  distanceMi?: number;
}

/** Accepts current API (`suggestions`) and older/alternate servers that return `airports` or flat airport rows. */
function normalizeAirportSuggestions(payload: unknown): AirportSuggestionDto[] {
  if (!payload || typeof payload !== "object") return [];
  const rec = payload as Record<string, unknown>;
  const raw = rec.suggestions ?? rec.airports;
  if (!Array.isArray(raw)) return [];
  const out: AirportSuggestionDto[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    if (o.airport && typeof o.airport === "object") {
      const kind = o.kind === "nearby" ? "nearby" : "match";
      out.push({
        airport: o.airport as AirportDto,
        kind,
        nearOf: typeof o.nearOf === "string" ? o.nearOf : undefined,
        nearCity: typeof o.nearCity === "string" ? o.nearCity : undefined,
        distanceMi: typeof o.distanceMi === "number" ? o.distanceMi : undefined,
      });
      continue;
    }
    if (typeof o.iata === "string") {
      out.push({ airport: o as unknown as AirportDto, kind: "match" });
    }
  }
  return out;
}

function apiBase(): string {
  const b = import.meta.env.VITE_API_BASE;
  return typeof b === "string" ? b.replace(/\/$/, "") : "";
}

async function tryFetchAirportSuggestions(q: string, nearbyMiles: number): Promise<AirportSuggestionDto[] | null> {
  const params = new URLSearchParams({ q, nearbyMiles: String(nearbyMiles), limit: "28" });
  const url = `${apiBase()}/api/airports?${params}`;
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    return null;
  }
  const ct = res.headers.get("content-type") ?? "";
  if (!res.ok || !ct.includes("application/json")) return null;
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    return null;
  }
  const suggestions = normalizeAirportSuggestions(json);
  return suggestions.length > 0 ? suggestions : null;
}

export async function fetchAirportSuggestions(q: string, nearbyMiles = 150): Promise<{ suggestions: AirportSuggestionDto[] }> {
  const fromApi = await tryFetchAirportSuggestions(q, nearbyMiles);
  if (fromApi) return { suggestions: fromApi };
  return { suggestions: searchAirportsWithSuggestionsLocal(q, 28, nearbyMiles) };
}

export interface SearchPayload {
  originQuery: string;
  destinationQuery: string;
  departureDate: string;
  returnDate?: string;
  tripType: TripType;
  baggage: BaggageOption;
  maxTravelHours: number;
  currency: string;
  flexDays: number;
  nearbyMiles: number;
  includeExperimental: boolean;
}

export interface LegOut {
  airline: string;
  flightNo: string;
  depIata: string;
  arrIata: string;
  depLocal: string;
  arrLocal: string;
  durationMin: number;
}

export interface RouteResult {
  rank: number;
  totalPrice: number;
  currency: string;
  legs: LegOut[];
  layoversMin: number[];
  totalTravelMin: number;
  selfTransfer: boolean;
  hiddenCity: boolean;
  budgetFeesApplied: boolean;
  risk: "low" | "medium" | "high";
  riskScore: number;
  whyCheap: string[];
  ticketsCount: number;
}

export async function searchRoutes(payload: SearchPayload): Promise<{ routes: RouteResult[]; warnings: string[] }> {
  const res = await fetch(`${apiBase()}/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Search failed");
  const data = (await res.json()) as Record<string, unknown>;
  return {
    routes: Array.isArray(data.routes) ? (data.routes as RouteResult[]) : [],
    warnings: Array.isArray(data.warnings) ? (data.warnings as string[]) : [],
  };
}
