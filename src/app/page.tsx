import Link from "next/link";
import NewGameForm from "@/components/lobby/NewGameForm";
import ReplaySessionButton from "@/components/lobby/ReplaySessionButton";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import { ROLE_META } from "@/lib/game/catalog";
import { peso, timeAgo } from "@/lib/game/format";
import { SCENARIOS, SCENARIO_BY_KEY, isScenarioKey } from "@/lib/game/scenarios";
import { getLeaderboard, listRecentSessions } from "@/lib/game/service";

export const dynamic = "force-dynamic";

const ROLE_DETAILS: Record<keyof typeof ROLE_META, string[]> = {
  buyer: ["Fill the supplier cart within budget", "Watch capital tied up in inventory", "Expand aisles when demand outgrows shelves"],
  seller: ["Choose Budget / Standard / Premium pricing", "Fine-tune prices per product", "Flag low stock before customers notice"],
  cashier: ["Check out customers before patience runs out", "Issue receipts & track profit per sale", "Hire staff when the line grows"],
};

export default async function HomePage() {
  const [leaderboard, recent] = await Promise.all([getLeaderboard(10), listRecentSessions(8)]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="landing-hero relative overflow-hidden rounded-3xl border border-blue-400/20 shadow-[0_30px_80px_rgba(2,6,23,0.6)]">
        <div
          className="hero-image absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/images/hero-store.jpg)" }}
          aria-hidden
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-900/80 to-navy-900/30" aria-hidden />
        <div className="relative grid gap-8 p-8 sm:p-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="landing-reveal" style={{ animationDelay: "120ms" }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-gold-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300">
              2.5D Business Simulator · Co-op Mode
            </span>
            <h1 className="mt-4 text-4xl font-black leading-[1.02] tracking-tight text-white drop-shadow sm:text-5xl lg:text-6xl">
              MinSiBiz:
              <span className="block bg-gradient-to-r from-gold-300 to-orange-400 bg-clip-text text-transparent">
                Run a Mini-Store, Risk-Free.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-slate-200 sm:text-lg">
              Take on real business scenarios as a team of three roles. Every purchase, price change and checkout shows
              its effect on cash, expenses, profit and customer satisfaction — instantly, with no real money on the line.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#start" className="btn btn-gold px-5 py-3 text-sm">
                ▶ Open your store
              </a>
              <InstallAppButton />
              <a href="#roles" className="btn btn-ghost px-5 py-3 text-sm">
                How roles work
              </a>
            </div>
            <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-slate-300 sm:grid-cols-4">
              {SCENARIOS.map((s) => (
                <li key={s.key} className="flex items-center gap-2">
                  <span>{s.emoji}</span>
                  <span>{s.title}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden lg:block" />
        </div>
      </section>

      <section id="roles" className="landing-reveal mt-10" style={{ animationDelay: "180ms" }}>
        <h2 className="text-xl font-black uppercase tracking-wider text-white">Clear roles, one shared store</h2>
        <p className="mt-1 text-sm text-slate-400">
          Teammates join with a code and coordinate in the built-in chatbox. Playing solo? Switch roles with one click.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {(Object.keys(ROLE_META) as (keyof typeof ROLE_META)[]).map((key) => {
            const meta = ROLE_META[key];
            return (
              <div key={key} className="panel landing-card p-5" style={{ borderColor: `${meta.color}55` }}>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl text-2xl" style={{ background: `${meta.color}22` }}>
                    {meta.emoji}
                  </span>
                  <div>
                    <h3 className="text-lg font-black" style={{ color: meta.color }}>
                      {meta.label}
                    </h3>
                    <p className="text-xs text-slate-400">{meta.tagline}</p>
                  </div>
                </div>
                <ul className="mt-4 space-y-1.5 text-sm text-slate-200">
                  {ROLE_DETAILS[key].map((line) => (
                    <li key={line} className="flex gap-2">
                      <span style={{ color: meta.color }}>▸</span>
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section id="start" className="landing-reveal mt-10 scroll-mt-6" style={{ animationDelay: "240ms" }}>
        <h2 className="text-xl font-black uppercase tracking-wider text-white">Start a simulation</h2>
        <div className="mt-4">
          <NewGameForm scenarios={SCENARIOS} />
        </div>
      </section>

      <section className="landing-reveal mt-10 grid gap-6 lg:grid-cols-2" style={{ animationDelay: "300ms" }}>
        <div className="panel landing-card p-5">
          <h2 className="panel-title">🏆 Leaderboard · best runs</h2>
          {leaderboard.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">No finished runs yet. Complete a scenario to claim the top spot.</p>
          ) : (
            <div className="scrollbar-thin mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="pb-2">#</th>
                    <th className="pb-2">Store</th>
                    <th className="pb-2">Scenario</th>
                    <th className="pb-2 text-right">Net profit</th>
                    <th className="pb-2 text-right">Rating</th>
                    <th className="pb-2 text-right">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((r, i) => (
                    <tr key={r.id} className="border-t border-white/5">
                      <td className="py-2 text-slate-400">{i + 1}</td>
                      <td className="py-2 font-semibold text-white">
                        {r.success ? "✅ " : "❌ "}
                        {r.storeName}
                      </td>
                      <td className="py-2 text-slate-300">
                        {isScenarioKey(r.scenarioKey) ? SCENARIO_BY_KEY[r.scenarioKey].title : r.scenarioKey}
                      </td>
                      <td className={`py-2 text-right font-bold ${r.netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                        {peso(r.netProfit, true)}
                      </td>
                      <td className="py-2 text-right text-slate-200">{r.satisfaction}%</td>
                      <td className="py-2 text-right font-black text-gold-300">{r.score.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel landing-card p-5">
          <h2 className="panel-title">🕒 Recent stores · resume, spectate or replay</h2>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">No stores yet. Yours will appear here.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/5 text-sm">
              {recent.map((s) => (
                <li key={s.id} className="flex flex-col items-start justify-between gap-2 py-2 sm:flex-row sm:items-center sm:gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">
                      {s.storeName}{" "}
                      <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-slate-300">
                        {s.joinCode}
                      </span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {isScenarioKey(s.scenarioKey) ? SCENARIO_BY_KEY[s.scenarioKey].title : s.scenarioKey} · Day {s.day} ·{" "}
                      {s.status === "finished" ? "Finished" : s.status === "summary" ? "Between days" : s.status === "prep" ? "Preparing" : "Trading"} ·{" "}
                      {timeAgo(s.updatedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden text-right text-xs sm:block">
                      <span className="block font-bold text-emerald-300">{peso(s.cash)}</span>
                      <span className="text-slate-400">{s.satisfaction}% happy</span>
                    </span>
                    {s.status === "finished" && <ReplaySessionButton storeName={s.storeName} scenarioKey={s.scenarioKey} />}
                    <Link href={`/play/${s.id}`} className="btn btn-blue px-3 py-1.5 text-xs">
                      {s.status === "finished" ? "View" : "Enter"}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <footer className="mt-10 pb-6 text-center text-xs text-slate-500">
        Risk-free learning sandbox · all pesos are virtual · built with Next.js, Drizzle & PostgreSQL
      </footer>
    </main>
  );
}
