export type ProductId = "drinks" | "snacks" | "pantry" | "produce" | "dairy" | "bakery";
export const PRODUCT_IDS: readonly ProductId[] = [
  "drinks",
  "snacks",
  "pantry",
  "produce",
  "dairy",
  "bakery",
] as const;

export type Role = "buyer" | "seller" | "cashier";
export const ROLES: readonly Role[] = ["buyer", "seller", "cashier"] as const;

export type PricingStrategy = "budget" | "standard" | "premium" | "custom";
export type ScenarioKey = "starting-capital" | "supplier-price-hike" | "peak-rush" | "low-stock";
export type SessionStatus = "prep" | "open" | "summary" | "finished";
export type StockMap = Record<ProductId, number>;

export interface Product {
  id: ProductId;
  name: string;
  emoji: string;
  category: string;
  baseCost: number;
  basePrice: number;
  popularity: number;
  perishRate: number;
  color: string;
  dark: string;
}

export interface CustomerItem {
  productId: ProductId;
  qty: number;
}

export interface Customer {
  id: number;
  name: string;
  avatar: number;
  items: CustomerItem[];
  state: "shopping" | "queued";
  joinsAtTick: number;
  patience: number;
  arrivedTick: number;
}

export interface MarketEvent {
  key: string;
  title: string;
  description: string;
  emoji: string;
  demandMult: number;
  supplierMult: number;
  priceSensitivity: number;
  expense: number;
}

export interface DayStats {
  arrivals: number;
  served: number;
  walkouts: number;
  missedItems: number;
  missedByProduct: Partial<StockMap>;
  revenue: number;
  cogs: number;
  opex: number;
  unitsSold: number;
}

export interface DaySummary {
  day: number;
  eventTitle: string;
  arrivals: number;
  served: number;
  walkouts: number;
  missedItems: number;
  revenue: number;
  cogs: number;
  opex: number;
  netProfit: number;
  unitsSold: number;
  spoilageUnits: number;
  spoilageCost: number;
  rent: number;
  cashEnd: number;
  satisfactionStart: number;
  satisfactionEnd: number;
  tips: string[];
}

export interface GameResult {
  success: boolean;
  score: number;
  netProfit: number;
  finalCash: number;
  satisfaction: number;
  served: number;
  headline: string;
  targetCash: number;
  minSatisfaction: number;
}

export interface SessionState {
  stock: StockMap;
  avgCost: StockMap;
  prices: StockMap;
  customers: Customer[];
  aisleNames?: string[];
  autoRestock?: boolean;
  ticksProcessed: number;
  nextCustomerId: number;
  receiptCounter: number;
  event: MarketEvent;
  day: DayStats;
  dayStartSatisfaction: number;
  history: DaySummary[];
  result: GameResult | null;
}

export interface ScenarioGoal {
  targetCash: number;
  minSatisfaction: number;
}

export interface ScenarioDef {
  key: ScenarioKey;
  title: string;
  tagline: string;
  description: string;
  emoji: string;
  difficulty: "Easy" | "Medium" | "Hard";
  accent: string;
  startingCash: number;
  startingStock: StockMap;
  startingSatisfaction: number;
  days: number;
  shiftSeconds: number;
  demandMult: number;
  patienceMult: number;
  rent: number;
  events: string[];
  goal: ScenarioGoal;
  lesson: string;
}

export interface ReceiptLine {
  productId: ProductId;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ReceiptDTO {
  id: number;
  receiptNo: string;
  customerName: string;
  items: ReceiptLine[];
  total: number;
  cogs: number;
  profit: number;
  servedBy: string;
  day: number;
  createdAt: string;
}

export type LedgerKind =
  | "sale"
  | "purchase"
  | "rent"
  | "wage"
  | "upgrade"
  | "spoilage"
  | "expense"
  | "walkout"
  | "missing"
  | "price"
  | "info";

export interface LedgerDTO {
  id: number;
  day: number;
  kind: LedgerKind;
  role: string;
  description: string;
  cashDelta: number;
  satisfactionDelta: number;
  cashAfter: number;
  createdAt: string;
}

export interface ChatDTO {
  id: number;
  role: string;
  author: string;
  message: string;
  createdAt: string;
}

export interface MetricDelta {
  cash: number;
  revenue: number;
  expenses: number;
  profit: number;
  satisfaction: number;
  stock: number;
}

export interface Effect {
  id: string;
  title: string;
  detail: string;
  role: Role | "system";
  delta: MetricDelta;
  forecast?: string;
  createdAt: string;
}

export interface Snapshot {
  id: string;
  joinCode: string;
  storeName: string;
  scenario: ScenarioDef;
  day: number;
  status: SessionStatus;
  closing: boolean;
  cash: number;
  initialCapital: number;
  totalRevenue: number;
  totalCogs: number;
  totalOpex: number;
  satisfaction: number;
  staff: number;
  aisles: number;
  pricingStrategy: PricingStrategy;
  supplierMult: number;
  capacityPerProduct: number;
  unitCosts: StockMap;
  forecastArrivals: number;
  inventoryValue: number;
  shiftStartedAt: string | null;
  shiftEndsAt: string | null;
  serverNow: string;
  state: SessionState;
  receipts: ReceiptDTO[];
  ledger: LedgerDTO[];
  chat: ChatDTO[];
}

export type ActionType =
  | "buy_supplies"
  | "set_prices"
  | "set_strategy"
  | "checkout"
  | "hire_staff"
  | "dismiss_staff"
  | "expand_aisles"
  | "toggle_auto_restock"
  | "end_day"
  | "start_day";

export interface ActionRequest {
  type: ActionType;
  role: Role;
  playerName: string;
  cart?: Partial<StockMap>;
  prices?: Partial<StockMap>;
  strategy?: PricingStrategy;
  aisleName?: string;
  autoRestock?: boolean;
}

export interface ActionResponse {
  snapshot: Snapshot;
  effect: Effect;
}

export interface SessionListItem {
  id: string;
  joinCode: string;
  storeName: string;
  scenarioKey: string;
  status: SessionStatus;
  day: number;
  cash: number;
  satisfaction: number;
  updatedAt: string;
}

export interface LeaderboardItem {
  id: number;
  storeName: string;
  scenarioKey: string;
  success: boolean;
  finalCash: number;
  netProfit: number;
  satisfaction: number;
  customersServed: number;
  score: number;
  createdAt: string;
}
