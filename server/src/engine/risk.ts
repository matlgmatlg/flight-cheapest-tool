import type { RiskLevel } from "../types.js";

export function computeRisk(params: {
  selfTransfer: boolean;
  hiddenCity: boolean;
  layoversMin: number[];
  minConnectionMin: number;
}): { level: RiskLevel; score: number; why: string[] } {
  let score = 0;
  const why: string[] = [];

  if (params.selfTransfer) {
    score += 35;
    why.push("Separate tickets — missed connection is not protected by a single airline.");
  }
  if (params.hiddenCity) {
    score += 40;
    why.push("Hidden-city style fare — airline rules may prohibit; bags may through-check.");
  }
  for (const lay of params.layoversMin) {
    if (lay < params.minConnectionMin) {
      score += 25;
      why.push(`Tight layover (${lay} min) — elevated misconnect risk.`);
      break;
    }
  }
  if (params.layoversMin.some((l) => l < 45)) {
    score += 15;
    why.push("Very short connection buffer.");
  }

  let level: RiskLevel = "low";
  if (score >= 35) level = "medium";
  if (score >= 60) level = "high";

  return { level, score: Math.min(100, score), why };
}
