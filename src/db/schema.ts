import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { ReceiptLine, SessionState } from "@/lib/game/types";

export const gameSessions = pgTable(
  "game_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    joinCode: text("join_code").notNull().unique(),
    storeName: text("store_name").notNull(),
    scenarioKey: text("scenario_key").notNull(),
    status: text("status").notNull().default("open"), // open | summary | finished
    day: integer("day").notNull().default(1),
    cash: integer("cash").notNull(),
    initialCapital: integer("initial_capital").notNull(),
    totalRevenue: integer("total_revenue").notNull().default(0),
    totalCogs: integer("total_cogs").notNull().default(0),
    totalOpex: integer("total_opex").notNull().default(0),
    satisfaction: real("satisfaction").notNull().default(75),
    staff: integer("staff").notNull().default(0),
    aisles: integer("aisles").notNull().default(1),
    pricingStrategy: text("pricing_strategy").notNull().default("standard"),
    shiftStartedAt: timestamp("shift_started_at", { withTimezone: true }),
    state: jsonb("state").$type<SessionState>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("game_sessions_updated_idx").on(t.updatedAt)],
);

export const ledgerEntries = pgTable(
  "ledger_entries",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => gameSessions.id, { onDelete: "cascade" }),
    day: integer("day").notNull(),
    kind: text("kind").notNull(),
    role: text("role").notNull(),
    description: text("description").notNull(),
    cashDelta: integer("cash_delta").notNull().default(0),
    satisfactionDelta: real("satisfaction_delta").notNull().default(0),
    cashAfter: integer("cash_after").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ledger_session_idx").on(t.sessionId, t.id)],
);

export const receipts = pgTable(
  "receipts",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => gameSessions.id, { onDelete: "cascade" }),
    receiptNo: text("receipt_no").notNull(),
    customerName: text("customer_name").notNull(),
    items: jsonb("items").$type<ReceiptLine[]>().notNull(),
    total: integer("total").notNull(),
    cogs: integer("cogs").notNull(),
    profit: integer("profit").notNull(),
    servedBy: text("served_by").notNull(),
    day: integer("day").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("receipts_session_idx").on(t.sessionId, t.id)],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => gameSessions.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // buyer | seller | cashier | system
    author: text("author").notNull(),
    message: text("message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chat_session_idx").on(t.sessionId, t.id)],
);

export const results = pgTable(
  "results",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => gameSessions.id, { onDelete: "cascade" }),
    storeName: text("store_name").notNull(),
    scenarioKey: text("scenario_key").notNull(),
    success: boolean("success").notNull(),
    finalCash: integer("final_cash").notNull(),
    netProfit: integer("net_profit").notNull(),
    satisfaction: real("satisfaction").notNull(),
    customersServed: integer("customers_served").notNull(),
    score: integer("score").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("results_score_idx").on(t.score)],
);
