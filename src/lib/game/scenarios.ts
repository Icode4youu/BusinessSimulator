import type { ScenarioDef, ScenarioKey } from "./types";

export const SCENARIOS: ScenarioDef[] = [
  {
    key: "starting-capital",
    title: "Starting Capital",
    tagline: "Open a store from scratch with ₱2,500.",
    description:
      "Shelves are empty and every peso counts. Decide what to stock first, price it sensibly, and grow your cash over three trading days.",
    emoji: "🏪",
    difficulty: "Easy",
    accent: "#38bdf8",
    startingCash: 2500,
    startingStock: { drinks: 0, snacks: 0, pantry: 0, produce: 0, dairy: 0, bakery: 0 },
    startingSatisfaction: 75,
    days: 3,
    shiftSeconds: 90,
    demandMult: 1,
    patienceMult: 1,
    rent: 200,
    events: ["steady", "holiday-sale", "random"],
    goal: { targetCash: 4000, minSatisfaction: 60 },
    lesson: "Budgeting: inventory ties up cash until it sells — buy what moves.",
  },
  {
    key: "supplier-price-hike",
    title: "Supplier Price Hike",
    tagline: "Costs jump +35% on Day 2. Protect your margins.",
    description:
      "You start with a healthy store, but your supplier raises prices mid-week. The Seller must reprice without scaring customers away, and the Buyer must rethink what to restock.",
    emoji: "📈",
    difficulty: "Medium",
    accent: "#f472b6",
    startingCash: 3000,
    startingStock: { drinks: 14, snacks: 16, pantry: 8, produce: 8, dairy: 8, bakery: 10 },
    startingSatisfaction: 75,
    days: 3,
    shiftSeconds: 90,
    demandMult: 1,
    patienceMult: 1,
    rent: 200,
    events: ["steady", "supplier-hike", "supplier-hike"],
    goal: { targetCash: 5200, minSatisfaction: 60 },
    lesson: "Margins: when costs rise, price follows — but demand reacts to every peso.",
  },
  {
    key: "peak-rush",
    title: "Peak Rush",
    tagline: "Twice the shoppers, half the patience.",
    description:
      "A festival outside sends crowds through your doors. Customers walk out fast if the line stalls. The Cashier is the hero — and hiring staff may pay for itself.",
    emoji: "🔥",
    difficulty: "Hard",
    accent: "#fb923c",
    startingCash: 3500,
    startingStock: { drinks: 24, snacks: 24, pantry: 10, produce: 12, dairy: 12, bakery: 16 },
    startingSatisfaction: 70,
    days: 3,
    shiftSeconds: 90,
    demandMult: 1.15,
    patienceMult: 0.7,
    rent: 250,
    events: ["peak-rush", "payday-weekend", "peak-rush"],
    goal: { targetCash: 6500, minSatisfaction: 55 },
    lesson: "Throughput: every walkout is lost revenue and a hit to your reputation.",
  },
  {
    key: "low-stock",
    title: "Low Stock",
    tagline: "Empty shelves, hungry customers, ₱1,800 to fix it.",
    description:
      "Your shelves are nearly bare and demand is strong. Prioritize the fastest-selling, highest-margin products and avoid disappointing shoppers with out-of-stock items.",
    emoji: "📦",
    difficulty: "Medium",
    accent: "#4ade80",
    startingCash: 1800,
    startingStock: { drinks: 2, snacks: 3, pantry: 1, produce: 0, dairy: 1, bakery: 2 },
    startingSatisfaction: 65,
    days: 3,
    shiftSeconds: 90,
    demandMult: 1.25,
    patienceMult: 1,
    rent: 180,
    events: ["steady", "holiday-sale", "random"],
    goal: { targetCash: 3300, minSatisfaction: 60 },
    lesson: "Stock readiness: a missing item costs more than its price — it costs trust.",
  },
];

export const SCENARIO_BY_KEY: Record<ScenarioKey, ScenarioDef> = SCENARIOS.reduce(
  (acc, s) => {
    acc[s.key] = s;
    return acc;
  },
  {} as Record<ScenarioKey, ScenarioDef>,
);

export function isScenarioKey(value: string): value is ScenarioKey {
  return value in SCENARIO_BY_KEY;
}
