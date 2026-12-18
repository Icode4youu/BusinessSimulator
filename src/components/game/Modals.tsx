"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { peso } from "@/lib/game/format";
import type { DaySummary, GameResult, Snapshot } from "@/lib/game/types";

function Row({ label, value, tone }: { label: string; value: string; tone?: "pos" | "neg" | "muted" }) {
  const cls = tone === "pos" ? "text-emerald-300" : tone === "neg" ? "text-rose-300" : tone === "muted" ? "text-slate-400" : "text-white";
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-slate-300">{label}</span>
      <span className={`font-bold ${cls}`}>{value}</span>
    </div>
  );
}

function ToggleRow({ label, description, enabled, onToggle }: { label: string; description: string; enabled: boolean; onToggle: () => void }) {
  return (
    <div className="settings-toggle-row flex items-center justify-between gap-3 rounded-xl bg-black/25 p-3">
      <div className="min-w-0">
        <p className="text-sm font-black text-white">{label}</p>
        <p className="settings-toggle-description mt-0.5 text-xs leading-snug text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={label}
        onClick={onToggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${enabled ? "bg-emerald-500" : "bg-slate-600"}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-6" : "left-1"}`} />
      </button>
    </div>
  );
}

export function GameSettingsModal({
  joinCode,
  audioEnabled,
  reduceMotion,
  onToggleAudio,
  onToggleReduceMotion,
  onClose,
}: {
  joinCode: string;
  audioEnabled: boolean;
  reduceMotion: boolean;
  onToggleAudio: () => void;
  onToggleReduceMotion: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLInputElement | null>(null);
  const copyTimeout = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(
    () => () => {
      if (copyTimeout.current !== null) window.clearTimeout(copyTimeout.current);
    },
    [],
  );

  const copyCode = async () => {
    codeRef.current?.focus();
    codeRef.current?.select();
    let ok = false;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(joinCode);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
    }
    setCopied(ok);
    if (copyTimeout.current !== null) window.clearTimeout(copyTimeout.current);
    copyTimeout.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-navy-950/80 p-3 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div className="game-settings-modal panel fade-in max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto p-4 sm:p-5" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="panel-title">⚙️ Game settings</p>
            <h2 className="mt-1 text-xl font-black text-white">Comfort & sharing</h2>
            <p className="settings-modal-subtitle mt-0.5 text-xs text-slate-400">Saved on this device for your next visit.</p>
          </div>
          <button type="button" className="btn btn-ghost px-2.5 py-1.5 text-xs" onClick={onClose} aria-label="Close settings">
            ✕
          </button>
        </div>

        <div className="settings-toggle-grid mt-4 space-y-2.5">
          <ToggleRow label="Sound & music" description="Customer entry bell, checkout cash register, and relaxing store ambience." enabled={audioEnabled} onToggle={onToggleAudio} />
          <ToggleRow label="Reduce motion" description="Limit bouncing, pulsing, floating text, and other non-essential animations." enabled={reduceMotion} onToggle={onToggleReduceMotion} />
        </div>

        <div className="settings-code-panel mt-4 rounded-xl bg-black/25 p-3">
          <p className="text-sm font-black text-white">Co-op invite code</p>
          <p className="mt-0.5 text-xs text-slate-400">Share this code so teammates can join the same store.</p>
          <div className="mt-2 flex gap-2">
            <input ref={codeRef} readOnly value={joinCode} className="input flex-1 py-1.5 text-center font-mono text-sm font-black tracking-[0.25em] text-gold-200" aria-label="Co-op invite code" />
            <button type="button" className="btn btn-blue px-3 py-1.5 text-xs" onClick={() => void copyCode()}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <div className="settings-quick-controls mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs leading-relaxed text-slate-300">
          <p className="font-black uppercase tracking-wider text-gold-300">Quick controls</p>
          <p className="mt-1">Mobile: use the Serve rail button or tap the checkout counter.</p>
          <p>Desktop: press Space to check out the next customer.</p>
        </div>
      </div>
    </div>
  );
}

export function DaySummaryModal({
  summary,
  snap,
  busy,
  onStartDay,
  onDismiss,
}: {
  summary: DaySummary;
  snap: Snapshot;
  busy: boolean;
  onStartDay: () => void;
  onDismiss: () => void;
}) {
  const satDelta = summary.satisfactionEnd - summary.satisfactionStart;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-navy-950/80 p-3 backdrop-blur-sm sm:p-4">
      <div className="panel fade-in max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto p-4 sm:p-6">
        <p className="panel-title">End of day report</p>
        <h2 className="mt-1 text-2xl font-black text-white">
          Day {summary.day} — {summary.eventTitle}
        </h2>
        <p className="text-sm text-slate-300">Here is exactly how today&apos;s decisions moved the numbers.</p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-black/25 p-4">
            <p className="panel-title">Profit & loss</p>
            <div className="mt-1 divide-y divide-white/5">
              <Row label="Revenue" value={peso(summary.revenue)} tone="pos" />
              <Row label="− Cost of goods sold" value={peso(summary.cogs)} tone="neg" />
              <Row label="− Operating costs" value={peso(summary.opex)} tone="neg" />
              <Row label="   rent" value={peso(summary.rent)} tone="muted" />
              {summary.spoilageCost > 0 && <Row label={`   spoilage (${summary.spoilageUnits} units)`} value={peso(summary.spoilageCost)} tone="muted" />}
              <Row label="= Net profit" value={peso(summary.netProfit, true)} tone={summary.netProfit >= 0 ? "pos" : "neg"} />
              <Row label="Cash on hand" value={peso(summary.cashEnd)} />
            </div>
          </div>
          <div className="rounded-xl bg-black/25 p-4">
            <p className="panel-title">Customers</p>
            <div className="mt-1 divide-y divide-white/5">
              <Row label="Walked in" value={String(summary.arrivals)} />
              <Row label="Served (receipts)" value={String(summary.served)} tone="pos" />
              <Row label="Walked out" value={String(summary.walkouts)} tone={summary.walkouts > 0 ? "neg" : undefined} />
              <Row label="Items out of stock" value={String(summary.missedItems)} tone={summary.missedItems > 0 ? "neg" : undefined} />
              <Row label="Units sold" value={String(summary.unitsSold)} />
              <Row label="Satisfaction" value={`${summary.satisfactionStart}% → ${summary.satisfactionEnd}% (${satDelta >= 0 ? "+" : ""}${satDelta})`} tone={satDelta >= 0 ? "pos" : "neg"} />
            </div>
          </div>
        </div>

        {summary.tips.length > 0 && (
          <div className="mt-4 rounded-xl border border-gold-400/30 bg-gold-400/10 p-4">
            <p className="panel-title">Cause → effect coaching</p>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-100">
              {summary.tips.map((t) => (
                <li key={t} className="flex gap-2">
                  <span className="text-gold-300">💡</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Goal: {peso(snap.scenario.goal.targetCash)} cash by the end of Day {snap.scenario.days}. You have {peso(snap.cash)}. Restock and reprice before opening.
          </p>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
            <button type="button" className="btn btn-ghost w-full px-4 py-2.5 text-sm sm:w-auto" onClick={onDismiss}>
              🛠 Prepare first (restock &amp; reprice)
            </button>
            <button type="button" className="btn btn-gold w-full px-5 py-2.5 text-sm sm:w-auto" onClick={onStartDay} disabled={busy}>
              ☀️ Open Day {snap.day + 1}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResultsModal({
  result,
  snap,
  scenarioTitle,
  busy,
  onReplay,
}: {
  result: GameResult;
  snap: Snapshot;
  scenarioTitle: string;
  busy: boolean;
  onReplay: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-navy-950/85 p-3 backdrop-blur-sm sm:p-4">
      <div className="panel fade-in max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto p-4 text-center sm:p-6">
        <div className="text-5xl">{result.success ? "🏆" : "📉"}</div>
        <p className="panel-title mt-2">Simulation complete · {scenarioTitle}</p>
        <h2 className="mt-1 text-3xl font-black text-white">{result.success ? "Scenario cleared!" : "Not this time"}</h2>
        <p className="mt-1 text-slate-300">{result.headline}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
          <div className="rounded-xl bg-black/25 p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Final cash</p>
            <p className={`text-lg font-black ${result.finalCash >= result.targetCash ? "text-emerald-300" : "text-rose-300"}`}>{peso(result.finalCash)}</p>
            <p className="text-[10px] text-slate-500">target {peso(result.targetCash)}</p>
          </div>
          <div className="rounded-xl bg-black/25 p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Net profit</p>
            <p className={`text-lg font-black ${result.netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{peso(result.netProfit, true)}</p>
            <p className="text-[10px] text-slate-500">on {peso(snap.initialCapital)} capital</p>
          </div>
          <div className="rounded-xl bg-black/25 p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Satisfaction</p>
            <p className={`text-lg font-black ${result.satisfaction >= result.minSatisfaction ? "text-emerald-300" : "text-rose-300"}`}>{result.satisfaction}%</p>
            <p className="text-[10px] text-slate-500">floor {result.minSatisfaction}%</p>
          </div>
          <div className="rounded-xl bg-black/25 p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Score</p>
            <p className="text-lg font-black text-gold-300">{result.score.toLocaleString()}</p>
            <p className="text-[10px] text-slate-500">{result.served} customers served</p>
          </div>
        </div>

        <div className="scrollbar-thin mt-4 overflow-x-auto rounded-xl bg-black/25 text-left text-xs">
          <table className="w-full min-w-[560px]">
            <thead className="text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-3 py-2 text-left">Day</th>
                <th className="px-3 py-2 text-right">Revenue</th>
                <th className="px-3 py-2 text-right">Net</th>
                <th className="px-3 py-2 text-right">Served</th>
                <th className="px-3 py-2 text-right">Walkouts</th>
                <th className="px-3 py-2 text-right">Happy</th>
              </tr>
            </thead>
            <tbody>
              {snap.state.history.map((h) => (
                <tr key={h.day} className="border-t border-white/5 text-slate-200">
                  <td className="px-3 py-1.5">
                    Day {h.day} · {h.eventTitle}
                  </td>
                  <td className="px-3 py-1.5 text-right">{peso(h.revenue)}</td>
                  <td className={`px-3 py-1.5 text-right font-bold ${h.netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{peso(h.netProfit, true)}</td>
                  <td className="px-3 py-1.5 text-right">{h.served}</td>
                  <td className="px-3 py-1.5 text-right">{h.walkouts}</td>
                  <td className="px-3 py-1.5 text-right">{h.satisfactionEnd}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn btn-gold px-5 py-2.5 text-sm" onClick={onReplay} disabled={busy} title="Start a fresh copy of this scenario from Day 1">
            ↻ Replay this scenario
          </button>
          <Link href="/#start" className="btn btn-ghost px-5 py-2.5 text-sm">
            ▶ New scenario
          </Link>
          <Link href="/" className="btn btn-ghost px-5 py-2.5 text-sm">
            View leaderboard
          </Link>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">Replay creates a fresh copy from Day 1. This completed run stays saved on the leaderboard.</p>
      </div>
    </div>
  );
}
