"use client";

import { useEffect, useRef, useState } from "react";
import { ROLE_META } from "@/lib/game/catalog";
import type { ChatDTO, Role } from "@/lib/game/types";

const QUICK: Record<Role, string[]> = {
  buyer: ["Restocking now 🛒", "Budget is tight — hold off on upgrades", "What's selling out fastest?"],
  seller: ["Prices updated 🏷️", "Switching to Standard pricing", "Need stock on the shelves!"],
  cashier: ["Line is getting long — help! 🧾", "All customers served ✅", "Hiring staff for the rush"],
};

function roleColor(role: string): string {
  if (role === "buyer" || role === "seller" || role === "cashier") return ROLE_META[role].color;
  return "#94a3b8";
}

export default function ChatBox({
  messages,
  role,
  playerName,
  onSend,
}: {
  messages: ChatDTO[];
  role: Role;
  playerName: string;
  onSend: (message: string) => Promise<void> | void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function submit(msg: string) {
    const clean = msg.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      await onSend(clean);
      setText("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between">
        <p className="panel-title">Team chatbox</p>
        <span className="text-[10px] text-slate-400">
          you: <span style={{ color: roleColor(role) }}>{ROLE_META[role].label}</span> · {playerName}
        </span>
      </div>
      <div ref={listRef} className="scrollbar-thin mt-2 h-44 space-y-1 overflow-y-auto rounded-lg bg-black/30 p-2 text-[11px]">
        {messages.length === 0 && <p className="text-slate-500">No messages yet. Coordinate who buys, prices and checks out!</p>}
        {messages.map((m) => (
          <p key={m.id} className={`break-words ${m.role === "system" ? "text-slate-400 italic" : "text-slate-200"}`}>
            <span className="font-bold" style={{ color: roleColor(m.role) }}>
              {m.role === "system" ? "System" : `${ROLE_META[m.role as Role]?.label ?? m.role} (${m.author})`}:
            </span>{" "}
            {m.message}
          </p>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {QUICK[role].map((q) => (
          <button key={q} type="button" className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-white/20" onClick={() => submit(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        className="mt-1.5 flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        <input className="input py-1.5 text-xs" value={text} maxLength={280} onChange={(e) => setText(e.target.value)} placeholder={`Message as ${ROLE_META[role].label}…`} />
        <button type="submit" className="btn btn-blue px-3 py-1.5 text-xs" disabled={sending || !text.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
