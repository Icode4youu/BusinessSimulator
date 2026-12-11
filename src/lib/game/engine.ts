import {
  AISLE_COST,
  AUTO_RESTOCK_TARGET,
  AUTO_RESTOCK_TRIGGER,
  BASE_ARRIVAL_RATE,
  BASE_CAPACITY,
  CAPACITY_PER_AISLE,
  CUSTOMER_NAMES,
  DEFAULT_AISLE_NAMES,
  EVENT_BY_KEY,
  MAX_AISLES,
  MAX_CUSTOMERS,
  MAX_STAFF,
  PRODUCTS,
  PRODUCT_BY_ID,
  RANDOM_EVENT_KEYS,
  STAFF_SERVE_CHANCE,
  STAFF_URGENT_QUEUE,
  STAFF_WAGE,
  STRATEGY_LABEL,
  STRATEGY_MULT,
  TICK_MS,
} from "./catalog";
import {
  PRODUCT_IDS,
  type Customer,
  type CustomerItem,
  type DayStats,
  type DaySummary,
  type GameResult,
  type LedgerKind,
  type MetricDelta,
  type PricingStrategy,
  type ProductId,
  type ReceiptLine,
  type ScenarioDef,
  type SessionState,
  type SessionStatus,
  type StockMap,
} from "./types";

export class GameError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "GameError";
  }
}

export interface PendingLedger {
  day: number;
  kind: LedgerKind;
  role: string;
  description: string;
  cashDelta: number;
  satisfactionDelta: number;
  cashAfter: number;
}

export interface PendingReceipt {
  receiptNo: string;
  customerName: string;
  items: ReceiptLine[];
  total: number;
  cogs: number;
  profit: number;
  servedBy: string;
  day: number;
}

export interface PendingChat {
  role: string;
  author: string;
  message: string;
}

export interface GameDraft {
  scenario: ScenarioDef;
  day: number;
  status: SessionStatus;
  cash: number;
  initialCapital: number;
  totalRevenue: number;
  totalCogs: number;
  totalOpex: number;
  satisfaction: number;
  staff: number;
  aisles: number;
  pricingStrategy: PricingStrategy;
  shiftStartedAt: Date | null;
  state: SessionState;
  pendingLedger: PendingLedger[];
  pendingReceipts: PendingReceipt[];
  pendingChat: PendingChat[];
}

export interface ActionOutcome {
  title: string;
  detail: string;
  forecast?: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = () => Math.random();
const peso = (n: number) => `₱${Math.round(n).toLocaleString("en-PH")}`;

function pickWeighted(weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return Math.floor(rand() * weights.length);
  let r = rand() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

export function stockMap(value: number | ((id: ProductId) => number)): StockMap {
  const out = {} as StockMap;
  for (const id of PRODUCT_IDS) out[id] = typeof value === "function" ? value(id) : value;
  return out;
}

export function freshDayStats(): DayStats {
  return {
    arrivals: 0,
    served: 0,
    walkouts: 0,
    missedItems: 0,
    missedByProduct: {},
    revenue: 0,
    cogs: 0,
    opex: 0,
    unitsSold: 0,
  };
}

export function strategyPrices(strategy: Exclude<PricingStrategy, "custom">): StockMap {
  const mult = STRATEGY_MULT[strategy];
  return stockMap((id) => Math.max(1, Math.round(PRODUCT_BY_ID[id].basePrice * mult)));
}

function resolveEvent(scenario: ScenarioDef, day: number) {
  const key = scenario.events[day - 1] ?? "random";
  if (key !== "random" && EVENT_BY_KEY[key]) return EVENT_BY_KEY[key];
  return EVENT_BY_KEY[RANDOM_EVENT_KEYS[Math.floor(rand() * RANDOM_EVENT_KEYS.length)]];
}

export function buildInitialDraft(scenario: ScenarioDef): GameDraft {
  const event = resolveEvent(scenario, 1);
  const draft: GameDraft = {
    scenario,
    day: 1,
    status: "prep",
    cash: scenario.startingCash,
    initialCapital: scenario.startingCash,
    totalRevenue: 0,
    totalCogs: 0,
    totalOpex: 0,
    satisfaction: scenario.startingSatisfaction,
    staff: 0,
    aisles: 1,
    pricingStrategy: "standard",
    shiftStartedAt: null,
    state: {
      stock: { ...scenario.startingStock },
      avgCost: stockMap((id) => PRODUCT_BY_ID[id].baseCost),
      prices: strategyPrices("standard"),
      customers: [],
      aisleNames: [],
      autoRestock: false,
      closing: false,
      ticksProcessed: 0,
      nextCustomerId: 1,
      receiptCounter: 0,
      event,
      day: freshDayStats(),
      dayStartSatisfaction: scenario.startingSatisfaction,
      history: [],
      result: null,
    },
    pendingLedger: [],
    pendingReceipts: [],
    pendingChat: [],
  };
  if (event.expense > 0) {
    draft.cash -= event.expense;
    draft.totalOpex += event.expense;
    draft.state.day.opex += event.expense;
    ledger(draft, "expense", "system", `${event.title}: paid ${peso(event.expense)}`, -event.expense, 0);
  }
  chat(
    draft,
    `Welcome to ${scenario.title}! Goal: finish Day ${scenario.days} with ${peso(scenario.goal.targetCash)} cash and ≥${scenario.goal.minSatisfaction}% satisfaction. ${event.emoji} Today's forecast — ${event.title}: ${event.description} Stock the shelves and set prices, then open the store.`,
  );
  return draft;
}

// ---------- helpers ----------

function ledger(
  d: GameDraft,
  kind: LedgerKind,
  role: string,
  description: string,
  cashDelta = 0,
  satisfactionDelta = 0,
) {
  d.pendingLedger.push({
    day: d.day,
    kind,
    role,
    description,
    cashDelta: Math.round(cashDelta),
    satisfactionDelta: Math.round(satisfactionDelta * 10) / 10,
    cashAfter: d.cash,
  });
}

function chat(d: GameDraft, message: string) {
  d.pendingChat.push({ role: "system", author: "Store System", message });
}

function adjustSatisfaction(d: GameDraft, delta: number) {
  d.satisfaction = clamp(d.satisfaction + delta, 0, 100);
}

export function supplierMultiplier(d: GameDraft): number {
  return d.state.event.supplierMult;
}

export function unitCost(d: GameDraft, id: ProductId): number {
  return Math.max(1, Math.round(PRODUCT_BY_ID[id].baseCost * supplierMultiplier(d)));
}

export function capacityPerProduct(d: GameDraft): number {
  return BASE_CAPACITY + CAPACITY_PER_AISLE * (d.aisles - 1);
}

export function inventoryValue(d: GameDraft): number {
  return PRODUCT_IDS.reduce((sum, id) => sum + d.state.stock[id] * d.state.avgCost[id], 0);
}

export function avgMarkupRatio(d: GameDraft): number {
  let weighted = 0;
  let weights = 0;
  for (const p of PRODUCTS) {
    weighted += (d.state.prices[p.id] / p.basePrice) * p.popularity;
    weights += p.popularity;
  }
  return weights ? weighted / weights : 1;
}

export function avgMarginPct(d: GameDraft): number {
  let margin = 0;
  let count = 0;
  for (const p of PRODUCTS) {
    const price = d.state.prices[p.id];
    const cost = unitCost(d, p.id);
    if (price > 0) {
      margin += ((price - cost) / price) * 100;
      count++;
    }
  }
  return count ? Math.round(margin / count) : 0;
}

function priceAttractiveness(d: GameDraft, id: ProductId): number {
  const ratio = d.state.prices[id] / PRODUCT_BY_ID[id].basePrice;
  return clamp(1 + (1 - ratio) * 1.2 * d.state.event.priceSensitivity, 0.3, 1.6);
}

export function arrivalRate(d: GameDraft): number {
  const totalStock = PRODUCT_IDS.reduce((s, id) => s + d.state.stock[id], 0);
  const stockF = 0.25 + 0.75 * Math.min(1, totalStock / 18);
  const satF = 0.7 + 0.6 * (d.satisfaction / 100);
  const ratio = avgMarkupRatio(d);
  const priceF = clamp(1 - (ratio - 1) * 0.9 * d.state.event.priceSensitivity, 0.45, 1.35);
  const aisleF = 1 + 0.1 * (d.aisles - 1);
  return BASE_ARRIVAL_RATE * d.scenario.demandMult * d.state.event.demandMult * satF * priceF * aisleF * stockF;
}

export function forecastArrivalsPerMinute(d: GameDraft): number {
  return Math.round(arrivalRate(d) * (60000 / TICK_MS));
}

export function metrics(d: GameDraft): MetricDelta {
  const expenses = d.totalCogs + d.totalOpex;
  return {
    cash: d.cash,
    revenue: d.totalRevenue,
    expenses,
    profit: d.totalRevenue - expenses,
    satisfaction: d.satisfaction,
    stock: PRODUCT_IDS.reduce((s, id) => s + d.state.stock[id], 0),
  };
}

export function diffMetrics(before: MetricDelta, after: MetricDelta): MetricDelta {
  return {
    cash: after.cash - before.cash,
    revenue: after.revenue - before.revenue,
    expenses: after.expenses - before.expenses,
    profit: after.profit - before.profit,
    satisfaction: Math.round((after.satisfaction - before.satisfaction) * 10) / 10,
    stock: after.stock - before.stock,
  };
}

// ---------- simulation ticks ----------

export function syncTicks(d: GameDraft, now: Date): void {
  if (d.status !== "open" || !d.shiftStartedAt) return;
  const elapsed = now.getTime() - d.shiftStartedAt.getTime();
  const totalDue = Math.floor(elapsed / TICK_MS);
  let due = totalDue - d.state.ticksProcessed;
  if (due <= 0) return;
  if (due > 10) {
    d.state.ticksProcessed = totalDue - 10;
    due = 10;
  }
  for (let i = 0; i < due; i++) {
    d.state.ticksProcessed++;
    runTick(d, !d.state.closing);
  }
}

function runTick(d: GameDraft, trading: boolean) {
  const s = d.state;
  const t = s.ticksProcessed;

  for (const c of s.customers) {
    if (c.state === "shopping" && (c.joinsAtTick <= t || !trading)) {
      c.state = "queued";
      c.patience = 100;
    }
  }

  if (trading) {
    const rate = arrivalRate(d);
    let n = Math.floor(rate);
    if (rand() < rate - n) n++;
    n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      s.day.arrivals++;
      if (s.customers.length >= MAX_CUSTOMERS) {
        s.day.walkouts++;
        adjustSatisfaction(d, -1.5);
        ledger(d, "walkout", "system", "A shopper saw the crowded store and left (−1.5% satisfaction)", 0, -1.5);
        continue;
      }
      s.customers.push(spawnCustomer(d));
    }
  }

  for (let i = 0; i < d.staff; i++) {
    const queueLength = s.customers.filter((c) => c.state === "queued").length;
    if (queueLength >= STAFF_URGENT_QUEUE || rand() < STAFF_SERVE_CHANCE) {
      const front = s.customers.find((c) => c.state === "queued");
      if (front) checkoutCustomer(d, front, `Staff #${i + 1}`);
    }
  }

  const queued = s.customers.filter((c) => c.state === "queued");
  const baseDecay = (trading ? 13 : 8) / d.scenario.patienceMult;
  queued.forEach((c, pos) => {
    c.patience -= baseDecay * (1 + 0.12 * pos);
  });
  for (const c of queued) {
    if (c.patience <= 0) {
      s.customers = s.customers.filter((x) => x.id !== c.id);
      s.day.walkouts++;
      adjustSatisfaction(d, -4);
      ledger(d, "walkout", "system", `${c.name} walked out after waiting too long (−4% satisfaction)`, 0, -4);
    }
  }

  if (s.autoRestock) runAutoRestock(d);
}

function spawnCustomer(d: GameDraft): Customer {
  const s = d.state;
  const id = s.nextCustomerId++;
  const name = CUSTOMER_NAMES[Math.floor(rand() * CUSTOMER_NAMES.length)];
  const count = 1 + (rand() < 0.55 ? 1 : 0) + (rand() < 0.25 ? 1 : 0);
  const pool = PRODUCTS.map((p) => ({
    p,
    w: p.popularity * priceAttractiveness(d, p.id) * (s.stock[p.id] > 0 ? 1 : 0.5),
  }));
  const items: CustomerItem[] = [];
  for (let i = 0; i < count && pool.length; i++) {
    const idx = pickWeighted(pool.map((x) => x.w));
    const p = pool[idx].p;
    pool.splice(idx, 1);
    let qty = 1 + (rand() < 0.35 ? 1 : 0);
    if ((p.id === "drinks" || p.id === "snacks") && rand() < 0.25) qty++;
    items.push({ productId: p.id, qty });
  }
  return {
    id,
    name,
    avatar: id % 8,
    items,
    state: "shopping",
    joinsAtTick: s.ticksProcessed + 1 + (rand() < 0.5 ? 1 : 0),
    patience: 100,
    arrivedTick: s.ticksProcessed,
  };
}

interface CheckoutResult {
  sold: boolean;
  receiptNo?: string;
  total: number;
  profit: number;
  missing: number;
  satDelta: number;
  lines: ReceiptLine[];
}

function checkoutCustomer(d: GameDraft, c: Customer, servedBy: string): CheckoutResult {
  const s = d.state;
  const lines: ReceiptLine[] = [];
  let total = 0;
  let cogs = 0;
  let missing = 0;
  let units = 0;
  let ratioSum = 0;

  for (const item of c.items) {
    const p = PRODUCT_BY_ID[item.productId];
    const avail = Math.min(s.stock[item.productId], item.qty);
    if (avail > 0) {
      const unitPrice = s.prices[item.productId];
      lines.push({ productId: p.id, name: p.name, qty: avail, unitPrice, lineTotal: unitPrice * avail });
      s.stock[item.productId] -= avail;
      total += unitPrice * avail;
      cogs += Math.round(s.avgCost[item.productId] * avail);
      units += avail;
      ratioSum += unitPrice / p.basePrice;
    }
    const short = item.qty - avail;
    if (short > 0) {
      missing += short;
      s.day.missedByProduct[item.productId] = (s.day.missedByProduct[item.productId] ?? 0) + short;
    }
  }

  s.customers = s.customers.filter((x) => x.id !== c.id);
  s.day.missedItems += missing;

  if (lines.length === 0) {
    adjustSatisfaction(d, -3);
    const wanted = c.items.map((i) => PRODUCT_BY_ID[i.productId].name).join(", ");
    ledger(d, "missing", "system", `${c.name} left empty-handed — ${wanted} out of stock (−3% satisfaction)`, 0, -3);
    return { sold: false, total: 0, profit: 0, missing, satDelta: -3, lines };
  }

  d.cash += total;
  d.totalRevenue += total;
  d.totalCogs += cogs;
  s.day.revenue += total;
  s.day.cogs += cogs;
  s.day.served++;
  s.day.unitsSold += units;

  let sat = 1.2;
  if (missing > 0) sat -= 2.5;
  const avgRatio = ratioSum / lines.length;
  if (avgRatio > 1.4) sat -= 0.8;
  if (avgRatio < 0.9) sat += 0.4;
  if (c.patience > 60) sat += 0.3;
  adjustSatisfaction(d, sat);

  s.receiptCounter++;
  const receiptNo = `RCP-${String(400 + s.receiptCounter).padStart(4, "0")}`;
  d.pendingReceipts.push({
    receiptNo,
    customerName: c.name,
    items: lines,
    total,
    cogs,
    profit: total - cogs,
    servedBy,
    day: d.day,
  });
  const missingNote = missing > 0 ? `, ${missing} item${missing > 1 ? "s" : ""} out of stock` : "";
  ledger(
    d,
    "sale",
    servedBy.startsWith("Staff") ? "staff" : "cashier",
    `${receiptNo}: ${c.name} paid ${peso(total)} for ${units} item${units > 1 ? "s" : ""} (profit ${peso(total - cogs)}${missingNote})`,
    total,
    sat,
  );
  return { sold: true, receiptNo, total, profit: total - cogs, missing, satDelta: sat, lines };
}

// ---------- role actions ----------

function assertNotFinished(d: GameDraft) {
  if (d.status === "finished") throw new GameError("This simulation has ended. Start a new session to keep playing.");
}

export function doCheckout(d: GameDraft, playerName: string): ActionOutcome {
  if (d.status === "prep") throw new GameError("The store isn't open yet — open the doors first.");
  if (d.status !== "open") throw new GameError("The store is closed. Start the next day to serve customers.");
  const front = d.state.customers.find((c) => c.state === "queued");
  if (!front) {
    if (d.state.customers.length) throw new GameError("No one is at the counter yet — shoppers are still browsing.");
    throw new GameError("No customers are waiting right now.");
  }
  const r = checkoutCustomer(d, front, playerName || "Cashier");
  if (!r.sold) {
    return {
      title: `${front.name} left empty-handed`,
      detail: "Everything on their list was out of stock. Satisfaction −3%. Ask the Buyer to restock.",
    };
  }
  const missing = r.missing > 0 ? ` ${r.missing} item(s) were out of stock (−2.5% satisfaction).` : "";
  return {
    title: `${r.receiptNo} issued — ${peso(r.total)}`,
    detail: `${front.name} bought ${r.lines.reduce((a, l) => a + l.qty, 0)} item(s). Profit on this sale: ${peso(r.profit)}.${missing}`,
    forecast: `${d.state.customers.filter((c) => c.state === "queued").length} still in line.`,
  };
}

interface SupplyLine {
  id: ProductId;
  qty: number;
  unit: number;
  sub: number;
}

function receiveSupplies(d: GameDraft, lines: SupplyLine[], total: number, description: string): void {
  for (const l of lines) {
    const prev = d.state.stock[l.id];
    const prevCost = d.state.avgCost[l.id];
    d.state.avgCost[l.id] = Math.round(((prev * prevCost + l.qty * l.unit) / (prev + l.qty)) * 100) / 100;
    d.state.stock[l.id] = prev + l.qty;
  }
  d.cash -= total;
  ledger(d, "purchase", "buyer", description, -total, 0);
}

export function doBuySupplies(d: GameDraft, cart: Partial<StockMap>, playerName: string): ActionOutcome {
  assertNotFinished(d);
  const cap = capacityPerProduct(d);
  const lines: SupplyLine[] = [];
  let total = 0;
  let units = 0;
  for (const id of PRODUCT_IDS) {
    const raw = Number(cart[id] ?? 0);
    if (!Number.isFinite(raw) || raw <= 0) continue;
    const qty = Math.min(Math.floor(raw), Math.max(0, cap - d.state.stock[id]));
    if (qty <= 0) continue;
    const unit = unitCost(d, id);
    lines.push({ id, qty, unit, sub: qty * unit });
    total += qty * unit;
    units += qty;
  }
  if (!lines.length) throw new GameError("Your supplier cart is empty (or those shelves are already full).");
  if (total > d.cash) throw new GameError(`Not enough cash: the order costs ${peso(total)} but you only have ${peso(d.cash)}.`);

  const summary = lines.map((l) => `${l.qty}× ${PRODUCT_BY_ID[l.id].name}`).join(", ");
  receiveSupplies(d, lines, total, `${playerName} bought ${summary} for ${peso(total)}`);
  const inv = inventoryValue(d);
  const pct = Math.round((inv / Math.max(1, inv + d.cash)) * 100);
  return {
    title: `Supplies purchased — ${peso(total)}`,
    detail: `${units} units added to the shelves. Cash fell by ${peso(total)}; it becomes an expense (cost of goods) only when the items sell.`,
    forecast: `Inventory is now worth ${peso(inv)} — ${pct}% of your working capital is sitting on shelves.`,
  };
}

export function runAutoRestock(d: GameDraft): { units: number; total: number; summary: string } {
  const cap = capacityPerProduct(d);
  const target = Math.min(AUTO_RESTOCK_TARGET, cap);
  const lines: SupplyLine[] = [];
  let cashLeft = Math.max(0, d.cash);

  const lowProducts = PRODUCTS
    .map((p) => {
      const stock = d.state.stock[p.id];
      const unit = unitCost(d, p.id);
      const room = Math.max(0, cap - stock);
      const needed = stock <= AUTO_RESTOCK_TRIGGER ? Math.max(0, Math.min(target - stock, room)) : 0;
      return { p, stock, unit, needed };
    })
    .filter((line) => line.needed > 0)
    .sort((a, b) => a.stock - b.stock || b.p.popularity - a.p.popularity);

  for (const line of lowProducts) {
    if (cashLeft <= 0) break;
    const fullCost = line.needed * line.unit;
    const qty = cashLeft >= fullCost ? line.needed : Math.floor(cashLeft / line.unit);
    if (qty <= 0) continue;
    lines.push({ id: line.p.id, qty, unit: line.unit, sub: qty * line.unit });
    cashLeft -= qty * line.unit;
  }

  const total = lines.reduce((a, l) => a + l.sub, 0);
  const units = lines.reduce((a, l) => a + l.qty, 0);
  if (!lines.length || total <= 0) return { units: 0, total: 0, summary: "" };
  const summary = lines.map((l) => `${l.qty}× ${PRODUCT_BY_ID[l.id].name}`).join(", ");
  receiveSupplies(d, lines, total, `Auto-restock added ${summary} for ${peso(total)}`);
  chat(d, `🤖 Auto-restocked ${units} unit(s) for ${peso(total)}: ${summary}.`);
  return { units, total, summary };
}

export function doSetAutoRestock(d: GameDraft, enabled: boolean, playerName: string): ActionOutcome {
  assertNotFinished(d);
  const current = Boolean(d.state.autoRestock);
  if (current === enabled) {
    throw new GameError(`Automatic restocking is already ${enabled ? "on" : "off"}.`);
  }
  d.state.autoRestock = enabled;
  ledger(d, "info", "buyer", `${playerName} turned automatic restocking ${enabled ? "on" : "off"}`, 0, 0);

  if (!enabled) {
    chat(d, `🤖 Automatic restocking is off. The buyer must order supplies manually again.`);
    return {
      title: "Auto-restocking turned off",
      detail: "Low shelves will no longer reorder automatically. Use the supplier cart or Fill buttons to restock manually.",
    };
  }

  chat(d, `🤖 Automatic restocking is on. Products at ${AUTO_RESTOCK_TRIGGER} units or fewer will reorder toward ${AUTO_RESTOCK_TARGET} units, or as much as cash allows.`);
  const immediate = runAutoRestock(d);
  return {
    title: "Auto-restocking turned on",
    detail: `When any product drops to ${AUTO_RESTOCK_TRIGGER} units or fewer, the buyer automatically orders enough stock to reach ${AUTO_RESTOCK_TARGET}, or as much as cash allows.${immediate.units ? ` Immediate order: ${immediate.units} units for ${peso(immediate.total)}.` : ""}`,
    forecast: "This is a shared store setting for the whole co-op team and stays active until someone turns it off.",
  };
}

function applyPriceChange(d: GameDraft, next: StockMap, label: string, playerName: string): ActionOutcome {
  const beforeArrivals = forecastArrivalsPerMinute(d);
  const beforeMargin = avgMarginPct(d);
  d.state.prices = next;
  const afterArrivals = forecastArrivalsPerMinute(d);
  const afterMargin = avgMarginPct(d);
  const summary = PRODUCTS.map((p) => `${p.name} ${peso(next[p.id])}`).join(", ");
  ledger(d, "price", "seller", `${playerName} set pricing to ${label}: ${summary}`, 0, 0);
  return {
    title: `Pricing set to ${label}`,
    detail: `Average margin ${beforeMargin}% → ${afterMargin}%. Customers react instantly to price changes.`,
    forecast: `Expected foot traffic: ${beforeArrivals} → ${afterArrivals} shoppers/minute.`,
  };
}

export function doSetStrategy(d: GameDraft, strategy: PricingStrategy, playerName: string): ActionOutcome {
  assertNotFinished(d);
  if (strategy === "custom" || !(strategy in STRATEGY_MULT)) throw new GameError("Choose Budget, Standard or Premium.");
  d.pricingStrategy = strategy;
  return applyPriceChange(d, strategyPrices(strategy), STRATEGY_LABEL[strategy], playerName);
}

export function doSetPrices(d: GameDraft, prices: Partial<StockMap>, playerName: string): ActionOutcome {
  assertNotFinished(d);
  const next = { ...d.state.prices };
  let changed = 0;
  for (const id of PRODUCT_IDS) {
    const raw = Number(prices[id]);
    if (!Number.isFinite(raw)) continue;
    const v = clamp(Math.round(raw), 1, 999);
    if (v !== next[id]) changed++;
    next[id] = v;
  }
  if (!changed) throw new GameError("No price changes to apply.");
  d.pricingStrategy = "custom";
  return applyPriceChange(d, next, "Custom", playerName);
}

export function doHireStaff(d: GameDraft, playerName: string): ActionOutcome {
  assertNotFinished(d);
  if (d.staff >= MAX_STAFF) throw new GameError(`You already have the maximum of ${MAX_STAFF} staff.`);
  if (d.cash < STAFF_WAGE) throw new GameError(`Hiring costs ${peso(STAFF_WAGE)} but you only have ${peso(d.cash)}.`);
  d.cash -= STAFF_WAGE;
  d.totalOpex += STAFF_WAGE;
  d.state.day.opex += STAFF_WAGE;
  d.staff++;
  ledger(d, "wage", "cashier", `${playerName} hired a staff member (${peso(STAFF_WAGE)}/day)`, -STAFF_WAGE, 0);
  chat(d, `👩‍💼 Staff #${d.staff} joined the checkout counter. Wages: ${peso(STAFF_WAGE * d.staff)}/day.`);
  return {
    title: `Staff hired — ${peso(STAFF_WAGE)}/day`,
    detail: `Staff #${d.staff} now auto-serves customers at the counter. When 3+ customers are queued, staff serve every tick until the rush is under control.`,
    forecast: `Checkout capacity: you + ${d.staff} staff. Long lines should clear faster with fewer walkouts.`,
  };
}

export function doDismissStaff(d: GameDraft, playerName: string): ActionOutcome {
  assertNotFinished(d);
  if (d.staff <= 0) throw new GameError("There is no staff to let go.");
  d.staff--;
  ledger(d, "info", "cashier", `${playerName} let one staff member go`, 0, 0);
  return {
    title: "Staff member released",
    detail: `Daily wages drop by ${peso(STAFF_WAGE)} from tomorrow. Today's pay is not refunded.`,
  };
}

export function doExpandAisles(d: GameDraft, playerName: string, aisleName?: string): ActionOutcome {
  assertNotFinished(d);
  if (d.aisles >= MAX_AISLES) throw new GameError("Your store is already at maximum size.");
  if (d.cash < AISLE_COST) throw new GameError(`Expanding costs ${peso(AISLE_COST)} but you only have ${peso(d.cash)}.`);
  const before = forecastArrivalsPerMinute(d);
  const aisleIndex = d.aisles - 1;
  const customName = (aisleName ?? "").replace(/\s+/g, " ").trim().slice(0, 18);
  const shelfName = customName || DEFAULT_AISLE_NAMES[aisleIndex] || `Aisle ${d.aisles + 1}`;
  const aisleNames = Array.from(
    { length: aisleIndex + 1 },
    (_, i) => d.state.aisleNames?.[i] || DEFAULT_AISLE_NAMES[i] || `Aisle ${i + 2}`,
  );
  aisleNames[aisleIndex] = shelfName;
  d.state.aisleNames = aisleNames;
  d.cash -= AISLE_COST;
  d.totalOpex += AISLE_COST;
  d.state.day.opex += AISLE_COST;
  d.aisles++;
  ledger(d, "upgrade", "buyer", `${playerName} opened the ${shelfName} aisle (${peso(AISLE_COST)})`, -AISLE_COST, 0);
  chat(d, `🏗️ New ${shelfName} aisle opened! Shelf capacity is now ${capacityPerProduct(d)} per product.`);
  return {
    title: `${shelfName} aisle opened — ${peso(AISLE_COST)}`,
    detail: `"${shelfName}" now labels the new shelf. Capacity still increases by ${CAPACITY_PER_AISLE} per product (now ${capacityPerProduct(d)}), and the bigger store draws more shoppers.`,
    forecast: `Expected foot traffic: ${before} → ${forecastArrivalsPerMinute(d)} shoppers/minute.`,
  };
}

function topMissedProduct(stats: DayStats): string | null {
  let best: ProductId | null = null;
  let bestN = 0;
  for (const id of PRODUCT_IDS) {
    const n = stats.missedByProduct[id] ?? 0;
    if (n > bestN) {
      best = id;
      bestN = n;
    }
  }
  return best ? PRODUCT_BY_ID[best].name : null;
}

function buildTips(d: GameDraft, s: DaySummary): string[] {
  const tips: string[] = [];
  if (s.walkouts >= 3) {
    tips.push(`${s.walkouts} customers walked out of the line. Hire staff (${peso(STAFF_WAGE)}/day) or check out faster — each walkout costs ~${peso(120)} and −4% satisfaction.`);
  }
  const missed = topMissedProduct(d.state.day);
  if (s.missedItems >= 3 && missed) {
    tips.push(`${s.missedItems} items were out of stock, mostly ${missed}. Buyer: restock it before the next rush.`);
  }
  if (s.spoilageUnits > 0) {
    tips.push(`${s.spoilageUnits} perishable units spoiled overnight (${peso(s.spoilageCost)} lost). Buy produce, dairy and bakery in smaller batches.`);
  }
  const ratio = avgMarkupRatio(d);
  const elapsedTicks = Math.max(1, d.state.ticksProcessed);
  const actualArrivalsPerMinute = (s.arrivals / elapsedTicks) * (60000 / TICK_MS);
  if (ratio > 1.2 && actualArrivalsPerMinute < forecastArrivalsPerMinute({ ...d, state: { ...d.state, prices: strategyPrices("standard") } }) * 0.85) {
    tips.push("Premium pricing trimmed foot traffic. Great margins only help if enough shoppers walk in.");
  }
  if (ratio < 0.9 && s.revenue > 0 && (s.revenue - s.cogs) / s.revenue < 0.28) {
    tips.push("Budget pricing boosted traffic but margins are thin — watch that rent and wages still get covered.");
  }
  const inv = inventoryValue(d);
  if (inv / Math.max(1, inv + d.cash) > 0.7) {
    tips.push("Most of your capital is tied up in stock. Keep a cash buffer for rent, wages and surprises.");
  }
  if (d.staff > 0 && s.served < 12) {
    tips.push(`Staff cost ${peso(STAFF_WAGE * d.staff)} today but only ${s.served} customers were served. Consider letting someone go on slow days.`);
  }
  if (s.netProfit > 0 && tips.length === 0) {
    tips.push("Solid day! Revenue covered every cost. Reinvest carefully — more stock only pays off if demand is there.");
  }
  if (s.netProfit <= 0 && tips.length === 0) {
    tips.push("Revenue did not cover costs today. Revisit pricing and buy only the products that sold out.");
  }
  return tips.slice(0, 4);
}

export function doCloseStore(d: GameDraft, playerName: string): ActionOutcome {
  if (d.status !== "open") throw new GameError("The store is not open right now.");
  if (d.state.closing) throw new GameError("The store is already closing.");
  d.state.closing = true;
  const remaining = d.state.customers.length;
  ledger(d, "info", "system", `${playerName} closed the store doors`, 0, 0);
  chat(d, `🔒 ${playerName} closed the doors. No new shoppers will enter; serve the remaining customers, then end the day.`);
  return {
    title: "Store doors closed",
    detail: "No new customers will arrive. The day stays open until the team finishes checkout and chooses End day.",
    forecast: remaining > 0 ? `${remaining} customer(s) are still inside.` : "The store is empty — you can end the day now.",
  };
}

export function doEndDay(d: GameDraft, playerName: string): ActionOutcome {
  if (d.status !== "open") throw new GameError("The day has already ended.");
  if (!d.state.closing) throw new GameError("Close the store doors first, then end the day.");
  const remaining = d.state.customers.length;
  if (remaining > 0) {
    const penalty = Math.min(10, 1.5 * remaining);
    adjustSatisfaction(d, -penalty);
    ledger(d, "walkout", "system", `Store closed with ${remaining} customer(s) unserved (−${penalty}% satisfaction)`, 0, -penalty);
    d.state.day.walkouts += remaining;
  }
  d.state.customers = [];

  let spoilageUnits = 0;
  let spoilageCost = 0;
  for (const p of PRODUCTS) {
    if (p.perishRate <= 0) continue;
    const lost = Math.floor(d.state.stock[p.id] * p.perishRate);
    if (lost <= 0) continue;
    d.state.stock[p.id] -= lost;
    spoilageUnits += lost;
    spoilageCost += Math.round(lost * d.state.avgCost[p.id]);
  }
  if (spoilageUnits > 0) {
    d.totalOpex += spoilageCost;
    d.state.day.opex += spoilageCost;
    ledger(d, "spoilage", "system", `${spoilageUnits} perishable units spoiled overnight (${peso(spoilageCost)} written off)`, 0, 0);
  }

  const rent = d.scenario.rent;
  d.cash -= rent;
  d.totalOpex += rent;
  d.state.day.opex += rent;
  ledger(d, "rent", "system", `Daily rent paid (${peso(rent)})`, -rent, 0);

  const st = d.state.day;
  const summary: DaySummary = {
    day: d.day,
    eventTitle: d.state.event.title,
    arrivals: st.arrivals,
    served: st.served,
    walkouts: st.walkouts,
    missedItems: st.missedItems,
    revenue: st.revenue,
    cogs: st.cogs,
    opex: st.opex,
    netProfit: st.revenue - st.cogs - st.opex,
    unitsSold: st.unitsSold,
    spoilageUnits,
    spoilageCost,
    rent,
    cashEnd: d.cash,
    satisfactionStart: d.state.dayStartSatisfaction,
    satisfactionEnd: Math.round(d.satisfaction),
    tips: [],
  };
  summary.tips = buildTips(d, summary);
  d.state.history.push(summary);
  ledger(d, "info", "system", `${playerName} closed Day ${d.day}: revenue ${peso(st.revenue)}, net ${peso(summary.netProfit)}`, 0, 0);

  if (d.day >= d.scenario.days) {
    d.status = "finished";
    d.shiftStartedAt = null;
    d.state.result = evaluateResult(d);
    chat(d, `🏁 Simulation complete! ${d.state.result.headline} Final cash ${peso(d.cash)}, net profit ${peso(d.state.result.netProfit)}, score ${d.state.result.score}.`);
  } else {
    d.status = "summary";
    d.shiftStartedAt = null;
    chat(d, `🌙 Day ${d.day} closed. Net profit ${peso(summary.netProfit)}. Review the report, restock, then start Day ${d.day + 1}.`);
  }
  return {
    title: `Day ${summary.day} closed — net ${peso(summary.netProfit)}`,
    detail: `Revenue ${peso(st.revenue)} − cost of goods ${peso(st.cogs)} − operating costs ${peso(st.opex)} (rent, wages, spoilage, upgrades).`,
    forecast: d.status === "finished" ? "Final results are in." : `Day ${d.day + 1} is ready whenever the team is.`,
  };
}

export function doStartDay(d: GameDraft, now: Date, playerName: string): ActionOutcome {
  if (d.status === "prep") {
    if (d.state.autoRestock) runAutoRestock(d);
    d.status = "open";
    d.shiftStartedAt = now;
    d.state.closing = false;
    d.state.ticksProcessed = 0;
    d.state.dayStartSatisfaction = Math.round(d.satisfaction);
    const ev = d.state.event;
    ledger(d, "info", "system", `${playerName} opened the store — Day 1, ${ev.title}`, 0, 0);
    chat(d, `🔔 Doors are open! ${ev.emoji} Day 1 — ${ev.title}. Expected foot traffic: ~${forecastArrivalsPerMinute(d)} shoppers/minute. Close the store whenever your team is ready.`);
    return {
      title: `Store opened — Day 1, ${ev.title}`,
      detail: `${ev.description} Customers arrive based on your prices, stock and reputation. There is no automatic timer — close the doors when your team is ready.`,
      forecast: `Expected foot traffic: ~${forecastArrivalsPerMinute(d)} shoppers/minute.`,
    };
  }
  if (d.status !== "summary") throw new GameError("The next day cannot start yet.");
  d.day++;
  let wages = d.staff * STAFF_WAGE;
  if (wages > d.cash) {
    const affordable = Math.floor(d.cash / STAFF_WAGE);
    chat(d, `⚠️ Could not afford wages for ${d.staff} staff. ${d.staff - affordable} left the team.`);
    d.staff = affordable;
    wages = d.staff * STAFF_WAGE;
  }
  const event = resolveEvent(d.scenario, d.day);
  d.state.event = event;
  d.state.day = freshDayStats();
  d.state.closing = false;
  d.state.ticksProcessed = 0;
  d.state.customers = [];
  d.state.dayStartSatisfaction = Math.round(d.satisfaction);
  if (wages > 0) {
    d.cash -= wages;
    d.totalOpex += wages;
    d.state.day.opex += wages;
    ledger(d, "wage", "system", `Wages paid for ${d.staff} staff (${peso(wages)})`, -wages, 0);
  }
  if (event.expense > 0) {
    d.cash -= event.expense;
    d.totalOpex += event.expense;
    d.state.day.opex += event.expense;
    ledger(d, "expense", "system", `${event.title}: paid ${peso(event.expense)}`, -event.expense, 0);
  }
  if (d.state.autoRestock) runAutoRestock(d);
  d.status = "open";
  d.shiftStartedAt = now;
  ledger(d, "info", "system", `${playerName} opened Day ${d.day} — ${event.title}`, 0, 0);
  chat(d, `${event.emoji} Day ${d.day} — ${event.title}: ${event.description}`);
  const costNote = event.supplierMult !== 1 ? ` Supplier prices ×${event.supplierMult.toFixed(2)}.` : "";
  return {
    title: `Day ${d.day} opened — ${event.title}`,
    detail: `${event.description}${costNote}`,
    forecast: `Expected foot traffic: ~${forecastArrivalsPerMinute(d)} shoppers/minute.`,
  };
}

export function evaluateResult(d: GameDraft): GameResult {
  const netProfit = d.totalRevenue - d.totalCogs - d.totalOpex;
  const served = d.state.history.reduce((a, h) => a + h.served, 0);
  const goal = d.scenario.goal;
  const cashOk = d.cash >= goal.targetCash;
  const satOk = d.satisfaction >= goal.minSatisfaction;
  const success = cashOk && satOk;
  const score = Math.max(0, Math.round(netProfit + d.satisfaction * 10 + served * 5 + (success ? 500 : 0)));
  const headline = success
    ? "Profitable and loved — you beat the scenario!"
    : !cashOk && !satOk
      ? "Missed both the cash target and the satisfaction floor."
      : !cashOk
        ? "Customers were happy, but cash fell short of the target."
        : "You hit the cash target, but customers were not happy enough.";
  return {
    success,
    score,
    netProfit,
    finalCash: d.cash,
    satisfaction: Math.round(d.satisfaction),
    served,
    headline,
    targetCash: goal.targetCash,
    minSatisfaction: goal.minSatisfaction,
  };
}
