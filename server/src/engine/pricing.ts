import type { BaggageOption } from "../types.js";

/** Static FX to USD (demo) */
const RATES_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  BRL: 0.19,
  JPY: 0.0067,
};

export function convertFromUsd(amountUsd: number, currency: string): number {
  const c = currency.toUpperCase();
  const rate = RATES_TO_USD[c];
  if (!rate) return amountUsd;
  return Math.round((amountUsd / rate) * 100) / 100;
}

function baggageFeeUsd(baggage: BaggageOption, legs: { isBudget?: boolean }[]): number {
  let extra = 0;
  for (const leg of legs) {
    if (baggage === "carry_on") extra += leg.isBudget ? 45 : 0;
    if (baggage === "checked") extra += leg.isBudget ? 70 : 35;
  }
  return extra;
}

export interface PricingInput {
  baseSum: number;
  taxesUsd: number;
  baggage: BaggageOption;
  legs: { isBudget?: boolean }[];
  ticketsCount: number;
  selfTransfer: boolean;
  currency: string;
}

export function totalPrice(input: PricingInput): { total: number; budgetFeesApplied: boolean } {
  const bag = baggageFeeUsd(input.baggage, input.legs);
  /** Approximate OTA payment/booking fee per ticket when self-transfer */
  const bookingTotal = input.selfTransfer ? 14 * input.ticketsCount : 0;
  const totalUsd = input.baseSum + input.taxesUsd + bag + bookingTotal;
  const budgetFeesApplied = input.legs.some((l) => l.isBudget) && input.baggage !== "none";
  return {
    total: convertFromUsd(totalUsd, input.currency),
    budgetFeesApplied,
  };
}
