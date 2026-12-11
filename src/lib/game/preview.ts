import { avgMarginPct, forecastArrivalsPerMinute, type GameDraft } from "./engine";
import type { Snapshot, StockMap } from "./types";

/** Builds a lightweight draft from a snapshot so pure engine forecasts can run in the browser. */
export function previewDraft(snap: Snapshot, prices: StockMap): GameDraft {
  return {
    scenario: snap.scenario,
    day: snap.day,
    status: snap.status,
    cash: snap.cash,
    initialCapital: snap.initialCapital,
    totalRevenue: snap.totalRevenue,
    totalCogs: snap.totalCogs,
    totalOpex: snap.totalOpex,
    satisfaction: snap.satisfaction,
    staff: snap.staff,
    aisles: snap.aisles,
    pricingStrategy: snap.pricingStrategy,
    shiftStartedAt: null,
    state: { ...snap.state, prices },
    pendingLedger: [],
    pendingReceipts: [],
    pendingChat: [],
  };
}

export function previewPricing(snap: Snapshot, prices: StockMap): { arrivals: number; margin: number } {
  const d = previewDraft(snap, prices);
  return { arrivals: forecastArrivalsPerMinute(d), margin: avgMarginPct(d) };
}
