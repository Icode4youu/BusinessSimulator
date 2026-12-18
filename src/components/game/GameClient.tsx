"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import ChatBox from "@/components/game/ChatBox";
import Hud from "@/components/game/Hud";
import { DaySummaryModal, GameSettingsModal, ResultsModal } from "@/components/game/Modals";
import { BuyerPanel, CashierPanel, FinancialReport, SellerPanel } from "@/components/game/RolePanels";
import StoreScene, { type Popup } from "@/components/game/StoreScene";
import { gameAudio } from "@/lib/audio/game-audio";
import { AISLE_COST, PRODUCTS, ROLE_META, STAFF_WAGE, STRATEGY_LABEL, TICK_MS } from "@/lib/game/catalog";
import { peso, pct, stars } from "@/lib/game/format";
import type { ActionRequest, ActionType, ChatDTO, Effect, LedgerDTO, Role, Snapshot } from "@/lib/game/types";

const ROLE_FOR_ACTION: Record<ActionType, Role | null> = {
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

const LS_EVENT = "vsm-storage";

function useLocalStorage(key: string, fallback: string): [string, (v: string) => void] {
  const subscribe = useCallback((cb: () => void) => {
    window.addEventListener("storage", cb);
    window.addEventListener(LS_EVENT, cb);
    return () => {
      window.removeEventListener("storage", cb);
      window.removeEventListener(LS_EVENT, cb);
    };
  }, []);
  const value = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key) ?? fallback,
    () => fallback,
  );
  const set = useCallback(
    (v: string) => {
      localStorage.setItem(key, v);
      window.dispatchEvent(new Event(LS_EVENT));
    },
    [key],
  );
  return [value, set];
}

function popupFor(entry: LedgerDTO): Popup | null {
  const dx = Math.round((Math.random() - 0.5) * 40);
  const base = { id: `p-${entry.id}`, dx };
  switch (entry.kind) {
    case "sale":
      return { ...base, text: peso(entry.cashDelta, true), color: "#4ade80", at: "counter" };
    case "walkout":
    case "missing":
      return { ...base, text: `😠 ${entry.satisfactionDelta}%`, color: "#f87171", at: "counter" };
    case "purchase":
      return { ...base, text: `📦 ${peso(entry.cashDelta, true)}`, color: "#93c5fd", at: "dock" };
    case "wage":
    case "upgrade":
    case "rent":
    case "expense":
      return entry.cashDelta !== 0 ? { ...base, text: peso(entry.cashDelta, true), color: "#fdba74", at: "counter" } : null;
    default:
      return null;
  }
}

function DeltaChips({ effect }: { effect: Effect }) {
  const d = effect.delta;
  const chips: { label: string; value: string; tone: "pos" | "neg" }[] = [];
  if (d.cash) chips.push({ label: "Cash", value: peso(d.cash, true), tone: d.cash > 0 ? "pos" : "neg" });
  if (d.expenses) chips.push({ label: "Expenses", value: peso(d.expenses, true), tone: d.expenses > 0 ? "neg" : "pos" });
  if (d.profit) chips.push({ label: "Profit", value: peso(d.profit, true), tone: d.profit > 0 ? "pos" : "neg" });
  if (d.satisfaction) chips.push({ label: "Satisfaction", value: `${d.satisfaction > 0 ? "+" : ""}${d.satisfaction}%`, tone: d.satisfaction > 0 ? "pos" : "neg" });
  if (d.stock) chips.push({ label: "Stock", value: `${d.stock > 0 ? "+" : ""}${d.stock} units`, tone: d.stock > 0 ? "pos" : "neg" });
  if (!chips.length) return <p className="text-[10px] text-slate-400">No immediate change in cash — effects will show in demand.</p>;
  return (
    <div className="flex flex-wrap gap-1">
      {chips.map((c) => (
        <span key={c.label} data-delta={c.label.toLowerCase()} className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${c.tone === "pos" ? "bg-emerald-500/20 text-emerald-200" : "bg-rose-500/20 text-rose-200"}`}>
          {c.label} {c.value}
        </span>
      ))}
    </div>
  );
}

function RailButton({
  icon,
  label,
  tone,
  onClick,
  disabled,
  pulse = false,
  badge,
  title,
}: {
  icon: string;
  label: string;
  tone: "blue" | "orange" | "green" | "gold" | "ghost" | "red";
  onClick: () => void;
  disabled?: boolean;
  pulse?: boolean;
  badge?: string | number;
  title?: string;
}) {
  const accessibleLabel = title ?? label;
  return (
    <button type="button" className={`mobile-rail-button btn-${tone} ${pulse ? "pulse-ring" : ""}`} onClick={onClick} disabled={disabled} title={accessibleLabel} aria-label={accessibleLabel}>
      {badge !== undefined && <span className="mobile-rail-badge">{badge}</span>}
      <span aria-hidden>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function SidebarCollapsible({ id, icon, title, children }: { id: string; icon: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="sidebar-collapsible">
      <button type="button" className="sidebar-collapsible-toggle" aria-controls={id} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="min-w-0 truncate">
          <span aria-hidden>{icon}</span> {title}
        </span>
        <span className="sidebar-collapsible-chevron" aria-hidden>
          {open ? "▾" : "▸"}
        </span>
      </button>
      <div id={id} className={`sidebar-collapsible-content ${open ? "open" : ""}`}>
        {children}
      </div>
    </section>
  );
}

export default function GameClient({ initial }: { initial: Snapshot }) {
  const router = useRouter();
  const [snap, setSnap] = useState<Snapshot>(initial);
  const [storedRole, setStoredRole] = useLocalStorage("vsm-role", "buyer");
  const [storedName, setStoredName] = useLocalStorage("vsm-name", "");
  const [storedAudio, setStoredAudio] = useLocalStorage("vsm-audio", "on");
  const [storedReducedMotion, setStoredReducedMotion] = useLocalStorage("vsm-reduced-motion", "off");
  const audioEnabled = storedAudio !== "off";
  const reduceMotion = storedReducedMotion === "on";
  const role: Role = storedRole === "seller" || storedRole === "cashier" ? storedRole : "buyer";
  const name = storedName || "Player";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Effect[]>([]);
  const [log, setLog] = useState<Effect[]>([]);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [feedOpen, setFeedOpen] = useState(true);
  const [reviewedDay, setReviewedDay] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const offsetRef = useRef(0);
  const lastLedgerId = useRef(initial.ledger.reduce((m, l) => Math.max(m, l.id), 0));
  const lastCustomerCursor = useRef(initial.state.nextCustomerId);
  const lastServerNow = useRef(new Date(initial.serverNow).getTime());
  const roleRef = useRef<Role>(role);
  const nameRef = useRef(name);
  const busyRef = useRef(false);

  useEffect(() => {
    roleRef.current = role;
    nameRef.current = name;
  }, [role, name]);

  useEffect(() => {
    offsetRef.current = new Date(initial.serverNow).getTime() - Date.now();
  }, [initial.serverNow]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px) and (orientation: landscape)");
    const apply = () => {
      document.documentElement.classList.toggle("game-scroll-lock", media.matches);
      document.body.classList.toggle("game-scroll-lock", media.matches);
    };
    apply();
    if (media.addEventListener) media.addEventListener("change", apply);
    else media.addListener(apply);
    return () => {
      if (media.removeEventListener) media.removeEventListener("change", apply);
      else media.removeListener(apply);
      document.documentElement.classList.remove("game-scroll-lock");
      document.body.classList.remove("game-scroll-lock");
    };
  }, []);

  useEffect(() => {
    const unlock = () => void gameAudio.unlock();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    gameAudio.setEnabled(audioEnabled);
    gameAudio.setMusicActive(audioEnabled && snap.status === "open");
  }, [audioEnabled, snap.status]);

  useEffect(() => () => gameAudio.release(), []);

  const setRole = useCallback(
    (r: Role) => {
      setStoredRole(r);
      roleRef.current = r;
    },
    [setStoredRole],
  );

  const focusRolePanel = useCallback(
    (r: Role) => {
      setRole(r);
      window.setTimeout(() => {
        document.getElementById("game-role-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 30);
    },
    [setRole],
  );

  const updateName = (n: string) => {
    const clean = n.slice(0, 24);
    setStoredName(clean);
    nameRef.current = clean || "Player";
  };

  const toggleAudio = useCallback(() => {
    const next = !audioEnabled;
    setStoredAudio(next ? "on" : "off");
    gameAudio.setEnabled(next);
    if (next) void gameAudio.unlock();
  }, [audioEnabled, setStoredAudio]);

  const toggleReduceMotion = useCallback(() => {
    setStoredReducedMotion(reduceMotion ? "off" : "on");
  }, [reduceMotion, setStoredReducedMotion]);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const ingest = useCallback((s: Snapshot) => {
    const serverNow = new Date(s.serverNow).getTime();
    if (serverNow < lastServerNow.current) return;
    lastServerNow.current = serverNow;
    offsetRef.current = serverNow - Date.now();
    const arrivals = Math.max(0, s.state.nextCustomerId - lastCustomerCursor.current);
    if (arrivals > 0) {
      lastCustomerCursor.current = s.state.nextCustomerId;
      gameAudio.playEntry(arrivals);
    }
    const fresh = s.ledger.filter((l) => l.id > lastLedgerId.current).sort((a, b) => a.id - b.id);
    if (fresh.length) {
      lastLedgerId.current = fresh[fresh.length - 1].id;
      const sales = fresh.filter((l) => l.kind === "sale").length;
      if (sales > 0) gameAudio.playCheckout(sales);
      const created = fresh.map(popupFor).filter((p): p is Popup => p !== null).slice(-4);
      if (created.length) {
        setPopups((prev) => [...prev, ...created].slice(-8));
        setTimeout(() => setPopups((prev) => prev.filter((p) => !created.some((c) => c.id === p.id))), 1700);
      }
    }
    setSnap(s);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      if (busyRef.current) return;
      try {
        const res = await fetch(`/api/sessions/${initial.id}/tick`, { method: "POST" });
        if (res.ok && !cancelled) ingest((await res.json()) as Snapshot);
      } catch {
        /* network hiccup — try again next tick */
      }
    };
    const iv = setInterval(poll, TICK_MS);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [initial.id, ingest]);

  const pushEffect = useCallback((effect: Effect) => {
    setToasts((t) => [effect, ...t].slice(0, 3));
    setLog((l) => [effect, ...l].slice(0, 12));
    setTimeout(() => setToasts((t) => t.filter((e) => e.id !== effect.id)), 6500);
  }, []);

  const act = useCallback(
    async (type: ActionType, extra?: Partial<ActionRequest>): Promise<Effect | null> => {
      if (busyRef.current) return null;
      const required = ROLE_FOR_ACTION[type];
      let useRole = roleRef.current;
      if (required && required !== useRole) {
        setRole(required);
        useRole = required;
      }
      busyRef.current = true;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/sessions/${initial.id}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, role: useRole, playerName: nameRef.current, ...extra }),
        });
        const data = (await res.json()) as { snapshot?: Snapshot; effect?: Effect; error?: string };
        if (!res.ok || !data.snapshot || !data.effect) {
          setError(data.error ?? "Action failed.");
          setTimeout(() => setError(null), 4000);
          return null;
        }
        ingest(data.snapshot);
        pushEffect(data.effect);
        return data.effect;
      } catch {
        setError("Network error — please try again.");
        return null;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [initial.id, ingest, pushEffect, setRole],
  );

  const replayScenario = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeName: initial.storeName, scenarioKey: initial.scenario.key }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error || "Could not start a replay.");
      router.push(`/play/${data.id}`);
    } catch {
      setError("Could not start a replay — please try again.");
      setTimeout(() => setError(null), 4000);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [initial.scenario.key, initial.storeName, router]);

  const sendChat = useCallback(
    async (message: string) => {
      const res = await fetch(`/api/sessions/${initial.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: roleRef.current, author: nameRef.current, message }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { message: ChatDTO };
      setSnap((s) => (s.chat.some((m) => m.id === data.message.id) ? s : { ...s, chat: [...s.chat, data.message].slice(-60) }));
    },
    [initial.id],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.code === "Space" && !e.repeat) {
        // Space is the global "serve next customer" key (also prevents re-clicking a focused button).
        e.preventDefault();
        void act("checkout");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act]);

  const queued = snap.state.customers.filter((c) => c.state === "queued").length;
  const impatientQueued = snap.state.customers.filter((c) => c.state === "queued" && c.patience <= 30).length;
  const totalStock = Object.values(snap.state.stock).reduce((a, b) => a + b, 0);
  const stockLevel = (totalStock / (snap.capacityPerProduct * PRODUCTS.length)) * 100;
  const lowStockCount = PRODUCTS.filter((p) => snap.state.stock[p.id] <= 5).length;
  const emptyStockCount = PRODUCTS.filter((p) => snap.state.stock[p.id] === 0).length;
  const stockAttention = stockLevel < 20 || lowStockCount > 0;
  const stockSevere = stockLevel < 20 || emptyStockCount > 0;
  const stockAlertLabel = stockAttention
    ? lowStockCount > 0
      ? `Stock needs attention — ${lowStockCount} product(s) at 5 units or fewer`
      : "Stock level is critically low — restock soon"
    : undefined;
  const lastReceipt = snap.receipts[0];
  const lastSummary = snap.state.history[snap.state.history.length - 1];

  function closeStore() {
    if (snap.status !== "open" || snap.closing) return;
    void act("close_store");
  }

  function endDay() {
    if (snap.status !== "open" || !snap.closing) return;
    if (snap.state.customers.length > 0 && !window.confirm(`There are still ${snap.state.customers.length} customer(s) inside. End the day now and take the unserved-customer penalty?`)) return;
    void act("end_day");
  }

  const panelProps = { snap, busy, act, sendChat };
  const settingsControl = (
    <button
      type="button"
      onClick={() => setSettingsOpen(true)}
      className="hud-settings-button grid h-[31px] w-[31px] shrink-0 place-items-center rounded-lg bg-white/10 text-sm text-slate-200 ring-1 ring-white/10 transition hover:bg-white/20"
      aria-label="Open game settings"
      aria-expanded={settingsOpen}
      title="Game settings"
    >
      ⚙️
    </button>
  );

  return (
    <div className={`game-shell mx-auto max-w-[1600px] space-y-3 p-2 sm:p-3 ${reduceMotion ? "reduce-motion" : ""}`}>
      <Hud snap={snap} headerControl={settingsControl} />

      <div className="game-layout grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="min-w-0 space-y-3">
          <div className="game-scene-panel panel relative overflow-hidden bg-gradient-to-b from-navy-800 to-navy-950 p-1">
            {/* Toasts */}
            {toasts.length > 0 && (
              <div className="game-toast-stack pointer-events-none absolute top-2 right-2 z-20 flex w-[min(300px,calc(100%-1rem))] flex-col gap-2 sm:top-3 sm:right-3">
                {toasts.map((e) => (
                  <div key={e.id} className="toast game-toast rounded-xl border border-gold-400/40 bg-navy-950/90 p-3 shadow-xl backdrop-blur">
                    <p className="toast-title text-xs font-black text-white">{e.title}</p>
                    <p className="toast-detail mt-0.5 text-[11px] text-slate-300">{e.detail}</p>
                    {e.forecast && <p className="toast-forecast mt-0.5 text-[11px] text-gold-200">↳ {e.forecast}</p>}
                    <div className="toast-deltas mt-1.5">
                      <DeltaChips effect={e} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <StoreScene snap={snap} popups={popups} onCounterClick={() => void act("checkout")} />

            <div className="mobile-action-rail" aria-label="Quick game actions">
              <RailButton
                icon="🧾"
                label={queued > 0 ? `Serve ${queued}` : "Serve"}
                tone={impatientQueued > 0 ? "red" : queued >= 4 ? "orange" : "gold"}
                pulse={impatientQueued > 0 || queued >= 4}
                badge={impatientQueued > 0 ? impatientQueued : undefined}
                title={impatientQueued > 0 ? `${impatientQueued} customer(s) losing patience — serve now` : undefined}
                onClick={() => void act("checkout")}
                disabled={busy || snap.status !== "open" || queued === 0}
              />
              <RailButton
                icon="🛒"
                label="Stock"
                tone={stockSevere ? "red" : stockAttention ? "orange" : "blue"}
                pulse={stockSevere}
                badge={stockAttention ? "!" : undefined}
                title={stockAlertLabel}
                onClick={() => setRole("buyer")}
              />
              <RailButton icon="🏷️" label="Price" tone="orange" onClick={() => setRole("seller")} />
              <RailButton
                icon="👩‍💼"
                label="Staff"
                tone="green"
                onClick={() => void act("hire_staff")}
                disabled={busy || snap.staff >= 3 || snap.cash < STAFF_WAGE || snap.status === "finished"}
              />
              {snap.status === "open" && (
                <RailButton
                  icon={snap.closing ? "🌙" : "🔒"}
                  label={snap.closing ? "End" : "Close"}
                  tone={snap.closing ? "red" : "ghost"}
                  onClick={snap.closing ? endDay : closeStore}
                  disabled={busy}
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-white/10 px-2 py-2 text-[10px] text-slate-200 sm:hidden">
              <p>
                Rating: <span className="font-bold text-gold-300">{stars(snap.satisfaction)}</span>
              </p>
              <p>
                Stock: <span className={`font-bold ${stockLevel < 20 ? "text-rose-300" : "text-emerald-300"}`}>{pct(stockLevel)}</span>
              </p>
              <p>
                Customers: <span className="font-bold text-white">{snap.state.customers.length}</span> ({queued} in line)
              </p>
              <p>
                Day {snap.day} · staff {snap.staff} · aisles {snap.aisles}
              </p>
            </div>

            {/* Store stats */}
            <div className="store-stats-overlay absolute bottom-3 left-3 hidden rounded-xl border border-white/10 bg-navy-950/85 px-3 py-2 text-[11px] text-slate-200 shadow-lg backdrop-blur sm:block">
              <p>
                Store rating: <span className="font-bold text-gold-300">{stars(snap.satisfaction)}</span> <span className="text-slate-400">({pct(snap.satisfaction)})</span>
              </p>
              <p>
                Stock level: <span className={`font-bold ${stockLevel < 20 ? "text-rose-300" : "text-emerald-300"}`}>{pct(stockLevel)}</span>
              </p>
              <p>
                Active customers: <span className="font-bold text-white">{snap.state.customers.length}</span>{" "}
                <span className="text-slate-400">({queued} in line)</span>
              </p>
              <p>
                Day {snap.day} · staff {snap.staff} · aisles {snap.aisles}
              </p>
            </div>

            {/* Impact feed */}
            <div className="impact-feed absolute top-3 left-3 hidden w-[min(280px,60%)] sm:block">
              <button type="button" onClick={() => setFeedOpen((o) => !o)} className="mb-1 rounded-lg border border-white/10 bg-navy-950/85 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-gold-300 backdrop-blur">
                ⚡ Decision impact {feedOpen ? "▾" : "▸"}
              </button>
              {feedOpen && (
                <div className="space-y-1">
                  {log.length === 0 && (
                    <p className="rounded-lg bg-navy-950/80 px-2 py-1.5 text-[10px] text-slate-300 backdrop-blur">
                      Every action shows its effect on cash, expenses, profit and satisfaction here — risk-free.
                    </p>
                  )}
                  {log.slice(0, 3).map((e) => (
                    <div key={e.id} className="fade-in rounded-lg border border-white/10 bg-navy-950/85 px-2 py-1.5 backdrop-blur">
                      <p className="truncate text-[11px] font-bold text-white">
                        <span style={{ color: e.role === "system" ? "#94a3b8" : ROLE_META[e.role].color }}>{e.role === "system" ? "Team" : ROLE_META[e.role].label}</span> · {e.title}
                      </p>
                      <DeltaChips effect={e} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Latest receipt */}
            {lastReceipt && (
              <div className="latest-receipt absolute right-3 bottom-3 hidden w-44 rotate-1 rounded bg-white p-2 text-[10px] text-slate-900 shadow-xl sm:block" style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                <p className="text-center text-[11px] font-black tracking-widest">RECEIPT</p>
                <p className="text-center text-slate-500">{lastReceipt.receiptNo}</p>
                <p className="mt-1">Customer: {lastReceipt.customerName}</p>
                <ul className="mt-1 border-t border-dashed border-slate-300 pt-1">
                  {lastReceipt.items.map((it) => (
                    <li key={it.productId} className="flex justify-between">
                      <span className="truncate">
                        {it.qty}x {it.name.split(" ")[0]} @ {peso(it.unitPrice)}
                      </span>
                      <span>{peso(it.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 flex justify-between border-t border-dashed border-slate-300 pt-1 font-black">
                  <span>Total:</span>
                  <span>{peso(lastReceipt.total)}</span>
                </p>
                <p className="flex justify-between text-emerald-700">
                  <span>Profit:</span>
                  <span>{peso(lastReceipt.profit, true)}</span>
                </p>
              </div>
            )}

            {/* Banners */}
            {snap.status === "prep" && (
              <div className="prep-banner relative z-10 mx-auto mt-2 w-[calc(100%-0.5rem)] rounded-xl border border-gold-400/50 bg-navy-950/90 px-3 py-2 text-center shadow-lg backdrop-blur sm:absolute sm:top-3 sm:left-1/2 sm:mx-0 sm:mt-0 sm:w-[min(520px,90%)] sm:-translate-x-1/2 sm:px-4">
                <p className="text-xs font-black uppercase tracking-wider text-gold-300">🛠 Prep time — the doors are still closed</p>
                <p className="mt-0.5 text-[11px] text-slate-200">
                  Buyer: stock the shelves · Seller: set prices · Cashier: consider staff. Then open the store — your team decides when to close it.
                </p>
                <button type="button" className="btn btn-gold mt-2 px-4 py-1.5 text-xs" onClick={() => void act("start_day")} disabled={busy}>
                  🔔 Open the store (Day 1)
                </button>
              </div>
            )}
            {snap.status === "summary" && reviewedDay === snap.day && (
              <div className="prep-banner relative z-10 mx-auto mt-2 w-[calc(100%-0.5rem)] rounded-xl border border-gold-400/50 bg-navy-950/90 px-3 py-2 text-center shadow-lg backdrop-blur sm:absolute sm:top-3 sm:left-1/2 sm:mx-0 sm:mt-0 sm:w-[min(520px,90%)] sm:-translate-x-1/2 sm:px-4">
                <p className="text-xs font-black uppercase tracking-wider text-gold-300">🌙 Day {snap.day} closed — preparing for Day {snap.day + 1}</p>
                <p className="mt-0.5 text-[11px] text-slate-200">Restock, reprice and adjust staff now. Customers only arrive once the doors open.</p>
                <div className="mt-2 flex justify-center gap-2">
                  <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => setReviewedDay(null)}>
                    View report
                  </button>
                  <button type="button" className="btn btn-gold px-4 py-1.5 text-xs" onClick={() => void act("start_day")} disabled={busy}>
                    ☀️ Open Day {snap.day + 1}
                  </button>
                </div>
              </div>
            )}
            {snap.status === "open" && snap.closing && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-xl border border-rose-400/50 bg-rose-600/90 px-4 py-1.5 text-center text-xs font-bold text-white shadow-lg">
                Doors closed — serve the remaining {snap.state.customers.length} customer(s), then end the day.
              </div>
            )}
            {error && (
              <div className="toast absolute top-12 left-1/2 -translate-x-1/2 rounded-xl border border-rose-400/50 bg-rose-500/90 px-4 py-2 text-xs font-bold text-white shadow-lg">
                {error}
              </div>
            )}

          </div>

          {/* Action bar */}
          <div className="game-action-bar panel grid grid-cols-2 items-stretch gap-2 p-2 sm:flex sm:flex-wrap sm:items-center">
            <button type="button" className="btn btn-blue w-full sm:w-auto" onClick={() => focusRolePanel("buyer")}>
              🛒 Restock
            </button>
            <button type="button" className="btn btn-orange w-full sm:w-auto" onClick={() => focusRolePanel("seller")}>
              🏷️ Set price ({STRATEGY_LABEL[snap.pricingStrategy]})
            </button>
            <button type="button" className="btn btn-green w-full sm:w-auto" onClick={() => focusRolePanel("buyer")} disabled={snap.aisles >= 3 || snap.cash < AISLE_COST || snap.status === "finished"}>
              🏗️ Expand aisles ({peso(AISLE_COST)})
            </button>
            <button type="button" className="btn btn-green w-full sm:w-auto" onClick={() => void act("hire_staff")} disabled={busy || snap.staff >= 3 || snap.cash < STAFF_WAGE || snap.status === "finished"}>
              👩‍💼 Hire staff ({peso(STAFF_WAGE)})
            </button>
            <button type="button" className={`btn btn-gold col-span-2 w-full px-4 py-2.5 sm:col-span-1 sm:ml-auto sm:w-auto ${queued >= 4 ? "pulse-ring" : ""}`} onClick={() => void act("checkout")} disabled={busy || snap.status !== "open" || queued === 0}>
              🧾 Checkout &amp; issue receipt {queued > 0 && `(${queued})`}
            </button>
            {snap.status === "prep" || snap.status === "summary" ? (
              <button type="button" className="btn btn-gold col-span-2 w-full sm:col-span-1 sm:w-auto" onClick={() => void act("start_day")} disabled={busy}>
                {snap.status === "prep" ? "🔔 Open store" : `☀️ Open Day ${snap.day + 1}`}
              </button>
            ) : (
              <button
                type="button"
                className={`btn col-span-2 w-full sm:col-span-1 sm:w-auto ${snap.closing ? "btn-red" : "btn-ghost"}`}
                onClick={snap.closing ? endDay : closeStore}
                disabled={busy || snap.status !== "open"}
              >
                {snap.closing ? "🌙 End day" : "🔒 Close store"}
              </button>
            )}
          </div>
        </section>

        <aside id="game-role-panel" className="game-sidebar panel scrollbar-thin min-w-0 space-y-4 p-3 lg:sticky lg:top-3 lg:max-h-[calc(100vh-1.5rem)] lg:overflow-y-auto">
          <div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1">
              {(["buyer", "seller", "cashier"] as Role[]).map((r) => {
                const meta = ROLE_META[r];
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    aria-label={`Switch to ${meta.label}`}
                    className={`role-tab truncate rounded-lg px-1 py-1.5 text-[10px] font-black uppercase tracking-wider transition sm:px-2 sm:text-xs ${active ? "text-navy-950" : "text-slate-300 hover:bg-white/10"}`}
                    style={active ? { background: meta.color } : undefined}
                  >
                    <span aria-hidden>{meta.emoji}</span> <span className="role-tab-label">{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="role-sidebar-meta mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 flex-1 text-xs">
                <span className="role-active-label text-slate-400">Active role: </span>
                <span className="font-black" style={{ color: ROLE_META[role].color }}>
                  {ROLE_META[role].label}
                </span>
                <span className="role-tagline block text-[10px] text-slate-400">{ROLE_META[role].tagline}</span>
              </p>
              <label className="player-name-label flex items-center gap-1 text-[10px] text-slate-400">
                You:
                <input className="player-name-input input w-24 min-w-20 py-1 text-[11px]" value={name} onChange={(e) => updateName(e.target.value)} aria-label="Your name" />
              </label>
            </div>
          </div>

          {role === "buyer" && <BuyerPanel {...panelProps} />}
          {role === "seller" && <SellerPanel {...panelProps} />}
          {role === "cashier" && <CashierPanel {...panelProps} />}

          <SidebarCollapsible id="reports-and-chat" icon="📊" title="Reports & team chat">
            <div className="space-y-4">
              <FinancialReport snap={snap} />
              <ChatBox messages={snap.chat} role={role} playerName={name} onSend={sendChat} />
            </div>
          </SidebarCollapsible>
        </aside>
      </div>

      {settingsOpen && (
        <GameSettingsModal
          joinCode={snap.joinCode}
          audioEnabled={audioEnabled}
          reduceMotion={reduceMotion}
          onToggleAudio={toggleAudio}
          onToggleReduceMotion={toggleReduceMotion}
          onClose={closeSettings}
        />
      )}
      {snap.status === "summary" && lastSummary && reviewedDay !== snap.day && (
        <DaySummaryModal summary={lastSummary} snap={snap} busy={busy} onStartDay={() => void act("start_day")} onDismiss={() => setReviewedDay(snap.day)} />
      )}
      {snap.status === "finished" && snap.state.result && <ResultsModal result={snap.state.result} snap={snap} scenarioTitle={snap.scenario.title} busy={busy} onReplay={() => void replayScenario()} />}
    </div>
  );
}
