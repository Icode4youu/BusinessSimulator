"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { peso } from "@/lib/game/format";
import type { ScenarioDef, ScenarioKey } from "@/lib/game/types";

export default function NewGameForm({ scenarios }: { scenarios: ScenarioDef[] }) {
  const router = useRouter();
  const [scenarioKey, setScenarioKey] = useState<ScenarioKey>(scenarios[0].key);
  const [storeName, setStoreName] = useState("Blue Mart");
  const [playerName, setPlayerName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = scenarios.find((s) => s.key === scenarioKey) ?? scenarios[0];

  function rememberName() {
    const n = playerName.trim();
    if (n) localStorage.setItem("vsm-name", n.slice(0, 24));
  }

  async function startGame() {
    setBusy(true);
    setError(null);
    try {
      rememberName();
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeName, scenarioKey }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "Could not start the simulation.");
      router.push(`/play/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the simulation.");
      setBusy(false);
    }
  }

  async function joinGame() {
    if (!code.trim()) return;
    setBusy(true);
    setError(null);
    try {
      rememberName();
      const res = await fetch(`/api/sessions?code=${encodeURIComponent(code.trim())}`);
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "No session found with that code.");
      router.push(`/play/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join.");
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <p className="panel-title mb-3">1 · Pick a scenario</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {scenarios.map((s) => {
            const active = s.key === scenarioKey;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setScenarioKey(s.key)}
                className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-gold-400 bg-navy-700/80 shadow-[0_0_0_3px_rgba(251,191,36,0.25)]"
                    : "border-blue-400/20 bg-navy-800/60 hover:border-blue-300/50"
                }`}
              >
                <span
                  className="absolute inset-x-0 top-0 h-1"
                  style={{ background: s.accent }}
                  aria-hidden
                />
                <div className="flex items-start justify-between gap-2">
                  <div className="text-2xl">{s.emoji}</div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      s.difficulty === "Easy"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : s.difficulty === "Medium"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {s.difficulty}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-black text-white">{s.title}</h3>
                <p className="mt-1 text-xs text-slate-300">{s.tagline}</p>
                <dl className="mt-3 grid grid-cols-3 gap-1 text-[11px] text-slate-400">
                  <div>
                    <dt className="uppercase tracking-wider">Capital</dt>
                    <dd className="font-bold text-emerald-300">{peso(s.startingCash)}</dd>
                  </div>
                  <div>
                    <dt className="uppercase tracking-wider">Days</dt>
                    <dd className="font-bold text-white">{s.days}</dd>
                  </div>
                  <div>
                    <dt className="uppercase tracking-wider">Goal</dt>
                    <dd className="font-bold text-gold-300">{peso(s.goal.targetCash)}</dd>
                  </div>
                </dl>
              </button>
            );
          })}
        </div>

        <div className="panel mt-4 p-4 text-sm text-slate-200">
          <p className="font-bold text-white">
            {selected.emoji} {selected.title}
          </p>
          <p className="mt-1 text-slate-300">{selected.description}</p>
          <p className="mt-2 text-xs text-gold-300">
            <span className="font-bold uppercase tracking-wider">Lesson · </span>
            {selected.lesson}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Win condition: finish Day {selected.days} with at least {peso(selected.goal.targetCash)} cash and{" "}
            {selected.goal.minSatisfaction}% customer satisfaction. Days are player-paced — close the store whenever your
            team is ready.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="panel p-4">
          <p className="panel-title mb-3">2 · Name your store</p>
          <label className="mb-1 block text-xs text-slate-400" htmlFor="storeName">
            Store name
          </label>
          <input
            id="storeName"
            className="input"
            value={storeName}
            maxLength={40}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="e.g. Blue Mart"
          />
          <label className="mt-3 mb-1 block text-xs text-slate-400" htmlFor="playerName">
            Your name (shown in the team chat)
          </label>
          <input
            id="playerName"
            className="input"
            value={playerName}
            maxLength={24}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="e.g. Alex"
          />
          <button type="button" className="btn btn-gold mt-4 w-full text-sm" onClick={startGame} disabled={busy}>
            {busy ? "Opening the store…" : "▶ Start simulation"}
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            Solo? You can switch between Buyer, Seller and Cashier any time.
          </p>
        </div>

        <div className="panel p-4">
          <p className="panel-title mb-3">Or · Join a teammate&apos;s store</p>
          <div className="flex gap-2">
            <input
              className="input uppercase tracking-[0.2em]"
              value={code}
              maxLength={6}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="JOIN CODE"
            />
            <button type="button" className="btn btn-blue" onClick={joinGame} disabled={busy || code.length < 4}>
              Join
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            The 6-letter code is shown at the top of any running store. Everyone shares one live store, cash and chat.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">{error}</div>
        )}
      </div>
    </div>
  );
}
