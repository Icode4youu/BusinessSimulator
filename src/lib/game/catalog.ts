import type { MarketEvent, PricingStrategy, Product, ProductId } from "./types";

export const TICK_MS = 3000;
export const STAFF_WAGE = 280;
export const AISLE_COST = 350;
export const BASE_CAPACITY = 40;
export const CAPACITY_PER_AISLE = 20;
export const MAX_STAFF = 3;
export const MAX_AISLES = 3;
export const DEFAULT_AISLE_NAMES = ["Household", "Seasonal"] as const;
export const AUTO_RESTOCK_TRIGGER = 2;
export const AUTO_RESTOCK_TARGET = 5;
export const MAX_CUSTOMERS = 10;
export const BASE_ARRIVAL_RATE = 0.8; // customers per tick at neutral conditions
export const STAFF_SERVE_CHANCE = 0.5;
export const STAFF_URGENT_QUEUE = 3;

export const STRATEGY_MULT: Record<Exclude<PricingStrategy, "custom">, number> = {
  budget: 0.82,
  standard: 1,
  premium: 1.3,
};

export const STRATEGY_LABEL: Record<PricingStrategy, string> = {
  budget: "Budget",
  standard: "Standard",
  premium: "Premium",
  custom: "Custom",
};

export const PRODUCTS: Product[] = [
  {
    id: "drinks",
    name: "Cold Drinks",
    emoji: "🥤",
    category: "Beverages",
    baseCost: 30,
    basePrice: 50,
    popularity: 1.3,
    perishRate: 0,
    color: "#38bdf8",
    dark: "#0369a1",
  },
  {
    id: "snacks",
    name: "Crispy Snacks",
    emoji: "🍿",
    category: "Snacks",
    baseCost: 18,
    basePrice: 30,
    popularity: 1.25,
    perishRate: 0,
    color: "#fb923c",
    dark: "#c2410c",
  },
  {
    id: "pantry",
    name: "Pantry Goods",
    emoji: "🥫",
    category: "Groceries",
    baseCost: 60,
    basePrice: 90,
    popularity: 0.85,
    perishRate: 0,
    color: "#facc15",
    dark: "#a16207",
  },
  {
    id: "produce",
    name: "Fresh Produce",
    emoji: "🥬",
    category: "Fresh",
    baseCost: 40,
    basePrice: 65,
    popularity: 1,
    perishRate: 0.25,
    color: "#4ade80",
    dark: "#15803d",
  },
  {
    id: "dairy",
    name: "Dairy & Eggs",
    emoji: "🥛",
    category: "Chilled",
    baseCost: 45,
    basePrice: 70,
    popularity: 0.9,
    perishRate: 0.1,
    color: "#e0f2fe",
    dark: "#1d4ed8",
  },
  {
    id: "bakery",
    name: "Bread & Bakery",
    emoji: "🥖",
    category: "Bakery",
    baseCost: 25,
    basePrice: 40,
    popularity: 1.1,
    perishRate: 0.15,
    color: "#d9a05b",
    dark: "#92400e",
  },
];

export const PRODUCT_BY_ID: Record<ProductId, Product> = PRODUCTS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<ProductId, Product>,
);

export const MARKET_EVENTS: MarketEvent[] = [
  {
    key: "steady",
    title: "Steady Morning",
    description: "A normal trading day. No special modifiers.",
    emoji: "☀️",
    demandMult: 1,
    supplierMult: 1,
    priceSensitivity: 1,
    expense: 0,
  },
  {
    key: "holiday-sale",
    title: "Holiday Sale",
    description: "+20% customers are out shopping today.",
    emoji: "🎉",
    demandMult: 1.2,
    supplierMult: 1,
    priceSensitivity: 1,
    expense: 0,
  },
  {
    key: "rainy-day",
    title: "Rainy Day",
    description: "−15% foot traffic. Shoppers stay home.",
    emoji: "🌧️",
    demandMult: 0.85,
    supplierMult: 1,
    priceSensitivity: 1,
    expense: 0,
  },
  {
    key: "payday-weekend",
    title: "Payday Weekend",
    description: "+30% customers and they care less about price.",
    emoji: "💸",
    demandMult: 1.3,
    supplierMult: 1,
    priceSensitivity: 0.7,
    expense: 0,
  },
  {
    key: "supplier-delay",
    title: "Supplier Delay",
    description: "Restocking costs +15% today.",
    emoji: "🚚",
    demandMult: 1,
    supplierMult: 1.15,
    priceSensitivity: 1,
    expense: 0,
  },
  {
    key: "competitor-promo",
    title: "Competitor Promo",
    description: "Rival store runs a promo — shoppers are very price-aware.",
    emoji: "🏷️",
    demandMult: 0.95,
    supplierMult: 1,
    priceSensitivity: 1.6,
    expense: 0,
  },
  {
    key: "health-inspection",
    title: "Health Inspection",
    description: "Surprise inspection fee of ₱150.",
    emoji: "📋",
    demandMult: 1,
    supplierMult: 1,
    priceSensitivity: 1,
    expense: 150,
  },
  {
    key: "supplier-hike",
    title: "Supplier Price Hike",
    description: "Supplier costs jump +35%. Reprice or margins vanish.",
    emoji: "📈",
    demandMult: 1,
    supplierMult: 1.35,
    priceSensitivity: 1.1,
    expense: 0,
  },
  {
    key: "peak-rush",
    title: "Peak Rush Hour",
    description: "+80% customers with short patience. Keep the line moving!",
    emoji: "🔥",
    demandMult: 1.8,
    supplierMult: 1,
    priceSensitivity: 0.9,
    expense: 0,
  },
];

export const EVENT_BY_KEY: Record<string, MarketEvent> = MARKET_EVENTS.reduce(
  (acc, e) => {
    acc[e.key] = e;
    return acc;
  },
  {} as Record<string, MarketEvent>,
);

export const RANDOM_EVENT_KEYS = [
  "steady",
  "holiday-sale",
  "rainy-day",
  "payday-weekend",
  "supplier-delay",
  "competitor-promo",
  "health-inspection",
];

export const CUSTOMER_NAMES = [
  "Liam",
  "Mia",
  "Juan",
  "Maria",
  "Jose",
  "Ana",
  "Carlo",
  "Bea",
  "Miguel",
  "Sofia",
  "Paolo",
  "Nina",
  "Rafael",
  "Ella",
  "Marco",
  "Kim",
  "Dani",
  "Lea",
  "Noah",
  "Isabel",
  "Enzo",
  "Grace",
  "Tomas",
  "Lara",
  "Andre",
  "Joy",
  "Gab",
  "Celine",
  "Ramon",
  "Trisha",
];

export const ROLE_META = {
  buyer: {
    label: "Buyer",
    emoji: "🛒",
    color: "#60a5fa",
    tagline: "Supplier cart, budgeting capital & supplies",
  },
  seller: {
    label: "Seller",
    emoji: "🏷️",
    color: "#fb923c",
    tagline: "Pricing strategy & stock readiness",
  },
  cashier: {
    label: "Cashier",
    emoji: "🧾",
    color: "#4ade80",
    tagline: "Order checkout & receipts",
  },
} as const;
