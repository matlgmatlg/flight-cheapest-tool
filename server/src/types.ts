export type BaggageOption = "none" | "carry_on" | "checked";
export type TripType = "one_way" | "round_trip";
export type RiskLevel = "low" | "medium" | "high";

export interface Airport {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  metro?: string;
  /** English country name for search (e.g. "United States") */
  countryName?: string;
  /** Broad world region for search (e.g. "Europe", "North America") */
  region?: string;
}

/** Suggestion row for autocomplete (includes nearby airports) */
export interface AirportSuggestion {
  airport: Airport;
  kind: "match" | "nearby";
  /** When kind is nearby: anchor airport IATA (e.g. searched LAX → nearby SNA) */
  nearOf?: string;
  nearCity?: string;
  distanceMi?: number;
}

/** One scheduled segment from mock or API */
export interface SegmentTemplate {
  id: string;
  airline: string;
  flightNo: string;
  depIata: string;
  arrIata: string;
  /** Minutes from midnight on base date (UTC simplified as local for demo) */
  depMin: number;
  arrMin: number;
  /** Base fare USD before fees */
  baseUsd: number;
  isBudgetAirline?: boolean;
}

export interface FlightOfferRow {
  offerId: string;
  /** Single-ticket itinerary segments (same PNR simulation) */
  segments: SegmentTemplate[];
  /** Taxes + carrier surcharges in USD (simplified) */
  taxesUsd: number;
  currencyQuote: string;
}

export interface SearchRequestBody {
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
  risk: RiskLevel;
  riskScore: number;
  whyCheap: string[];
  ticketsCount: number;
}
