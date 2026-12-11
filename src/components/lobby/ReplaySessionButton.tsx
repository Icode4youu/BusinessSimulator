"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ReplaySessionButton({ storeName, scenarioKey }: { storeName: string; scenarioKey: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function replay() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeName, scenarioKey }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "Could not start the replay.");
      router.push(`/play/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the replay.");
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        className="btn btn-gold px-3 py-1.5 text-xs"
        onClick={replay}
        disabled={busy}
        title="Start a fresh copy of this finished run with a new Day 1 timer"
      >
        {busy ? "Starting…" : "↻ Replay"}
      </button>
      {error && <span className="max-w-36 text-right text-[10px] leading-tight text-rose-300">{error}</span>}
    </span>
  );
}
