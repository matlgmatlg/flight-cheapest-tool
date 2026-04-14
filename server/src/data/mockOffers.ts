import type { FlightOfferRow, SegmentTemplate } from "../types.js";

let id = 0;
function oid(): string {
  return `o${++id}`;
}

function seg(p: Omit<SegmentTemplate, "id"> & { id?: string }): SegmentTemplate {
  return {
    id: p.id ?? `s${id}-${p.flightNo}`,
    airline: p.airline,
    flightNo: p.flightNo,
    depIata: p.depIata,
    arrIata: p.arrIata,
    depMin: p.depMin,
    arrMin: p.arrMin,
    baseUsd: p.baseUsd,
    isBudgetAirline: p.isBudgetAirline,
  };
}

/** Synthetic one-way offers: multi-segment = single ticket; we also emit separate one-leg offers for self-transfer pairing */
function offer(segments: SegmentTemplate[], taxesUsd: number, currencyQuote = "USD"): FlightOfferRow {
  return {
    offerId: oid(),
    segments: segments.map((s, i) => ({ ...s, id: `${segments[0].flightNo}-${i}` })),
    taxesUsd,
    currencyQuote,
  };
}

/**
 * Rich mock catalog: connections through DEN, LAS, PHX, ORD, ATL, etc.
 * Prices chosen so indirect routes often beat nonstop (demo positioning).
 */
export const MOCK_OFFERS: FlightOfferRow[] = [
  // SLC -> NYC market
  offer([seg({ airline: "Delta", flightNo: "DL2840", depIata: "SLC", arrIata: "JFK", depMin: 420, arrMin: 990, baseUsd: 289, id: "a1" })], 52),
  offer([seg({ airline: "JetBlue", flightNo: "B61402", depIata: "SLC", arrIata: "JFK", depMin: 720, arrMin: 1275, baseUsd: 265, id: "a2" })], 48),
  offer(
    [
      seg({ airline: "Frontier", flightNo: "F91204", depIata: "SLC", arrIata: "DEN", depMin: 390, arrMin: 510, baseUsd: 59, isBudgetAirline: true, id: "b1" }),
      seg({ airline: "Frontier", flightNo: "F91588", depIata: "DEN", arrIata: "JFK", depMin: 600, arrMin: 1140, baseUsd: 112, isBudgetAirline: true, id: "b2" }),
    ],
    62
  ),
  offer(
    [
      seg({ airline: "Southwest", flightNo: "WN1844", depIata: "SLC", arrIata: "LAS", depMin: 405, arrMin: 465, baseUsd: 79, id: "c1" }),
      seg({ airline: "Spirit", flightNo: "NK440", depIata: "LAS", arrIata: "EWR", depMin: 540, arrMin: 1230, baseUsd: 98, isBudgetAirline: true, id: "c2" }),
    ],
    58
  ),
  // Positioning: Provo area users might use SLC — include cheap SLC-DEN + DEN-JFK as separate tickets (two offers merged by engine)
  offer([seg({ airline: "United", flightNo: "UA1234", depIata: "SLC", arrIata: "DEN", depMin: 435, arrMin: 515, baseUsd: 99, id: "d1" })], 24),
  offer([seg({ airline: "United", flightNo: "UA567", depIata: "DEN", arrIata: "JFK", depMin: 630, arrMin: 1185, baseUsd: 119, id: "d2" })], 28),

  // SLC -> LAX
  offer([seg({ airline: "Delta", flightNo: "DL675", depIata: "SLC", arrIata: "LAX", depMin: 480, arrMin: 570, baseUsd: 129, id: "e1" })], 32),
  offer([seg({ airline: "Alaska", flightNo: "AS336", depIata: "SLC", arrIata: "SFO", depMin: 495, arrMin: 600, baseUsd: 119, id: "e2" })], 30),
  offer(
    [
      seg({ airline: "Frontier", flightNo: "F9201", depIata: "SLC", arrIata: "LAS", depMin: 360, arrMin: 420, baseUsd: 39, isBudgetAirline: true, id: "f1" }),
      seg({ airline: "Frontier", flightNo: "F9302", depIata: "LAS", arrIata: "LAX", depMin: 480, arrMin: 510, baseUsd: 29, isBudgetAirline: true, id: "f2" }),
    ],
    48
  ),

  // SLC -> London (via JFK)
  offer(
    [
      seg({ airline: "Delta", flightNo: "DL2840", depIata: "SLC", arrIata: "JFK", depMin: 420, arrMin: 990, baseUsd: 289, id: "g1" }),
      seg({ airline: "Delta", flightNo: "DL2", depIata: "JFK", arrIata: "LHR", depMin: 1200, arrMin: 1560, baseUsd: 340, id: "g2" }),
    ],
    210
  ),
  offer(
    [
      seg({ airline: "American", flightNo: "AA100", depIata: "SLC", arrIata: "ORD", depMin: 450, arrMin: 690, baseUsd: 199, id: "h1" }),
      seg({ airline: "American", flightNo: "AA86", depIata: "ORD", arrIata: "LHR", depMin: 780, arrMin: 1320, baseUsd: 410, id: "h2" }),
    ],
    245
  ),

  // JFK -> LAX (for hidden-city style demo: SLC-JFK-LAX cheaper than SLC-LAX in some cases — we add explicit hidden-city candidate)
  offer(
    [
      seg({ airline: "Delta", flightNo: "DL415", depIata: "SLC", arrIata: "JFK", depMin: 420, arrMin: 990, baseUsd: 189, id: "hc1" }),
      seg({ airline: "Delta", flightNo: "DL466", depIata: "JFK", arrIata: "LAX", depMin: 1020, arrMin: 1335, baseUsd: 79, id: "hc2" }),
    ],
    62
  ),

  // Hidden-city demo: ticket to MIA via JFK — cheaper than nonstop SLC-JFK for same first segment market
  offer(
    [
      seg({ airline: "American", flightNo: "AA778", depIata: "SLC", arrIata: "JFK", depMin: 400, arrMin: 955, baseUsd: 165, id: "hcj1" }),
      seg({ airline: "American", flightNo: "AA112", depIata: "JFK", arrIata: "MIA", depMin: 1030, arrMin: 1215, baseUsd: 42, id: "hcj2" }),
    ],
    54
  ),

  // Cross-metro: EWR vs JFK
  offer([seg({ airline: "United", flightNo: "UA1600", depIata: "SLC", arrIata: "EWR", depMin: 435, arrMin: 1005, baseUsd: 255, id: "i1" })], 50),

  // Europe internal
  offer([seg({ airline: "Lufthansa", flightNo: "LH920", depIata: "FRA", arrIata: "LHR", depMin: 600, arrMin: 720, baseUsd: 89, id: "j1" })], 45),
  offer([seg({ airline: "Air France", flightNo: "AF1380", depIata: "CDG", arrIata: "LHR", depMin: 540, arrMin: 615, baseUsd: 75, id: "j2" })], 42),
];

/** Index segments by (dep, arr) for graph building */
export function allSegmentsFromOffers(): SegmentTemplate[] {
  const list: SegmentTemplate[] = [];
  for (const o of MOCK_OFFERS) {
    for (const s of o.segments) list.push({ ...s });
  }
  return list;
}
