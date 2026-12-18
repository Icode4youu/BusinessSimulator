"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { peso, pct, stars } from "@/lib/game/format";
import type { Snapshot } from "@/lib/game/types";

export default function Hud({ snap, headerControl }: { snap: Snapshot; headerControl?: ReactNode }) {
  const netProfit = snap.totalRevenue - snap.totalCogs - snap.totalOpex;
  const goal = snap.scenario.goal;
  const goalPct = Math.max(0, Math.min(100, (snap.cash / goal.targetCash) * 100));
  const statusLabel =
    snap.status === "open"
      ? snap.closing
        ? "CLOSING"
        : "OPEN"
      : snap.status === "prep"
        ? "PREP TIME"
        : snap.status === "summary"
          ? "DAY OVER"
          : "FINISHED";
  const statusClass = snap.status === "open" ? (snap.closing ? "text-rose-200" : "text-emerald-200") : "text-white";

  return (
    <header className="game-hud grid gap-2 sm:gap-3 md:grid-cols-2 lg:grid-cols-[minmax(240px,1fr)_minmax(320px,1.4fr)_minmax(260px,1fr)]">
      <div className="hud-store-panel panel flex min-w-0 items-center gap-3 px-3 py-2.5 sm:px-4 sm:py-3">
        <Link href="/" className="hud-home-link grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-orange-500 text-2xl shadow" title="Back to lobby">
          🏪
        </Link>
        <div className="min-w-0">
          <p className="hud-store-line truncate text-sm font-black uppercase leading-tight tracking-wide text-white" title={`MinSiBiz · ${snap.storeName}`}>
            <span className="hud-brand">MinSiBiz</span>
            <span className="hud-name-separator ml-1 text-gold-300">·</span>
            <span className="hud-store-name ml-1 text-gold-300">{snap.storeName}</span>
          </p>
          <p className="truncate text-[11px] text-slate-300" title={`${snap.scenario.title} · Co-op code ${snap.joinCode}`}>
            <span className="hud-scenario">
              {snap.scenario.emoji} {snap.scenario.title} ·{" "}
            </span>
            <span className="hud-code-label">Co-op code</span>
            <span className="hud-code-label-compact">Code</span>{" "}
            <span className="hud-join-code rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-gold-200">{snap.joinCode}</span>
          </p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {headerControl}
          <Link
            href="/"
            className="hud-quit-link shrink-0 rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-200 ring-1 ring-white/10 transition hover:bg-white/20"
            aria-label="Quit to lobby"
            title="Quit to lobby — your session is saved"
          >
            Quit
          </Link>
        </div>
      </div>

      <div className="panel flex min-w-0 flex-col items-center justify-center gap-1 px-3 py-2 text-center sm:px-4 md:col-span-2 lg:col-span-1">
        <p className="hud-timer-label text-xs font-black uppercase tracking-[0.2em] text-slate-300">
          Store status: <span className={`font-mono text-base ${statusClass}`}>{statusLabel}</span>
        </p>
        <p className="hud-market w-full max-w-xl rounded-lg bg-gold-400/15 px-3 py-1 text-[11px] leading-snug font-bold uppercase tracking-wider break-words text-gold-200 ring-1 ring-gold-400/40">
          Market event: {snap.state.event.emoji} {snap.state.event.title} — {snap.state.event.description}
        </p>
        <div className="flex w-full max-w-md items-center gap-2 text-[11px] text-slate-300">
          <span className="whitespace-nowrap font-bold uppercase tracking-wider">Goal {peso(goal.targetCash)}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/40">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-all" style={{ width: `${goalPct}%` }} />
          </div>
          <span className="font-mono">{pct(goalPct)}</span>
          <span className="hidden whitespace-nowrap sm:inline">· ≥{goal.minSatisfaction}% happy</span>
        </div>
      </div>

      <div className="panel flex min-w-0 items-center gap-3 px-3 py-2 sm:px-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-4 border-gold-300 bg-navy-900 text-lg shadow-inner sm:h-12 sm:w-12 sm:text-xl">🕒</div>
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-black uppercase tracking-wide text-white">
            Day {snap.day}
            <span className="text-slate-400"> / {snap.scenario.days}</span>
            <span className="hud-secondary ml-2 text-xs font-bold text-gold-300">{snap.state.event.title}</span>
          </p>
          <div className="mt-0.5 grid grid-cols-2 gap-x-3 text-xs">
            <p className="text-slate-300">
              Cash: <span className="font-black text-emerald-300">{peso(snap.cash)}</span>
            </p>
            <p className="hud-secondary text-slate-300">
              Net profit:{" "}
              <span className={`font-black ${netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{peso(netProfit, true)}</span>
            </p>
            <p className="text-slate-300">
              Rating: <span className="font-bold text-gold-300">{stars(snap.satisfaction)}</span>
            </p>
            <p className="hud-secondary text-slate-300">
              Happy: <span className="font-bold text-white">{pct(snap.satisfaction)}</span>
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
