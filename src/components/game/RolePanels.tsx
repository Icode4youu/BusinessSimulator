"use client";

import { useMemo, useState } from "react";
import { AISLE_COST, AUTO_RESTOCK_TARGET, DEFAULT_AISLE_NAMES, MAX_AISLES, MAX_STAFF, PRODUCTS, STAFF_WAGE, STRATEGY_LABEL, STRATEGY_MULT } from "@/lib/game/catalog";
import { strategyPrices } from "@/lib/game/engine";
import { peso, pct } from "@/lib/game/format";
import { previewPricing } from "@/lib/game/preview";
import type { ActionRequest, ActionType, Effect, PricingStrategy, ProductId, Snapshot, StockMap } from "@/lib/game/types";

export interface PanelProps {
  snap: Snapshot;
  busy: boolean;
  act: (type: ActionType, extra?: Partial<ActionRequest>) => Promise<Effect | null>;
  sendChat: (message: string) => void;
}

function StockBar({ value, max }: { value: number; max: number }) {
  const fill = Math.max(0, Math.min(1, value / max));
  const color = fill > 0.5 ? "bg-emerald-400" : fill > 0.2 ? "bg-amber-300" : "bg-rose-400";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
      <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${fill * 100}%` }} />
    </div>
  );
}

// ---------------- BUYER ----------------

function buildAutoRestockPlan(snap: PanelProps["snap"], cap: number) {
  const target = Math.min(AUTO_RESTOCK_TARGET, cap);
  const cart: Partial<StockMap> = {};
  let cashLeft = Math.max(0, snap.cash);
  let total = 0;
  let fullTotal = 0;
  let neededUnits = 0;
  let affordableUnits = 0;

  const lowProducts = PRODUCTS
    .map((p) => {
      const stock = snap.state.stock[p.id];
      const unit = snap.unitCosts[p.id];
      const room = Math.max(0, cap - stock);
      const needed = Math.max(0, Math.min(target - stock, room));
      return { p, stock, unit, needed };
    })
    .filter((line) => line.needed > 0)
    .sort((a, b) => a.stock - b.stock || b.p.popularity - a.p.popularity);

  for (const line of lowProducts) {
    fullTotal += line.needed * line.unit;
    neededUnits += line.needed;
    const affordableQty = Math.max(0, Math.min(line.needed, Math.floor(cashLeft / line.unit)));
    if (affordableQty <= 0) continue;
    cart[line.p.id] = affordableQty;
    cashLeft -= affordableQty * line.unit;
    total += affordableQty * line.unit;
    affordableUnits += affordableQty;
  }

  return { cart, total, fullTotal, neededUnits, affordableUnits, partial: total < fullTotal };
}

export function BuyerPanel({ snap, busy, act }: PanelProps) {
  const [cart, setCart] = useState<Record<ProductId, number>>({ drinks: 0, snacks: 0, pantry: 0, produce: 0, dairy: 0, bakery: 0 });
  const [aisleName, setAisleName] = useState("");
  const cap = snap.capacityPerProduct;
  const nextAisleIndex = snap.aisles - 1;
  const suggestedAisleName = DEFAULT_AISLE_NAMES[nextAisleIndex] ?? `Aisle ${snap.aisles + 1}`;
  const shelfName = aisleName.trim() || suggestedAisleName;
  const openedAisleNames = (snap.state.aisleNames ?? []).filter(Boolean);

  const lines = PRODUCTS.map((p) => {
    const room = Math.max(0, cap - snap.state.stock[p.id]);
    const qty = Math.min(cart[p.id], room);
    return { p, qty, room, unit: snap.unitCosts[p.id], sub: qty * snap.unitCosts[p.id] };
  });
  const total = lines.reduce((a, l) => a + l.sub, 0);
  const units = lines.reduce((a, l) => a + l.qty, 0);
  const autoRestock = buildAutoRestockPlan(snap, cap);
  const capitalInStock = Math.round((snap.inventoryValue / Math.max(1, snap.inventoryValue + snap.cash)) * 100);
  const canExpand = snap.aisles < MAX_AISLES;

  const setQty = (id: ProductId, v: number, room: number) =>
    setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(room, Math.floor(Number.isFinite(v) ? v : 0))) }));

  const topUp = (target: number) =>
    setCart(() => {
      const next = {} as Record<ProductId, number>;
      for (const p of PRODUCTS) next[p.id] = Math.max(0, Math.min(cap - snap.state.stock[p.id], target - snap.state.stock[p.id]));
      return next;
    });

  async function buy() {
    const payload: Partial<StockMap> = {};
    for (const l of lines) if (l.qty > 0) payload[l.p.id] = l.qty;
    const effect = await act("buy_supplies", { cart: payload });
    if (effect) setCart({ drinks: 0, snacks: 0, pantry: 0, produce: 0, dairy: 0, bakery: 0 });
  }

  async function expandAisle() {
    const effect = await act("expand_aisles", { aisleName: shelfName });
    if (effect) setAisleName("");
  }

  async function automateRestocking() {
    if (autoRestock.affordableUnits <= 0) return;
    await act("buy_supplies", { cart: autoRestock.cart });
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-black/25 p-3">
        <div className="flex items-center justify-between">
          <p className="panel-title">Budget</p>
          {snap.supplierMult !== 1 && (
            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200 ring-1 ring-rose-400/40">
              ⚠ Supplier prices ×{snap.supplierMult.toFixed(2)}
            </span>
          )}
        </div>
        <p className="mt-1 text-lg font-black text-emerald-300">
          {peso(snap.cash)} <span className="text-xs font-semibold text-slate-400">/ initial {peso(snap.initialCapital)}</span>
        </p>
        <div className="mt-1 grid grid-cols-2 gap-2 text-[11px] text-slate-300">
          <p>
            Inventory value: <span className="font-bold text-white">{peso(snap.inventoryValue)}</span>
          </p>
          <p>
            Capital in stock: <span className={`font-bold ${capitalInStock > 70 ? "text-amber-300" : "text-white"}`}>{capitalInStock}%</span>
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-black/25 p-3">
        <p className="panel-title">Capital investments</p>
        <div className="mt-2 space-y-2">
          <div className="text-[11px] text-slate-300">
            <p className="font-bold text-white">Expand aisles ({snap.aisles}/{MAX_AISLES})</p>
            <p>+20 shelf capacity per product, +10% foot traffic.</p>
          </div>
          {canExpand && (
            <>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Shelf/product label
                <input
                  className="input mt-1 w-full py-1.5 text-xs normal-case tracking-normal"
                  value={aisleName}
                  onChange={(e) => setAisleName(e.target.value)}
                  placeholder={suggestedAisleName}
                  maxLength={18}
                  list="aisle-name-suggestions"
                  disabled={snap.status === "finished"}
                  aria-label="New aisle shelf or product label"
                />
              </label>
              <datalist id="aisle-name-suggestions">
                {Array.from(new Set([...DEFAULT_AISLE_NAMES, ...PRODUCTS.map((p) => p.name)])).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </>
          )}
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 flex-1 text-[10px] leading-snug text-slate-400">
              {canExpand
                ? `"${shelfName}" will appear on the new aisle. The capacity bonus still applies to every product.`
                : openedAisleNames.length
                  ? `Shelves: ${openedAisleNames.join(" · ")}`
                  : "Maximum store size reached."}
            </p>
            <button type="button" className="btn btn-green shrink-0 px-3 py-1.5 text-xs" onClick={expandAisle} disabled={busy || !canExpand || snap.cash < AISLE_COST || snap.status === "finished"}>
              {canExpand ? `Build ${peso(AISLE_COST)}` : "Max size"}
            </button>
          </div>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="panel-title">Supplier cart & restock</p>
          <div className="flex flex-wrap gap-1">
            <button type="button" className="btn btn-ghost px-2 py-1 text-[10px]" onClick={() => topUp(10)}>
              Fill to 10
            </button>
            <button type="button" className="btn btn-ghost px-2 py-1 text-[10px]" onClick={() => topUp(20)}>
              Fill to 20
            </button>
            <button type="button" className="btn btn-ghost px-2 py-1 text-[10px]" onClick={() => setCart({ drinks: 0, snacks: 0, pantry: 0, produce: 0, dairy: 0, bakery: 0 })}>
              Clear
            </button>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-gold mt-2 w-full py-1.5 text-xs"
          onClick={automateRestocking}
          disabled={busy || autoRestock.affordableUnits <= 0 || snap.status === "finished"}
          title={`Automatically buy low-stock products up to ${AUTO_RESTOCK_TARGET} units each`}
        >
          ✨ Automate restocking
          {autoRestock.affordableUnits > 0 && ` · ${autoRestock.affordableUnits} units for ${peso(autoRestock.total)}`}
        </button>
        <p className="mt-1 text-[10px] leading-snug text-slate-400">
          Targets {AUTO_RESTOCK_TARGET} units per product, lowest stock first. {autoRestock.partial ? "Cash is short, so this will be a partial restock." : "Uses current cash only."}
          {units > 0 && " Manual cart entries are not included in auto-buy."}
        </p>
        <ul className="mt-2 space-y-1.5">
          {lines.map(({ p, qty, room, unit, sub }) => (
            <li key={p.id} className="rounded-lg bg-white/5 px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-xs font-bold text-white">
                  <span className="mr-1 text-base align-middle">{p.emoji}</span>
                  {p.name} <span className="font-normal text-slate-400">· {peso(unit)}/unit</span>
                  {p.perishRate > 0 && <span className="ml-1 text-[10px] text-amber-300" title="Perishable — spoils overnight">⏳</span>}
                </p>
                <span className="shrink-0 text-xs font-bold text-slate-200">{sub ? peso(sub) : "—"}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <div className="min-w-24 flex-1">
                  <StockBar value={snap.state.stock[p.id]} max={cap} />
                </div>
                <span className="w-12 text-right text-[10px] text-slate-400">
                  {snap.state.stock[p.id]}/{cap}
                </span>
                <div className="flex items-center gap-1">
                  <button type="button" className="grid h-7 w-7 place-items-center sm:h-6 sm:w-6 rounded bg-blue-500/30 text-xs font-black hover:bg-blue-500/50" onClick={() => setQty(p.id, qty - 1, room)} aria-label={`Fewer ${p.name}`}>
                    −
                  </button>
                  <input
                    className="h-6 w-10 rounded bg-black/40 text-center text-xs font-bold text-white outline-none ring-1 ring-white/10 focus:ring-gold-400"
                    value={qty}
                    inputMode="numeric"
                    onChange={(e) => setQty(p.id, Number(e.target.value), room)}
                    aria-label={`${p.name} quantity`}
                  />
                  <button type="button" className="grid h-7 w-7 place-items-center sm:h-6 sm:w-6 rounded bg-blue-500/30 text-xs font-black hover:bg-blue-500/50" onClick={() => setQty(p.id, qty + 1, room)} aria-label={`More ${p.name}`}>
                    +
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-300">
          <span>
            {units} units · cash after: <span className={`font-bold ${snap.cash - total < 0 ? "text-rose-300" : "text-white"}`}>{peso(snap.cash - total)}</span>
          </span>
          <span className="text-slate-400">Shelf cap {cap}/product</span>
        </div>
        <button type="button" className="btn btn-blue mt-2 w-full" onClick={buy} disabled={busy || total <= 0 || total > snap.cash || snap.status === "finished"}>
          🛒 Buy supplies: {peso(total)}
        </button>
        {total > snap.cash && <p className="mt-1 text-center text-[11px] text-rose-300">Over budget by {peso(total - snap.cash)} — trim the cart.</p>}
      </div>
    </div>
  );
}

// ---------------- SELLER ----------------

function demandLabel(ratio: number): { text: string; cls: string } {
  if (ratio <= 0.85) return { text: "🔥 Hot", cls: "text-emerald-300" };
  if (ratio <= 1.1) return { text: "👍 Fair", cls: "text-sky-300" };
  if (ratio <= 1.35) return { text: "💰 Pricey", cls: "text-amber-300" };
  return { text: "🚫 Too high", cls: "text-rose-300" };
}

export function SellerPanel({ snap, busy, act, sendChat }: PanelProps) {
  const priceKey = PRODUCTS.map((p) => snap.state.prices[p.id]).join(",");
  const [draft, setDraft] = useState<StockMap>(snap.state.prices);
  const [syncedKey, setSyncedKey] = useState(priceKey);
  if (syncedKey !== priceKey) {
    // Server prices changed (teammate or apply) — resync the editable draft.
    setSyncedKey(priceKey);
    setDraft(snap.state.prices);
  }

  const current = useMemo(() => previewPricing(snap, snap.state.prices), [snap]);
  const preview = useMemo(() => previewPricing(snap, draft), [snap, draft]);
  const dirty = PRODUCTS.some((p) => draft[p.id] !== snap.state.prices[p.id]);
  const presets = (["budget", "standard", "premium"] as const).map((key) => ({
    key,
    label: STRATEGY_LABEL[key],
    mult: STRATEGY_MULT[key],
    ...previewPricing(snap, strategyPrices(key)),
  }));

  return (
    <div className="space-y-3">
      <div>
        <p className="panel-title">Pricing strategy</p>
        <div className="mt-2 grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-3">
          {presets.map((s) => {
            const active = snap.pricingStrategy === s.key;
            return (
              <button
                key={s.key}
                type="button"
                disabled={busy || snap.status === "finished"}
                onClick={() => act("set_strategy", { strategy: s.key as PricingStrategy })}
                className={`rounded-xl border px-2 py-2 text-left transition ${active ? "border-gold-400 bg-gold-400/15" : "border-white/10 bg-white/5 hover:border-blue-300/50"}`}
              >
                <p className="text-xs font-black text-white">{s.label}</p>
                <p className="text-[10px] text-slate-400">×{s.mult.toFixed(2)} base</p>
                <p className="mt-1 text-[10px] text-slate-300">
                  ~{s.arrivals} shoppers · {s.margin}% margin
                </p>
              </button>
            );
          })}
        </div>
        {snap.pricingStrategy === "custom" && <p className="mt-1 text-[11px] text-slate-400">Using custom prices.</p>}
      </div>

      <div>
        <div className="flex items-center justify-between">
          <p className="panel-title">Price list</p>
          <span className="text-[10px] text-slate-400">cost → price · margin</span>
        </div>
        <ul className="mt-2 space-y-1.5">
          {PRODUCTS.map((p) => {
            const price = draft[p.id];
            const cost = snap.unitCosts[p.id];
            const margin = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;
            const label = demandLabel(price / p.basePrice);
            return (
              <li key={p.id} className="flex items-center gap-2 rounded-lg bg-white/5 px-2.5 py-1.5">
                <span className="text-lg">{p.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-white">{p.name}</p>
                  <p className="text-[10px] text-slate-400">
                    cost {peso(cost)} ·{" "}
                    <span className={margin < 15 ? "text-rose-300" : margin < 30 ? "text-amber-300" : "text-emerald-300"}>{margin}% margin</span> ·{" "}
                    <span className={label.cls}>{label.text}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-slate-400">₱</span>
                  <input
                    className="h-7 w-14 rounded bg-black/40 text-center text-xs font-bold text-white outline-none ring-1 ring-white/10 focus:ring-gold-400"
                    value={price}
                    inputMode="numeric"
                    onChange={(e) => setDraft((d) => ({ ...d, [p.id]: Math.max(1, Math.min(999, Math.floor(Number(e.target.value) || 0))) }))}
                    aria-label={`${p.name} price`}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 rounded-lg bg-black/25 px-3 py-2 text-[11px] text-slate-300">
          <p>
            Expected shoppers/shift: <span className="font-bold text-white">{current.arrivals}</span>
            {dirty && (
              <>
                {" "}
                → <span className={`font-bold ${preview.arrivals >= current.arrivals ? "text-emerald-300" : "text-rose-300"}`}>{preview.arrivals}</span>
              </>
            )}
            {" · "}Avg margin: <span className="font-bold text-white">{current.margin}%</span>
            {dirty && (
              <>
                {" "}
                → <span className={`font-bold ${preview.margin >= current.margin ? "text-emerald-300" : "text-rose-300"}`}>{preview.margin}%</span>
              </>
            )}
          </p>
        </div>
        <div className="mt-2 flex gap-2">
          <button type="button" className="btn btn-orange flex-1" onClick={() => act("set_prices", { prices: draft })} disabled={busy || !dirty || snap.status === "finished"}>
            🏷️ Apply prices
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setDraft(snap.state.prices)} disabled={!dirty}>
            Reset
          </button>
        </div>
      </div>

      <div>
        <p className="panel-title">Stock readiness</p>
        <ul className="mt-2 space-y-1">
          {PRODUCTS.map((p) => {
            const stock = snap.state.stock[p.id];
            const status = stock === 0 ? { t: "OUT", c: "text-rose-300" } : stock <= 5 ? { t: "LOW", c: "text-amber-300" } : { t: "OK", c: "text-emerald-300" };
            return (
              <li key={p.id} className="flex items-center gap-2 text-[11px]">
                <span>{p.emoji}</span>
                <span className="w-24 truncate text-slate-200">{p.name}</span>
                <div className="flex-1">
                  <StockBar value={stock} max={snap.capacityPerProduct} />
                </div>
                <span className={`w-8 font-black ${status.c}`}>{status.t}</span>
                <button
                  type="button"
                  className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold text-blue-200 hover:bg-blue-500/40"
                  onClick={() => sendChat(`📦 ${p.name} is ${stock === 0 ? "OUT OF STOCK" : `low (${stock} left)`} — Buyer, please restock!`)}
                  title="Ping the Buyer in chat"
                >
                  Ping buyer
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// ---------------- CASHIER ----------------

export function CashierPanel({ snap, busy, act }: PanelProps) {
  const queued = snap.state.customers.filter((c) => c.state === "queued");
  const shopping = snap.state.customers.length - queued.length;
  const last = snap.receipts[0];
  const canCheckout = snap.status === "open" && queued.length > 0;
  const day = snap.state.day;

  return (
    <div className="space-y-3">
      <button
        type="button"
        className={`btn btn-orange w-full py-3 text-sm ${queued.length >= 4 ? "pulse-ring" : ""}`}
        onClick={() => act("checkout")}
        disabled={busy || !canCheckout}
      >
        🧾 Checkout &amp; issue receipt {queued.length > 0 && `(${queued[0].name})`}
      </button>
      <p className="-mt-1 text-center text-[10px] text-slate-400">Tip: press Space to check out the next customer.</p>

      <div>
        <div className="flex items-center justify-between">
          <p className="panel-title">Checkout queue</p>
          <span className="text-[11px] text-slate-400">
            {queued.length} in line · {shopping} browsing
          </span>
        </div>
        {queued.length === 0 ? (
          <p className="mt-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-slate-400">
            {snap.status === "prep" ? "Doors aren't open yet. Stock up, set prices, then open the store." : snap.status !== "open" ? "Store is closed." : shopping > 0 ? "Shoppers are browsing — they'll line up shortly." : "No one in line. Enjoy the calm."}
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {queued.slice(0, 6).map((c, i) => {
              const items = c.items.map((it) => `${it.qty}× ${PRODUCTS.find((p) => p.id === it.productId)?.name ?? it.productId}`).join(", ");
              const short = c.items.some((it) => snap.state.stock[it.productId] < it.qty);
              const mood = c.patience > 60 ? "😊" : c.patience > 30 ? "😐" : "😠";
              return (
                <li key={c.id} className={`rounded-lg px-2.5 py-1.5 ${i === 0 ? "bg-orange-500/15 ring-1 ring-orange-400/50" : "bg-white/5"}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      {mood} {c.name} {i === 0 && <span className="text-[10px] text-orange-200">· at counter</span>}
                    </span>
                    <span className={`font-mono text-[10px] ${c.patience > 30 ? "text-slate-300" : "text-rose-300"}`}>{Math.max(0, Math.round(c.patience))}% patience</span>
                  </div>
                  <p className="truncate text-[11px] text-slate-300">{items}</p>
                  {short && <p className="text-[10px] text-rose-300">⚠ Some items are out of stock — satisfaction will drop.</p>}
                </li>
              );
            })}
            {queued.length > 6 && <li className="text-center text-[11px] text-slate-400">+{queued.length - 6} more waiting…</li>}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
        <div className="rounded-lg bg-black/25 p-2">
          <p className="text-slate-400">Served today</p>
          <p className="text-base font-black text-emerald-300">{day.served}</p>
        </div>
        <div className="rounded-lg bg-black/25 p-2">
          <p className="text-slate-400">Walkouts</p>
          <p className={`text-base font-black ${day.walkouts > 0 ? "text-rose-300" : "text-white"}`}>{day.walkouts}</p>
        </div>
        <div className="rounded-lg bg-black/25 p-2">
          <p className="text-slate-400">Revenue</p>
          <p className="text-base font-black text-white">{peso(day.revenue)}</p>
        </div>
      </div>

      <div className="rounded-xl bg-black/25 p-3">
        <div className="flex items-center justify-between">
          <p className="panel-title">Counter staff ({snap.staff}/{MAX_STAFF})</p>
          <span className="text-[10px] text-slate-400">{peso(STAFF_WAGE * snap.staff)}/day</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-300">Each staff member auto-serves customers at the counter — fewer walkouts in a rush.</p>
        <div className="mt-2 flex gap-2">
          <button type="button" className="btn btn-green flex-1 py-1.5 text-xs" onClick={() => act("hire_staff")} disabled={busy || snap.staff >= MAX_STAFF || snap.cash < STAFF_WAGE || snap.status === "finished"}>
            👩‍💼 Hire staff ({peso(STAFF_WAGE)})
          </button>
          <button type="button" className="btn btn-ghost py-1.5 text-xs" onClick={() => act("dismiss_staff")} disabled={busy || snap.staff === 0 || snap.status === "finished"}>
            Let go
          </button>
        </div>
      </div>

      {last && (
        <div className="rounded-xl bg-white p-3 text-slate-900 shadow-inner" style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
          <p className="text-center text-xs font-black tracking-widest">RECEIPT</p>
          <p className="text-center text-[10px] text-slate-500">
            {last.receiptNo} · Day {last.day} · {last.servedBy}
          </p>
          <p className="mt-1 text-[11px]">Customer: {last.customerName}</p>
          <ul className="mt-1 border-t border-dashed border-slate-300 pt-1 text-[11px]">
            {last.items.map((it) => (
              <li key={it.productId} className="flex justify-between">
                <span>
                  {it.qty}x {it.name} @ {peso(it.unitPrice)}
                </span>
                <span>{peso(it.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-1 border-t border-dashed border-slate-300 pt-1 text-[11px]">
            <p className="flex justify-between font-black">
              <span>Total:</span>
              <span>{peso(last.total)}</span>
            </p>
            <p className="flex justify-between text-emerald-700">
              <span>Profit:</span>
              <span>{peso(last.profit, true)}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- FINANCIAL REPORT ----------------

export function FinancialReport({ snap }: { snap: Snapshot }) {
  const [open, setOpen] = useState(false);
  const expenses = snap.totalCogs + snap.totalOpex;
  const net = snap.totalRevenue - expenses;
  const capitalInStock = Math.round((snap.inventoryValue / Math.max(1, snap.inventoryValue + snap.cash)) * 100);
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="panel-title">Financial report</p>
        <button type="button" className="text-[10px] font-bold uppercase tracking-wider text-blue-300 hover:text-blue-200" onClick={() => setOpen((o) => !o)}>
          {open ? "Hide ledger" : "Show ledger"}
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-slate-400">Total revenue</dt>
        <dd className="text-right font-bold text-white">{peso(snap.totalRevenue)}</dd>
        <dt className="text-slate-400">Total expenses</dt>
        <dd className="text-right font-bold text-rose-300">{peso(expenses)}</dd>
        <dt className="pl-2 text-[11px] text-slate-500">· cost of goods</dt>
        <dd className="text-right text-[11px] text-slate-400">{peso(snap.totalCogs)}</dd>
        <dt className="pl-2 text-[11px] text-slate-500">· rent, wages, upgrades, spoilage</dt>
        <dd className="text-right text-[11px] text-slate-400">{peso(snap.totalOpex)}</dd>
        <dt className="text-slate-400">Net profit</dt>
        <dd className={`text-right font-black ${net >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{peso(net, true)}</dd>
        <dt className="text-slate-400">Capital in stock</dt>
        <dd className="text-right font-bold text-white">{pct(capitalInStock)}</dd>
      </dl>
      {open && (
        <ul className="scrollbar-thin mt-2 max-h-44 space-y-1 overflow-y-auto pr-1 text-[11px]">
          {snap.ledger.map((l) => (
            <li key={l.id} className="flex items-start justify-between gap-2 rounded bg-white/5 px-2 py-1">
              <span className="text-slate-300">
                <span className="mr-1 text-[9px] uppercase tracking-wider text-slate-500">D{l.day}</span>
                {l.description}
              </span>
              <span className={`whitespace-nowrap font-mono font-bold ${l.cashDelta > 0 ? "text-emerald-300" : l.cashDelta < 0 ? "text-rose-300" : l.satisfactionDelta < 0 ? "text-amber-300" : "text-slate-400"}`}>
                {l.cashDelta !== 0 ? peso(l.cashDelta, true) : l.satisfactionDelta !== 0 ? `${l.satisfactionDelta > 0 ? "+" : ""}${l.satisfactionDelta}%` : "·"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
