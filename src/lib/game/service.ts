import { and, asc, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages, gameSessions, ledgerEntries, receipts, results } from "@/db/schema";
import {
  GameError,
  buildInitialDraft,
  capacityPerProduct,
  diffMetrics,
  doBuySupplies,
  doCheckout,
  doCloseStore,
  doDismissStaff,
  doEndDay,
  doExpandAisles,
  doHireStaff,
  doSetAutoRestock,
  doSetPrices,
  doSetStrategy,
  doStartDay,
  forecastArrivalsPerMinute,
  inventoryValue,
  metrics,
  supplierMultiplier,
  syncTicks,
  unitCost,
  stockMap,
  type ActionOutcome,
  type GameDraft,
} from "./engine";
import { SCENARIO_BY_KEY, isScenarioKey } from "./scenarios";
import type {
  ActionRequest,
  ActionResponse,
  ChatDTO,
  Effect,
  LeaderboardItem,
  LedgerDTO,
  LedgerKind,
  PricingStrategy,
  ReceiptDTO,
  Role,
  SessionListItem,
  SessionStatus,
  Snapshot,
} from "./types";

type DbClient = typeof db;
type TxClient = Parameters<Parameters<DbClient["transaction"]>[0]>[0];
type Executor = DbClient | TxClient;
type SessionRow = typeof gameSessions.$inferSelect;

const ROLE_FOR_ACTION: Record<ActionRequest["type"], Role | null> = {
  buy_supplies: "buyer",
  expand_aisles: "buyer",
  toggle_auto_restock: "buyer",
  set_prices: "seller",
  set_strategy: "seller",
  checkout: "cashier",
  hire_staff: "cashier",
  dismiss_staff: "cashier",
  close_store: null,
  end_day: null,
  start_day: null,
};

function makeJoinCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

function rowToDraft(row: SessionRow): GameDraft {
  if (!isScenarioKey(row.scenarioKey)) throw new GameError("Unknown scenario for this session.");
  return {
    scenario: SCENARIO_BY_KEY[row.scenarioKey],
    day: row.day,
    status: row.status as SessionStatus,
    cash: row.cash,
    initialCapital: row.initialCapital,
    totalRevenue: row.totalRevenue,
    totalCogs: row.totalCogs,
    totalOpex: row.totalOpex,
    satisfaction: row.satisfaction,
    staff: row.staff,
    aisles: row.aisles,
    pricingStrategy: row.pricingStrategy as PricingStrategy,
    shiftStartedAt: row.shiftStartedAt,
    state: row.state,
    pendingLedger: [],
    pendingReceipts: [],
    pendingChat: [],
  };
}

async function persistDraft(tx: Executor, id: string, d: GameDraft, storeName: string): Promise<void> {
  await tx
    .update(gameSessions)
    .set({
      day: d.day,
      status: d.status,
      cash: d.cash,
      totalRevenue: d.totalRevenue,
      totalCogs: d.totalCogs,
      totalOpex: d.totalOpex,
      satisfaction: d.satisfaction,
      staff: d.staff,
      aisles: d.aisles,
      pricingStrategy: d.pricingStrategy,
      shiftStartedAt: d.shiftStartedAt,
      state: d.state,
      updatedAt: new Date(),
    })
    .where(eq(gameSessions.id, id));

  if (d.pendingLedger.length) {
    await tx.insert(ledgerEntries).values(d.pendingLedger.map((l) => ({ ...l, sessionId: id })));
  }
  if (d.pendingReceipts.length) {
    await tx.insert(receipts).values(d.pendingReceipts.map((r) => ({ ...r, sessionId: id })));
  }
  if (d.pendingChat.length) {
    await tx.insert(chatMessages).values(d.pendingChat.map((c) => ({ ...c, sessionId: id })));
  }
  if (d.status === "finished" && d.state.result) {
    const existing = await tx.select({ id: results.id }).from(results).where(eq(results.sessionId, id)).limit(1);
    if (!existing.length) {
      await tx.insert(results).values({
        sessionId: id,
        storeName,
        scenarioKey: d.scenario.key,
        success: d.state.result.success,
        finalCash: d.state.result.finalCash,
        netProfit: d.state.result.netProfit,
        satisfaction: d.state.result.satisfaction,
        customersServed: d.state.result.served,
        score: d.state.result.score,
      });
    }
  }
  d.pendingLedger = [];
  d.pendingReceipts = [];
  d.pendingChat = [];
}

async function loadFeeds(exec: Executor, id: string) {
  const receiptRows = await exec.select().from(receipts).where(eq(receipts.sessionId, id)).orderBy(desc(receipts.id)).limit(6);
  const ledgerRows = await exec
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.sessionId, id))
    .orderBy(desc(ledgerEntries.id))
    .limit(16);
  const chatRows = await exec
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, id))
    .orderBy(desc(chatMessages.id))
    .limit(60);
  return {
    receipts: receiptRows.map(toReceiptDTO),
    ledger: ledgerRows.map(toLedgerDTO),
    chat: chatRows.map(toChatDTO).reverse(),
  };
}

function toReceiptDTO(r: typeof receipts.$inferSelect): ReceiptDTO {
  return {
    id: r.id,
    receiptNo: r.receiptNo,
    customerName: r.customerName,
    items: r.items,
    total: r.total,
    cogs: r.cogs,
    profit: r.profit,
    servedBy: r.servedBy,
    day: r.day,
    createdAt: r.createdAt.toISOString(),
  };
}

function toLedgerDTO(l: typeof ledgerEntries.$inferSelect): LedgerDTO {
  return {
    id: l.id,
    day: l.day,
    kind: l.kind as LedgerKind,
    role: l.role,
    description: l.description,
    cashDelta: l.cashDelta,
    satisfactionDelta: l.satisfactionDelta,
    cashAfter: l.cashAfter,
    createdAt: l.createdAt.toISOString(),
  };
}

function toChatDTO(c: typeof chatMessages.$inferSelect): ChatDTO {
  return { id: c.id, role: c.role, author: c.author, message: c.message, createdAt: c.createdAt.toISOString() };
}

function buildSnapshot(
  row: Pick<SessionRow, "id" | "joinCode" | "storeName">,
  d: GameDraft,
  now: Date,
  feeds: Awaited<ReturnType<typeof loadFeeds>>,
): Snapshot {
  return {
    id: row.id,
    joinCode: row.joinCode,
    storeName: row.storeName,
    scenario: d.scenario,
    day: d.day,
    status: d.status,
    closing: d.status === "open" && d.state.closing === true,
    cash: d.cash,
    initialCapital: d.initialCapital,
    totalRevenue: d.totalRevenue,
    totalCogs: d.totalCogs,
    totalOpex: d.totalOpex,
    satisfaction: Math.round(d.satisfaction * 10) / 10,
    staff: d.staff,
    aisles: d.aisles,
    pricingStrategy: d.pricingStrategy,
    supplierMult: supplierMultiplier(d),
    capacityPerProduct: capacityPerProduct(d),
    unitCosts: stockMap((id) => unitCost(d, id)),
    forecastArrivalsPerMinute: forecastArrivalsPerMinute(d),
    inventoryValue: Math.round(inventoryValue(d)),
    shiftStartedAt: d.shiftStartedAt ? d.shiftStartedAt.toISOString() : null,
    serverNow: now.toISOString(),
    state: d.state,
    receipts: feeds.receipts,
    ledger: feeds.ledger,
    chat: feeds.chat,
  };
}

async function lockRow(tx: TxClient, id: string): Promise<SessionRow | null> {
  const rows = await tx.select().from(gameSessions).where(eq(gameSessions.id, id)).for("update").limit(1);
  return rows[0] ?? null;
}

// ---------- public API ----------

export async function createSession(storeName: string, scenarioKey: string): Promise<{ id: string; joinCode: string }> {
  if (!isScenarioKey(scenarioKey)) throw new GameError("Unknown scenario.");
  const name = storeName.trim().slice(0, 40) || "My Mini-Store";
  const scenario = SCENARIO_BY_KEY[scenarioKey];
  const draft = buildInitialDraft(scenario);

  for (let attempt = 0; attempt < 4; attempt++) {
    const joinCode = makeJoinCode();
    try {
      return await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(gameSessions)
          .values({
            joinCode,
            storeName: name,
            scenarioKey,
            status: draft.status,
            day: draft.day,
            cash: draft.cash,
            initialCapital: draft.initialCapital,
            totalRevenue: draft.totalRevenue,
            totalCogs: draft.totalCogs,
            totalOpex: draft.totalOpex,
            satisfaction: draft.satisfaction,
            staff: draft.staff,
            aisles: draft.aisles,
            pricingStrategy: draft.pricingStrategy,
            shiftStartedAt: draft.shiftStartedAt,
            state: draft.state,
          })
          .returning({ id: gameSessions.id, joinCode: gameSessions.joinCode });
        if (draft.pendingLedger.length) {
          await tx.insert(ledgerEntries).values(draft.pendingLedger.map((l) => ({ ...l, sessionId: row.id })));
        }
        if (draft.pendingChat.length) {
          await tx.insert(chatMessages).values(draft.pendingChat.map((c) => ({ ...c, sessionId: row.id })));
        }
        return row;
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== "23505" || attempt === 3) throw err;
    }
  }
  throw new GameError("Could not create a session. Please try again.");
}

export async function getSnapshot(id: string): Promise<Snapshot | null> {
  return db.transaction(async (tx) => {
    const row = await lockRow(tx, id);
    if (!row) return null;
    const now = new Date();
    const d = rowToDraft(row);
    const before = d.state.ticksProcessed;
    syncTicks(d, now);
    if (d.state.ticksProcessed !== before || d.pendingLedger.length) {
      await persistDraft(tx, id, d, row.storeName);
    }
    const feeds = await loadFeeds(tx, id);
    return buildSnapshot(row, d, now, feeds);
  });
}

export async function applyAction(id: string, req: ActionRequest): Promise<ActionResponse> {
  return db.transaction(async (tx) => {
    const row = await lockRow(tx, id);
    if (!row) throw new GameError("Session not found.");
    const now = new Date();
    const d = rowToDraft(row);
    syncTicks(d, now);

    const requiredRole = ROLE_FOR_ACTION[req.type];
    if (requiredRole === undefined) throw new GameError("Unknown action.");
    if (requiredRole && req.role !== requiredRole) {
      throw new GameError(`Only the ${requiredRole[0].toUpperCase()}${requiredRole.slice(1)} can do that. Switch roles first.`);
    }

    const playerName = (req.playerName || "").trim().slice(0, 24) || "Player";
    const before = metrics(d);
    let outcome: ActionOutcome;
    switch (req.type) {
      case "buy_supplies":
        outcome = doBuySupplies(d, req.cart ?? {}, playerName);
        break;
      case "set_prices":
        outcome = doSetPrices(d, req.prices ?? {}, playerName);
        break;
      case "set_strategy":
        outcome = doSetStrategy(d, req.strategy ?? "standard", playerName);
        break;
      case "checkout":
        outcome = doCheckout(d, playerName);
        break;
      case "hire_staff":
        outcome = doHireStaff(d, playerName);
        break;
      case "dismiss_staff":
        outcome = doDismissStaff(d, playerName);
        break;
      case "expand_aisles":
        outcome = doExpandAisles(d, playerName, req.aisleName);
        break;
      case "toggle_auto_restock":
        if (typeof req.autoRestock !== "boolean") throw new GameError("Choose whether automatic restocking should be on or off.");
        outcome = doSetAutoRestock(d, req.autoRestock, playerName);
        break;
      case "close_store":
        outcome = doCloseStore(d, playerName);
        break;
      case "end_day":
        outcome = doEndDay(d, playerName);
        break;
      case "start_day":
        outcome = doStartDay(d, now, playerName);
        break;
      default:
        throw new GameError("Unknown action.");
    }
    const after = metrics(d);
    await persistDraft(tx, id, d, row.storeName);
    const feeds = await loadFeeds(tx, id);
    const effect: Effect = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: outcome.title,
      detail: outcome.detail,
      forecast: outcome.forecast,
      role: requiredRole ?? "system",
      delta: diffMetrics(before, after),
      createdAt: now.toISOString(),
    };
    return { snapshot: buildSnapshot(row, d, now, feeds), effect };
  });
}

export async function listChat(id: string, afterId: number): Promise<ChatDTO[]> {
  const rows = await db
    .select()
    .from(chatMessages)
    .where(and(eq(chatMessages.sessionId, id), gt(chatMessages.id, afterId)))
    .orderBy(asc(chatMessages.id))
    .limit(100);
  return rows.map(toChatDTO);
}

export async function postChat(id: string, role: string, author: string, message: string): Promise<ChatDTO> {
  const text = message.trim().slice(0, 280);
  if (!text) throw new GameError("Message cannot be empty.");
  const exists = await db.select({ id: gameSessions.id }).from(gameSessions).where(eq(gameSessions.id, id)).limit(1);
  if (!exists.length) throw new GameError("Session not found.");
  const safeRole = ["buyer", "seller", "cashier"].includes(role) ? role : "buyer";
  const [row] = await db
    .insert(chatMessages)
    .values({ sessionId: id, role: safeRole, author: author.trim().slice(0, 24) || "Player", message: text })
    .returning();
  return toChatDTO(row);
}

export async function listRecentSessions(limit = 8): Promise<SessionListItem[]> {
  const rows = await db
    .select({
      id: gameSessions.id,
      joinCode: gameSessions.joinCode,
      storeName: gameSessions.storeName,
      scenarioKey: gameSessions.scenarioKey,
      status: gameSessions.status,
      day: gameSessions.day,
      cash: gameSessions.cash,
      satisfaction: gameSessions.satisfaction,
      updatedAt: gameSessions.updatedAt,
    })
    .from(gameSessions)
    .orderBy(desc(gameSessions.updatedAt))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    status: r.status as SessionStatus,
    satisfaction: Math.round(r.satisfaction),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function findSessionByCode(code: string): Promise<string | null> {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  const rows = await db.select({ id: gameSessions.id }).from(gameSessions).where(eq(gameSessions.joinCode, clean)).limit(1);
  return rows[0]?.id ?? null;
}

export async function getLeaderboard(limit = 10): Promise<LeaderboardItem[]> {
  const rows = await db.select().from(results).orderBy(desc(results.score), desc(results.id)).limit(limit);
  return rows.map((r) => ({
    id: r.id,
    storeName: r.storeName || "Unnamed store",
    scenarioKey: r.scenarioKey,
    success: r.success,
    finalCash: r.finalCash,
    netProfit: r.netProfit,
    satisfaction: Math.round(r.satisfaction),
    customersServed: r.customersServed,
    score: r.score,
    createdAt: r.createdAt.toISOString(),
  }));
}
