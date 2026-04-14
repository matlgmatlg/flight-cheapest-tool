import { airportsWithinMiles, distanceMiles, getAirport, searchAirports } from "../data/airports.js";
import { MOCK_OFFERS } from "../data/mockOffers.js";
import type { Airport, BaggageOption, FlightOfferRow, LegOut, RouteResult, SegmentTemplate, TripType } from "../types.js";
import { totalPrice } from "./pricing.js";
import { computeRisk } from "./risk.js";

const MIN_CONNECT_SELF_MIN = 90;
const MIN_CONNECT_SINGLE_MIN = 45;

function minutesToClock(m: number): string {
  const mm = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(mm / 60);
  const min = mm % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function legDuration(depMin: number, arrMin: number): number {
  let a = arrMin;
  if (a < depMin) a += 1440;
  return a - depMin;
}

function layoversForSegments(segments: { depMin: number; arrMin: number; depIata: string; arrIata: string }[]): number[] {
  const lay: number[] = [];
  for (let i = 1; i < segments.length; i++) {
    const prev = segments[i - 1]!;
    const cur = segments[i]!;
    let gap = cur.depMin - prev.arrMin;
    if (gap < 0) gap += 1440;
    lay.push(gap);
  }
  return lay;
}

function totalTripMinutes(segments: { depMin: number; arrMin: number }[]): number {
  if (segments.length === 0) return 0;
  const first = segments[0]!;
  const last = segments[segments.length - 1]!;
  let start = first.depMin;
  let end = last.arrMin;
  if (end < start) end += 1440;
  return end - start;
}

function resolveAirportsFromQuery(query: string): Airport[] {
  const q = query.trim();
  if (!q) return [];
  const upper = q.toUpperCase();
  if (upper.length === 3) {
    const exact = getAirport(upper);
    if (exact) return [exact];
  }
  const found = searchAirports(q, 8);
  return found.length ? found : [];
}

function expandAirports(anchors: Airport[], nearbyMiles: number): Airport[] {
  const map = new Map<string, Airport>();
  for (const a of anchors) {
    for (const x of airportsWithinMiles(a, nearbyMiles)) map.set(x.iata, x);
  }
  return [...map.values()];
}

function destMatchesMetro(userDests: Set<string>, arrIata: string, nearbyMiles: number): boolean {
  if (userDests.has(arrIata)) return true;
  const ap = getAirport(arrIata);
  if (!ap) return false;
  for (const d of userDests) {
    const destAp = getAirport(d);
    if (!destAp) continue;
    if (ap.metro && destAp.metro && ap.metro === destAp.metro) return true;
    if (distanceMiles(ap.lat, ap.lon, destAp.lat, destAp.lon) <= nearbyMiles + 5) return true;
  }
  return false;
}

function originMatches(userOrigins: Set<string>, depIata: string): boolean {
  return userOrigins.has(depIata);
}

interface BuiltRoute {
  segments: FlightOfferRow["segments"];
  /** one ticket vs two */
  tickets: FlightOfferRow[];
  hiddenCity: boolean;
  hiddenExplanation?: string;
}

function buildLegsFromSegments(segments: SegmentTemplate[]): LegOut[] {
  return segments.map((s) => ({
    airline: s.airline,
    flightNo: s.flightNo,
    depIata: s.depIata,
    arrIata: s.arrIata,
    depLocal: minutesToClock(s.depMin),
    arrLocal: minutesToClock(s.arrMin),
    durationMin: legDuration(s.depMin, s.arrMin),
  }));
}

function offerMatchesOd(
  offer: FlightOfferRow,
  origins: Set<string>,
  dests: Set<string>,
  nearbyMiles: number,
  destPrimary: Airport[]
): BuiltRoute | null {
  const segs = offer.segments;
  if (segs.length === 0) return null;
  const first = segs[0]!;
  const last = segs[segs.length - 1]!;

  if (!originMatches(origins, first.depIata)) return null;

  // Normal: last arrival is in destination set
  if (destMatchesMetro(dests, last.arrIata, nearbyMiles)) {
    return { segments: segs, tickets: [offer], hiddenCity: false };
  }

  // Hidden city: user wants to exit at intermediate airport in dest set (ticket continues)
  if (segs.length < 2) return null;
  for (let i = 0; i < segs.length - 1; i++) {
    const exit = segs[i]!.arrIata;
    if (destMatchesMetro(dests, exit, nearbyMiles)) {
      const primary = destPrimary[0];
      const exitAp = getAirport(exit);
      const explain =
        primary && exitAp
          ? `Fare is for a ticket to ${last.arrIata}; you only fly to ${exit} (${primary.city} area). Throwaway segment ${segs[i + 1]!.depIata}→${last.arrIata}.`
          : "Hidden-city style itinerary — verify airline rules before booking.";
      return {
        segments: segs,
        tickets: [offer],
        hiddenCity: true,
        hiddenExplanation: explain,
      };
    }
  }

  return null;
}

function trySelfTransfer(origins: Set<string>, dests: Set<string>, nearbyMiles: number): BuiltRoute[] {
  const singles = MOCK_OFFERS.filter((o) => o.segments.length === 1);
  const out: BuiltRoute[] = [];
  for (const a of singles) {
    for (const b of singles) {
      if (a.offerId === b.offerId) continue;
      const s1 = a.segments[0]!;
      const s2 = b.segments[0]!;
      if (!originMatches(origins, s1.depIata)) continue;
      if (!destMatchesMetro(dests, s2.arrIata, nearbyMiles)) continue;
      if (s1.arrIata !== s2.depIata) continue;

      let lay = s2.depMin - s1.arrMin;
      if (lay < 0) lay += 1440;
      if (lay < MIN_CONNECT_SELF_MIN) continue;

      out.push({ segments: [s1, s2], tickets: [a, b], hiddenCity: false });
    }
  }
  return out;
}

function aggregatePricing(
  built: BuiltRoute,
  baggage: BaggageOption,
  currency: string
): { total: number; budgetFeesApplied: boolean; baseSum: number; taxesUsd: number; ticketsCount: number; selfTransfer: boolean } {
  const selfTransfer = built.tickets.length > 1;
  let baseSum = 0;
  let taxesUsd = 0;
  for (const t of built.tickets) {
    baseSum += t.segments.reduce((acc: number, x: SegmentTemplate) => acc + x.baseUsd, 0);
    taxesUsd += t.taxesUsd;
  }
  const legs = built.segments.map((s: SegmentTemplate) => ({ isBudget: s.isBudgetAirline }));
  const p = totalPrice({
    baseSum,
    taxesUsd,
    baggage,
    legs,
    ticketsCount: built.tickets.length,
    selfTransfer,
    currency,
  });
  return {
    total: p.total,
    budgetFeesApplied: p.budgetFeesApplied,
    baseSum,
    taxesUsd,
    ticketsCount: built.tickets.length,
    selfTransfer,
  };
}

function whyCheap(built: BuiltRoute): string[] {
  const lines: string[] = [];
  if (built.tickets.length > 1) lines.push("Combines two separate bookings (self-transfer) that undercut some nonstops.");
  if (built.segments.length > 1 && built.tickets.length === 1) lines.push("Multi-stop single ticket — often priced lower than nonstop on this mock market.");
  if (built.hiddenCity) lines.push("Uses a fare priced to a farther destination; you exit early (high policy risk).");
  if (built.segments.some((s: SegmentTemplate) => s.isBudgetAirline))
    lines.push("Includes ultra-low-cost segments — base fare is low; fees may apply.");
  return lines.slice(0, 5);
}

export interface SearchParams {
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

export function searchCheapestRoutes(params: SearchParams): { routes: RouteResult[]; warnings: string[] } {
  const warnings: string[] = [];
  const originAnchors = resolveAirportsFromQuery(params.originQuery);
  const destAnchors = resolveAirportsFromQuery(params.destinationQuery);

  if (!originAnchors.length) warnings.push(`No airport matched origin "${params.originQuery}". Try a city name or IATA code (e.g. SLC).`);
  if (!destAnchors.length) warnings.push(`No airport matched destination "${params.destinationQuery}".`);

  if (!originAnchors.length || !destAnchors.length) {
    return { routes: [], warnings };
  }

  const origins = new Set(expandAirports(originAnchors, params.nearbyMiles).map((a) => a.iata));
  const destExpanded = expandAirports(destAnchors, params.nearbyMiles);
  const dests = new Set(destExpanded.map((a) => a.iata));

  const maxMin = Math.max(1, params.maxTravelHours) * 60;
  const candidates: BuiltRoute[] = [];

  for (const offer of MOCK_OFFERS) {
    const m = offerMatchesOd(offer, origins, dests, params.nearbyMiles, destAnchors);
    if (!m) continue;
    if (m.hiddenCity && !params.includeExperimental) continue;
    candidates.push(m);
  }

  candidates.push(...trySelfTransfer(origins, dests, params.nearbyMiles));

  const seen = new Set<string>();
  const routes: RouteResult[] = [];

  for (const built of candidates) {
    const layovers = layoversForSegments(built.segments);
    const tripMin = totalTripMinutes(built.segments);
    if (tripMin > maxMin) continue;

    let layoversOk = true;
    for (const lay of layovers) {
      const minOk = built.tickets.length > 1 ? MIN_CONNECT_SELF_MIN : MIN_CONNECT_SINGLE_MIN;
      if (lay < minOk) {
        layoversOk = false;
        break;
      }
    }
    if (!layoversOk) continue;

    const key = built.segments.map((s: SegmentTemplate) => `${s.flightNo}:${s.depIata}-${s.arrIata}`).join("|");
    if (seen.has(key)) continue;
    seen.add(key);

    const pricing = aggregatePricing(built, params.baggage, params.currency);
    const riskInput = {
      selfTransfer: pricing.selfTransfer,
      hiddenCity: built.hiddenCity,
      layoversMin: layovers,
      minConnectionMin: pricing.selfTransfer ? MIN_CONNECT_SELF_MIN : MIN_CONNECT_SINGLE_MIN,
    };
    const risk = computeRisk(riskInput);

    let multiplier = 1;
    if (params.tripType === "round_trip") {
      multiplier = 1.88;
      if (!params.returnDate) warnings.push("Round trip: return date optional in demo — pricing uses a flat 1.88× outbound mock factor.");
    }

    const total = Math.round(pricing.total * multiplier * 100) / 100;

    const why = whyCheap(built);
    if (built.hiddenExplanation) why.unshift(built.hiddenExplanation);

    routes.push({
      rank: 0,
      totalPrice: total,
      currency: params.currency.toUpperCase(),
      legs: buildLegsFromSegments(built.segments),
      layoversMin: layovers,
      totalTravelMin: tripMin,
      selfTransfer: pricing.selfTransfer,
      hiddenCity: built.hiddenCity,
      budgetFeesApplied: pricing.budgetFeesApplied,
      risk: risk.level,
      riskScore: risk.score,
      whyCheap: [...new Set([...why, ...risk.why])],
      ticketsCount: pricing.ticketsCount,
    });
  }

  routes.sort((a, b) => a.totalPrice - b.totalPrice);
  routes.forEach((r, i) => {
    r.rank = i + 1;
    if (i === 0) r.whyCheap.unshift("Lowest total among results for this search (demo fares).");
  });

  return { routes: routes.slice(0, 40), warnings };
}
