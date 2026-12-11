import { notFound } from "next/navigation";
import GameClient from "@/components/game/GameClient";
import { MARKET_EVENTS, PRODUCTS } from "@/lib/game/catalog";
import { SCENARIOS } from "@/lib/game/scenarios";
import type { Snapshot, StockMap } from "@/lib/game/types";

const stock = Object.fromEntries(PRODUCTS.map((p, i) => [p.id, [31, 26, 22, 18, 28, 20][i]])) as StockMap;
const prices = Object.fromEntries(PRODUCTS.map((p) => [p.id, p.basePrice])) as StockMap;

const snapshot: Snapshot = {
  id: "preview",
  joinCode: "PREVIEW",
  storeName: "Preview Store",
  scenario: SCENARIOS[0],
  day: 1,
  status: "open",
  closing: false,
  cash: 5000,
  initialCapital: 5000,
  totalRevenue: 0,
  totalCogs: 0,
  totalOpex: 0,
  satisfaction: 82,
  staff: 0,
  aisles: 1,
  pricingStrategy: "standard",
  supplierMult: 1,
  capacityPerProduct: 40,
  unitCosts: Object.fromEntries(PRODUCTS.map((p) => [p.id, p.baseCost])) as StockMap,
  forecastArrivalsPerMinute: 2,
  inventoryValue: 1200,
  shiftStartedAt: new Date().toISOString(),
  serverNow: new Date().toISOString(),
  state: {
    stock,
    avgCost: Object.fromEntries(PRODUCTS.map((p) => [p.id, p.baseCost])) as StockMap,
    prices,
    customers: [
      { id: 1, name: "Mia", avatar: 0, items: [{ productId: "snacks", qty: 1 }], state: "shopping", joinsAtTick: 0, patience: 80, arrivedTick: 0 },
      { id: 2, name: "Juan", avatar: 1, items: [{ productId: "drinks", qty: 1 }], state: "shopping", joinsAtTick: 0, patience: 70, arrivedTick: 0 },
      { id: 3, name: "Ana", avatar: 2, items: [{ productId: "pantry", qty: 1 }], state: "queued", joinsAtTick: 0, patience: 64, arrivedTick: 0 },
      { id: 4, name: "Bea", avatar: 3, items: [{ productId: "produce", qty: 1 }], state: "queued", joinsAtTick: 0, patience: 38, arrivedTick: 0 },
    ],
    aisleNames: ["Household", "Seasonal"],
    autoRestock: false,
    closing: false,
    ticksProcessed: 0,
    nextCustomerId: 5,
    receiptCounter: 0,
    event: MARKET_EVENTS[0],
    day: { arrivals: 0, served: 0, walkouts: 0, missedItems: 0, missedByProduct: {}, revenue: 0, cogs: 0, opex: 0, unitsSold: 0 },
    dayStartSatisfaction: 82,
    history: [],
    result: null,
  },
  receipts: [],
  ledger: [],
  chat: [],
};

export default function ScenePreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <GameClient initial={snapshot} />;
}
