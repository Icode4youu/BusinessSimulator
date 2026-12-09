"use client";

import { memo, useEffect, useMemo, useState, type CSSProperties } from "react";
import { DEFAULT_AISLE_NAMES, PRODUCT_BY_ID } from "@/lib/game/catalog";
import { peso } from "@/lib/game/format";
import type { Customer, ProductId, Snapshot } from "@/lib/game/types";

const TW = 28;
const TH = 14;
const ZH = 30;
const W = 15;
const H = 11;
const WALL_H = 2.4;
const OX = H * TW + 16;
const OY = WALL_H * ZH + 26;
export const VIEW_W = OX + W * TW + 16;
export const VIEW_H = OY + (W + H) * TH + 28;

function iso(x: number, y: number, z = 0): [number, number] {
  return [OX + (x - y) * TW, OY + (x + y) * TH - z * ZH];
}
const pts = (arr: [number, number][]) =>
  arr.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

const faceY = (x: number, y: number, d: number, h: number) => {
  const [ox, oy] = iso(x, y + d, h);
  return `matrix(${TW} ${TH} 0 ${ZH} ${ox} ${oy})`;
};
const faceX = (x: number, y: number, w: number, d: number, h: number) => {
  const [ox, oy] = iso(x + w, y + d, h);
  return `matrix(${TW} ${-TH} 0 ${ZH} ${ox} ${oy})`;
};
const faceTop = (x: number, y: number, h: number) => {
  const [ox, oy] = iso(x, y, h);
  return `matrix(${TW} ${TH} ${-TW} ${TH} ${ox} ${oy})`;
};

interface Fixture {
  id: ProductId;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  kind: "shelf" | "fridge" | "stand";
  front: "x" | "y";
}

const FIXTURES: Fixture[] = [
  {
    id: "drinks",
    x: 0.3,
    y: 1.3,
    w: 1,
    d: 1.6,
    h: 2.1,
    kind: "fridge",
    front: "x",
  },
  {
    id: "dairy",
    x: 0.3,
    y: 3.4,
    w: 1,
    d: 1.6,
    h: 2.1,
    kind: "fridge",
    front: "x",
  },
  {
    id: "produce",
    x: 8.6,
    y: 0.3,
    w: 3.2,
    d: 1.1,
    h: 0.9,
    kind: "stand",
    front: "y",
  },
  {
    id: "snacks",
    x: 3.2,
    y: 2.6,
    w: 2.6,
    d: 1,
    h: 1.55,
    kind: "shelf",
    front: "y",
  },
  {
    id: "pantry",
    x: 6.8,
    y: 2.6,
    w: 2.6,
    d: 1,
    h: 1.55,
    kind: "shelf",
    front: "y",
  },
  {
    id: "bakery",
    x: 3.2,
    y: 5.6,
    w: 2.6,
    d: 1,
    h: 1.55,
    kind: "shelf",
    front: "y",
  },
];
const EXTRA_AISLES = [
  { x: 6.8, y: 5.6, w: 2.6, d: 1, h: 1.55, label: "HOUSEHOLD" },
  { x: 10.6, y: 3.6, w: 2.6, d: 1, h: 1.55, label: "SEASONAL" },
];
const COUNTER = { x: 5.2, y: 8.6, w: 3.4, d: 1, h: 0.95 };
const CASHIER_POS = { x: 7.9, y: 8.15 };
const STAFF_POS = [
  { x: 6.8, y: 8.15 },
  { x: 5.8, y: 8.15 },
  { x: 4.9, y: 8.3 },
];
const VISUAL_FILL_MAX = 40;
const DOOR = { x: 1.2, y: 10.3 };
const queuePos = (i: number) => ({
  x: 8.2 + i * 0.72,
  y: 10.25 + (i % 2) * 0.1,
});

const AVATARS = [
  { shirt: "#f472b6", pants: "#1e3a8a", skin: "#f5d0b5", hair: "#3f2a1d" },
  { shirt: "#60a5fa", pants: "#374151", skin: "#e9b89a", hair: "#111827" },
  { shirt: "#facc15", pants: "#1f2937", skin: "#d9a173", hair: "#4b2e1e" },
  { shirt: "#4ade80", pants: "#0f172a", skin: "#f1c9a5", hair: "#7c2d12" },
  { shirt: "#a78bfa", pants: "#312e81", skin: "#c68642", hair: "#1c1917" },
  { shirt: "#fb923c", pants: "#3f3f46", skin: "#f5d0b5", hair: "#a16207" },
  { shirt: "#f87171", pants: "#1e293b", skin: "#e0ac69", hair: "#292524" },
  { shirt: "#2dd4bf", pants: "#334155", skin: "#8d5524", hair: "#0c0a09" },
];

export interface Popup {
  id: string;
  text: string;
  color: string;
  dx: number;
  at: "counter" | "dock";
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function shopSpot(c: Customer): { x: number; y: number } {
  const first = c.items[0]?.productId ?? "snacks";
  const f = FIXTURES.find((fx) => fx.id === first) ?? FIXTURES[3];
  const jitter = (((c.id * 37) % 5) - 2) * 0.22;
  if (f.front === "y") return { x: f.x + f.w / 2 + jitter, y: f.y + f.d + 0.6 };
  return { x: f.x + f.w + 0.6, y: f.y + f.d / 2 + jitter };
}

function Box({
  x,
  y,
  w,
  d,
  h,
  top,
  left,
  right,
  stroke = "rgba(15,23,42,0.35)",
}: {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  top: string;
  left: string;
  right: string;
  stroke?: string;
}) {
  return (
    <g>
      <polygon
        points={pts([
          iso(x, y + d, 0),
          iso(x + w, y + d, 0),
          iso(x + w, y + d, h),
          iso(x, y + d, h),
        ])}
        fill={left}
        stroke={stroke}
        strokeWidth={0.8}
      />
      <polygon
        points={pts([
          iso(x + w, y, 0),
          iso(x + w, y + d, 0),
          iso(x + w, y + d, h),
          iso(x + w, y, h),
        ])}
        fill={right}
        stroke={stroke}
        strokeWidth={0.8}
      />
      <polygon
        points={pts([
          iso(x, y, h),
          iso(x + w, y, h),
          iso(x + w, y + d, h),
          iso(x, y + d, h),
        ])}
        fill={top}
        stroke={stroke}
        strokeWidth={0.8}
      />
    </g>
  );
}

function FixtureLabel({ f, label, color = "#0f172a" }: { f: Fixture; label: string; color?: string }) {
  const width = f.front === "x" ? f.d : f.w;
  const transform = f.front === "x" ? faceX(f.x, f.y, f.w, f.d, f.h) : faceY(f.x, f.y, f.d, f.h);
  const plateH = f.h < 1.1 ? 0.27 : 0.34;
  const plateY = f.h - plateH - 0.04;
  const fontSize = f.h < 1.1 ? 0.15 : 0.19;
  return (
    <g transform={transform}>
      <rect x={0.06} y={plateY} width={width - 0.12} height={plateH} rx={0.04} fill={color} opacity={0.92} />
      <text
        x={width / 2}
        y={plateY + plateH * 0.68}
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight={900}
        fill="#f8fafc"
        stroke="rgba(15,23,42,0.55)"
        strokeWidth={0.018}
        paintOrder="stroke"
        textLength={width - 0.18}
        lengthAdjust="spacingAndGlyphs"
      >
        {label.slice(0, 18).toUpperCase()}
      </text>
    </g>
  );
}

function ShelfItems({
  f,
  units,
  color,
}: {
  f: Fixture;
  units: number;
  color: string;
}) {
  const rows = 5;
  const slots = 8;
  const rowH = f.h / rows;
  const filled = Math.min(Math.floor(units), slots * rows);
  const rects: React.ReactNode[] = [];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < slots; i++) {
      if (n >= filled) break;
      n++;
      const u = 0.12 + (i * (f.w - 0.24)) / slots;
      const uw = ((f.w - 0.24) / slots) * 0.82;
      const v = r * rowH + rowH * 0.22;
      const ih = rowH * 0.7;
      rects.push(
        <g key={`${r}-${i}`}>
          <rect
            x={u}
            y={v}
            width={uw}
            height={ih}
            rx={0.04}
            fill={i % 2 === 0 ? color : shade(color, -30)}
            stroke="rgba(0,0,0,0.25)"
            strokeWidth={0.015}
          />
          <rect x={u + uw * 0.14} y={v + ih * 0.12} width={uw * 0.72} height={ih * 0.18} rx={0.02} fill="rgba(255,255,255,0.42)" />
          <rect x={u + uw * 0.2} y={v + ih * 0.62} width={uw * 0.6} height={ih * 0.16} rx={0.02} fill="rgba(255,255,255,0.28)" />
        </g>,
      );
    }
  }
  return (
    <g transform={faceY(f.x, f.y, f.d, f.h)}>
      <rect x={0} y={0} width={f.w} height={f.h} fill="#f8fafc" />
      <rect x={0.04} y={0.04} width={f.w - 0.08} height={f.h - 0.08} fill="#e2e8f0" opacity={0.35} />
      <rect x={0} y={0} width={f.w} height={0.12} fill={color} opacity={0.45} />
      {Array.from({ length: rows }, (_, r) => (
        <rect
          key={r}
          x={0}
          y={r * rowH + rowH * 0.92}
          width={f.w}
          height={rowH * 0.08}
          fill="#94a3b8"
        />
      ))}
      {rects}
      <rect
        x={0.05}
        y={f.h - 0.2}
        width={0.5}
        height={0.14}
        rx={0.03}
        fill="#fde047"
        stroke="#a16207"
        strokeWidth={0.02}
      />
    </g>
  );
}

function FridgeDoor({
  f,
  units,
  color,
}: {
  f: Fixture;
  units: number;
  color: string;
}) {
  const rows = 8;
  const slots = 5;
  const rowH = (f.h - 0.3) / rows;
  const filled = Math.min(Math.floor(units), slots * rows);
  const rects: React.ReactNode[] = [];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < slots; i++) {
      if (n >= filled) break;
      n++;
      const u = 0.18 + (i * (f.d - 0.36)) / slots;
      const uw = ((f.d - 0.36) / slots) * 0.7;
      const v = 0.15 + r * rowH + rowH * 0.25;
      const ih = rowH * 0.65;
      rects.push(
        <g key={`${r}-${i}`}>
          <rect
            x={u + uw * 0.12}
            y={v}
            width={uw * 0.76}
            height={ih}
            rx={0.05}
            fill={i % 2 === 0 ? color : shade(color, -40)}
          />
          <rect x={u + uw * 0.3} y={v - 0.025} width={uw * 0.4} height={0.05} rx={0.015} fill={shade(color, -55)} />
          <rect x={u + uw * 0.22} y={v + ih * 0.35} width={uw * 0.56} height={ih * 0.26} rx={0.015} fill="rgba(255,255,255,0.58)" />
        </g>,
      );
    }
  }
  return (
    <g transform={faceX(f.x, f.y, f.w, f.d, f.h)}>
      <rect x={0} y={0} width={f.d} height={f.h} fill="#e2e8f0" />
      <rect
        x={0.08}
        y={0.1}
        width={f.d - 0.16}
        height={f.h - 0.35}
        rx={0.05}
        fill="#475569"
      />
      {rects}
      <rect
        x={0.08}
        y={0.1}
        width={f.d - 0.16}
        height={f.h - 0.35}
        rx={0.05}
        fill="rgba(186,230,253,0.35)"
        stroke="#f8fafc"
        strokeWidth={0.03}
      />
      <rect
        x={f.d - 0.22}
        y={0.5}
        width={0.06}
        height={0.7}
        rx={0.03}
        fill="#f8fafc"
      />
    </g>
  );
}

function ProduceTop({ f, units }: { f: Fixture; units: number }) {
  const colors = [
    "#22c55e",
    "#ef4444",
    "#f97316",
    "#84cc16",
    "#eab308",
    "#16a34a",
  ];
  const cols = 8;
  const rows = 5;
  const total = Math.min(Math.floor(units), cols * rows);
  const dots: React.ReactNode[] = [];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      if (n >= total) break;
      n++;
      const cx = 0.25 + (i * (f.w - 0.5)) / (cols - 1);
      const cy = 0.2 + (r * (f.d - 0.4)) / (rows - 1);
      dots.push(
        <g key={`${r}-${i}`}>
          <ellipse
            cx={cx}
            cy={cy}
            rx={0.13}
            ry={0.1}
            fill={colors[(i + r) % colors.length]}
            stroke="rgba(0,0,0,0.2)"
            strokeWidth={0.02}
          />
          <ellipse cx={cx - 0.035} cy={cy - 0.03} rx={0.035} ry={0.02} fill="rgba(255,255,255,0.35)" />
          <ellipse cx={cx + 0.045} cy={cy - 0.07} rx={0.045} ry={0.018} fill="#166534" />
        </g>,
      );
    }
  }
  return (
    <g transform={faceTop(f.x, f.y, f.h)}>
      <rect
        x={0.05}
        y={0.05}
        width={f.w - 0.1}
        height={f.d - 0.1}
        fill="#78350f"
        rx={0.05}
      />
      <line
        x1={f.w / 2}
        y1={0.05}
        x2={f.w / 2}
        y2={f.d - 0.05}
        stroke="#451a03"
        strokeWidth={0.04}
      />
      {dots}
    </g>
  );
}

function Person({
  x,
  y,
  avatar,
  apron,
  label,
  bubble,
  patience,
  from,
  animate,
  dim,
}: {
  x: number;
  y: number;
  avatar: number;
  apron?: string;
  label?: string;
  bubble?: string;
  patience?: number;
  from?: [number, number];
  animate?: boolean;
  dim?: boolean;
}) {
  const a = AVATARS[avatar % AVATARS.length];
  const [arrived, setArrived] = useState(!from);
  useEffect(() => {
    if (!from) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setArrived(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [from]);
  const [tx, ty] = iso(x, y, 0);
  const [px, py] = arrived || !from ? [tx, ty] : from;
  const style = {
    transform: `translate(${px}px, ${py}px)`,
    opacity: dim ? 0.7 : 1,
  } as CSSProperties;
  const barColor =
    patience === undefined
      ? ""
      : patience > 60
        ? "#4ade80"
        : patience > 30
          ? "#facc15"
          : "#f87171";
  return (
    <g className={animate ? "customer" : undefined} style={style}>
      <g transform="scale(0.9)">
        <ellipse cx={0} cy={0} rx={9} ry={4} fill="rgba(0,0,0,0.28)" />
        <g className="customer-body">
          <rect
            x={-5.5}
            y={-13}
            width={4.5}
            height={11}
            rx={2}
            fill={a.pants}
          />
          <rect x={1} y={-13} width={4.5} height={11} rx={2} fill={a.pants} />
          <rect x={-8} y={-33} width={16} height={22} rx={6} fill={a.shirt} />
          {apron && (
            <rect x={-5} y={-27} width={10} height={15} rx={2} fill={apron} />
          )}
          <rect x={-11} y={-31} width={4} height={12} rx={2} fill={a.shirt} />
          <rect x={7} y={-31} width={4} height={12} rx={2} fill={a.shirt} />
          <circle cx={0} cy={-40} r={8} fill={a.skin} />
          <path
            d="M -8 -41 A 8 8 0 0 1 8 -41 L 8 -39 Q 0 -44 -8 -39 Z"
            fill={a.hair}
          />
          {!apron && (
            <rect
              x={8}
              y={-22}
              width={9}
              height={7}
              rx={1}
              fill="#e11d48"
              stroke="#881337"
              strokeWidth={0.6}
            />
          )}
        </g>
        {patience !== undefined && (
          <g transform="translate(0,-54)">
            <rect x={-13} y={-3} width={26} height={5} rx={2} fill="#0f172a" />
            <rect
              x={-13}
              y={-3}
              width={Math.max(0, (26 * patience) / 100)}
              height={5}
              rx={2}
              fill={barColor}
            />
          </g>
        )}
        {bubble && (
          <g transform="translate(0,-66)">
            <rect
              x={-11}
              y={-11}
              width={22}
              height={20}
              rx={6}
              fill="#fff"
              stroke="rgba(15,23,42,0.3)"
            />
            <path d="M -3 9 L 0 14 L 3 9 Z" fill="#fff" />
            <text y={4} textAnchor="middle" fontSize={12}>
              {bubble}
            </text>
          </g>
        )}
        {label && (
          <g transform="translate(0,-54)">
            <rect
              x={-22}
              y={0}
              width={44}
              height={11}
              rx={5}
              fill="rgba(15,23,42,0.85)"
            />
            <text
              y={8}
              textAnchor="middle"
              fontSize={7}
              fontWeight={800}
              fill="#fde68a"
            >
              {label}
            </text>
          </g>
        )}
      </g>
    </g>
  );
}

function StaticScene() {
  const floor = pts([iso(0, 0), iso(W, 0), iso(W, H), iso(0, H)]);
  const tiles: React.ReactNode[] = [];
  for (let i = 0; i <= W; i++)
    tiles.push(
      <line
        key={`x${i}`}
        x1={iso(i, 0)[0]}
        y1={iso(i, 0)[1]}
        x2={iso(i, H)[0]}
        y2={iso(i, H)[1]}
        stroke="rgba(255,255,255,0.08)"
      />,
    );
  for (let j = 0; j <= H; j++)
    tiles.push(
      <line
        key={`y${j}`}
        x1={iso(0, j)[0]}
        y1={iso(0, j)[1]}
        x2={iso(W, j)[0]}
        y2={iso(W, j)[1]}
        stroke="rgba(255,255,255,0.08)"
      />,
    );
  const wallBack = pts([
    iso(0, 0, 0),
    iso(W, 0, 0),
    iso(W, 0, WALL_H),
    iso(0, 0, WALL_H),
  ]);
  const wallLeft = pts([
    iso(0, 0, 0),
    iso(0, H, 0),
    iso(0, H, WALL_H),
    iso(0, 0, WALL_H),
  ]);
  const mat = pts([iso(0.4, 9.5), iso(2.1, 9.5), iso(2.1, 11), iso(0.4, 11)]);
  const [bx, by] = iso(0, 0, WALL_H);
  const [lx, ly] = iso(0, H, WALL_H);
  const signs = [
    { u: 3.3, w: 2.3, text: "SNACKS", bg: "#dc2626" },
    { u: 6.6, w: 3, text: "GROCERIES", bg: "#16a34a" },
    { u: 10.2, w: 3.9, text: "FRESH PRODUCE", bg: "#15803d" },
  ];
  return (
    <g>
      <defs>
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2b07a" />
          <stop offset="1" stopColor="#b97a3f" />
        </linearGradient>
        <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1f5f9" />
          <stop offset="1" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id="wallGrad2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2e8f0" />
          <stop offset="1" stopColor="#b4bfcf" />
        </linearGradient>
      </defs>
      <polygon
        points={wallBack}
        fill="url(#wallGrad)"
        stroke="rgba(15,23,42,0.3)"
      />
      <polygon
        points={wallLeft}
        fill="url(#wallGrad2)"
        stroke="rgba(15,23,42,0.3)"
      />
      <g transform={`matrix(${TW} ${TH} 0 ${ZH} ${bx} ${by})`}>
        <rect x={0} y={WALL_H - 0.35} width={W} height={0.35} fill="#1e3a8a" />
        {signs.map((s) => (
          <g key={s.text}>
            <rect
              x={s.u}
              y={0.45}
              width={s.w}
              height={0.6}
              rx={0.06}
              fill={s.bg}
              stroke="#fff"
              strokeWidth={0.03}
            />
            <text
              x={s.u + s.w / 2}
              y={0.88}
              textAnchor="middle"
              fontSize={0.36}
              fontWeight={900}
              fill="#fff"
              fontFamily="Trebuchet MS, Segoe UI, sans-serif"
            >
              {s.text}
            </text>
          </g>
        ))}
        <rect
          x={0.3}
          y={0.5}
          width={2.2}
          height={1.1}
          rx={0.06}
          fill="#bae6fd"
          stroke="#fff"
          strokeWidth={0.04}
        />
      </g>
      <g transform={`matrix(${TW} ${-TH} 0 ${ZH} ${lx} ${ly})`}>
        <rect x={0} y={WALL_H - 0.35} width={H} height={0.35} fill="#1e3a8a" />
        <rect
          x={0.5}
          y={0.4}
          width={2.1}
          height={0.9}
          rx={0.06}
          fill="#fbbf24"
          stroke="#fff"
          strokeWidth={0.03}
        />
        <text
          x={1.55}
          y={1.0}
          textAnchor="middle"
          fontSize={0.42}
          fontWeight={900}
          fill="#7c2d12"
          fontFamily="Trebuchet MS, Segoe UI, sans-serif"
        >
          SALE!
        </text>
        <rect
          x={3.0}
          y={0.3}
          width={2.7}
          height={1.2}
          rx={0.06}
          fill="#bae6fd"
          stroke="#fff"
          strokeWidth={0.04}
        />
      </g>
      <polygon
        points={floor}
        fill="url(#floorGrad)"
        stroke="rgba(15,23,42,0.4)"
      />
      {tiles}
      <polygon points={mat} fill="#1d4ed8" opacity={0.75} />
      <g transform={faceTop(0.4, 9.5, 0)}>
        <text
          x={0.85}
          y={0.95}
          textAnchor="middle"
          fontSize={0.32}
          fontWeight={900}
          fill="#fff"
          fontFamily="Trebuchet MS, Segoe UI, sans-serif"
        >
          ENTRANCE
        </text>
      </g>
      {[9.0, 10.8, 12.6, 14.5].map((x) => {
        const [x1, y1] = iso(x, 11.0, 0);
        const [x2, y2] = iso(x, 11.0, 0.7);
        return (
          <g key={x}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#475569"
              strokeWidth={2.5}
            />
            <circle cx={x2} cy={y2} r={2.5} fill="#fbbf24" />
          </g>
        );
      })}
      <polyline
        points={pts([
          iso(9.0, 11.0, 0.65),
          iso(10.8, 11.0, 0.65),
          iso(12.6, 11.0, 0.65),
          iso(14.5, 11.0, 0.65),
        ])}
        fill="none"
        stroke="#dc2626"
        strokeWidth={2}
      />
    </g>
  );
}

const MemoStatic = memo(StaticScene);

export default function StoreScene({
  snap,
  popups,
  onCounterClick,
}: {
  snap: Snapshot;
  popups: Popup[];
  onCounterClick?: () => void;
}) {
  const { state, capacityPerProduct, staff, aisles } = snap;
  const customAisleNames = state.aisleNames ?? [];
  const doorPx = useMemo(() => iso(DOOR.x, DOOR.y, 0), []);

  const queued = state.customers.filter((c) => c.state === "queued");
  const queueIndex = new Map<number, number>();
  queued.forEach((c, i) => queueIndex.set(c.id, i));

  type Entity = { depth: number; key: string; node: React.ReactNode };
  const entities: Entity[] = [];

  for (const f of FIXTURES) {
    const p = PRODUCT_BY_ID[f.id];
    const stock = state.stock[f.id];
    const visualUnits = Math.max(0, Math.min(stock, VISUAL_FILL_MAX, capacityPerProduct));
    const depth = f.x + f.w / 2 + f.y + f.d / 2;
    let node: React.ReactNode;
    if (f.kind === "fridge") {
      node = (
        <g>
          <Box
            x={f.x}
            y={f.y}
            w={f.w}
            d={f.d}
            h={f.h}
            top="#f8fafc"
            left="#cbd5e1"
            right="#e2e8f0"
          />
          <FridgeDoor
            f={f}
            units={visualUnits}
            color={f.id === "dairy" ? "#fef3c7" : p.color}
          />
        </g>
      );
    } else if (f.kind === "stand") {
      node = (
        <g>
          <Box
            x={f.x}
            y={f.y}
            w={f.w}
            d={f.d}
            h={f.h}
            top="#a16207"
            left="#92400e"
            right="#b45309"
          />
          <ProduceTop f={f} units={visualUnits} />
        </g>
      );
    } else {
      node = (
        <g>
          <Box
            x={f.x}
            y={f.y}
            w={f.w}
            d={f.d}
            h={f.h}
            top="#f1f5f9"
            left="#f8fafc"
            right="#cbd5e1"
          />
          <ShelfItems f={f} units={visualUnits} color={p.color} />
        </g>
      );
    }
    node = (
      <g>
        {node}
        <FixtureLabel f={f} label={p.name} color={p.dark} />
      </g>
    );
    entities.push({ depth, key: f.id, node });
  }

  EXTRA_AISLES.slice(0, Math.max(0, aisles - 1)).forEach((a, i) => {
    entities.push({
      depth: a.x + a.w / 2 + a.y + a.d / 2,
      key: `extra-${i}`,
      node: (
        <g>
          <Box
            x={a.x}
            y={a.y}
            w={a.w}
            d={a.d}
            h={a.h}
            top="#f1f5f9"
            left="#f8fafc"
            right="#cbd5e1"
          />
          <g transform={faceY(a.x, a.y, a.d, a.h)}>
            <rect x={0} y={0} width={a.w} height={a.h} fill="#f8fafc" />
            {[0, 1, 2].map((r) => (
              <g key={r}>
                <rect
                  x={0}
                  y={(r + 1) * (a.h / 3) - 0.04}
                  width={a.w}
                  height={0.04}
                  fill="#94a3b8"
                />
                {[0, 1, 2, 3, 4, 5].map((k) => (
                  <rect
                    key={k}
                    x={0.15 + k * 0.4}
                    y={r * (a.h / 3) + 0.12}
                    width={0.3}
                    height={0.26}
                    rx={0.03}
                    fill={["#a78bfa", "#f472b6", "#2dd4bf"][(k + r) % 3]}
                  />
                ))}
              </g>
            ))}
            <rect x={0.06} y={a.h - 0.43} width={a.w - 0.12} height={0.34} rx={0.04} fill="#0f172a" opacity={0.9} />
            <text
              x={a.w / 2}
              y={a.h - 0.16}
              textAnchor="middle"
              fontSize={0.2}
              fontWeight={900}
              fill="#f8fafc"
              textLength={a.w - 0.18}
              lengthAdjust="spacingAndGlyphs"
            >
              {(customAisleNames[i] || DEFAULT_AISLE_NAMES[i] || a.label).slice(0, 18).toUpperCase()}
            </text>
          </g>
        </g>
      ),
    });
  });

  entities.push({
    depth: COUNTER.x + COUNTER.w / 2 + COUNTER.y + COUNTER.d / 2,
    key: "counter",
    node: (
      <g
        onClick={onCounterClick}
        style={{ cursor: onCounterClick ? "pointer" : "default" }}
      >
        <Box
          x={COUNTER.x}
          y={COUNTER.y}
          w={COUNTER.w}
          d={COUNTER.d}
          h={COUNTER.h}
          top="#e2e8f0"
          left="#1e40af"
          right="#1e3a8a"
        />
        <g transform={faceTop(COUNTER.x, COUNTER.y, COUNTER.h)}>
          <rect
            x={2.05}
            y={0.15}
            width={1.2}
            height={0.7}
            rx={0.05}
            fill="#0f172a"
          />
          <rect x={2.15} y={0.22} width={1.0} height={0.5} fill="#38bdf8" />
          <rect
            x={0.4}
            y={0.2}
            width={1.3}
            height={0.6}
            rx={0.04}
            fill="#334155"
          />
          <rect x={0.45} y={0.25} width={1.2} height={0.5} fill="#94a3b8" />
        </g>
        <g transform={faceY(COUNTER.x, COUNTER.y, COUNTER.d, COUNTER.h)}>
          <text
            x={COUNTER.w / 2}
            y={COUNTER.h / 2 + 0.12}
            textAnchor="middle"
            fontSize={0.3}
            fontWeight={900}
            fill="#fde68a"
            fontFamily="Trebuchet MS, Segoe UI, sans-serif"
          >
            CHECKOUT
          </text>
        </g>
      </g>
    ),
  });

  entities.push({
    depth: CASHIER_POS.x + CASHIER_POS.y,
    key: "cashier",
    node: (
      <Person
        x={CASHIER_POS.x}
        y={CASHIER_POS.y}
        avatar={1}
        apron="#fbbf24"
        label="CASHIER"
      />
    ),
  });
  for (let i = 0; i < staff; i++) {
    const p = STAFF_POS[i];
    entities.push({
      depth: p.x + p.y,
      key: `staff-${i}`,
      node: (
        <Person
          x={p.x}
          y={p.y}
          avatar={4 + i}
          apron="#4ade80"
          label={`STAFF ${i + 1}`}
        />
      ),
    });
  }

  for (const c of state.customers) {
    const pos =
      c.state === "queued" ? queuePos(queueIndex.get(c.id) ?? 0) : shopSpot(c);
    const bubble =
      c.state === "shopping"
        ? "🛒"
        : c.patience > 60
          ? "😊"
          : c.patience > 30
            ? "😐"
            : "😠";
    entities.push({
      depth: pos.x + pos.y,
      key: `c-${c.id}`,
      node: (
        <Person
          x={pos.x}
          y={pos.y}
          avatar={c.avatar}
          bubble={bubble}
          patience={c.state === "queued" ? c.patience : undefined}
          from={doorPx}
          animate
        />
      ),
    });
  }

  entities.sort((a, b) => a.depth - b.depth);

  const [counterX, counterY] = iso(
    COUNTER.x + COUNTER.w / 2,
    COUNTER.y + COUNTER.d / 2,
    COUNTER.h + 1.2,
  );
  const [dockX, dockY] = iso(1.2, 1.2, 2.2);

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label="Isometric store floor"
    >
      <MemoStatic />
      {entities.map((e) => (
        <g key={e.key}>{e.node}</g>
      ))}

      {FIXTURES.map((f) => {
        const stock = state.stock[f.id];
        const fill = Math.max(0, Math.min(1, stock / capacityPerProduct));
        const color =
          fill > 0.5 ? "#4ade80" : fill > 0.2 ? "#facc15" : "#f87171";
        const [bx, by] = iso(f.x + f.w / 2, f.y + f.d / 2, f.h + 0.75);
        const p = PRODUCT_BY_ID[f.id];
        return (
          <g key={`ui-${f.id}`} transform={`translate(${bx},${by})`}>
            <rect
              x={-24}
              y={-5}
              width={48}
              height={9}
              rx={3}
              fill="#0f172a"
              stroke="#475569"
              strokeWidth={0.8}
            />
            <rect
              x={-23}
              y={-4}
              width={46 * fill}
              height={7}
              rx={2.5}
              fill={color}
            />
            {stock === 0 && (
              <text
                y={3}
                textAnchor="middle"
                fontSize={6}
                fontWeight={900}
                fill="#fff"
                className="blink"
              >
                OUT
              </text>
            )}
            <g transform="translate(0,13)">
              <rect
                x={-31}
                y={-7}
                width={62}
                height={14}
                rx={7}
                fill="#fff"
                stroke="rgba(15,23,42,0.35)"
              />
              <text
                y={3.5}
                textAnchor="middle"
                fontSize={8}
                fontWeight={800}
                fill="#0f172a"
              >
                {p.emoji} {peso(state.prices[f.id])} · {stock}
              </text>
            </g>
          </g>
        );
      })}

      {popups.map((p, i) => {
        const [x, y] =
          p.at === "counter" ? [counterX, counterY] : [dockX, dockY];
        return (
          <text
            key={p.id}
            x={x + p.dx}
            y={y - i * 14}
            textAnchor="middle"
            fontSize={16}
            fill={p.color}
            className="popup"
          >
            {p.text}
          </text>
        );
      })}

      {snap.closing && snap.status === "open" && (
        <g
          transform={`translate(${iso(DOOR.x, DOOR.y, 1.6)[0]},${iso(DOOR.x, DOOR.y, 1.6)[1]})`}
        >
          <rect
            x={-34}
            y={-10}
            width={68}
            height={18}
            rx={5}
            fill="#dc2626"
            stroke="#fff"
          />
          <text
            y={3}
            textAnchor="middle"
            fontSize={9}
            fontWeight={900}
            fill="#fff"
          >
            CLOSED
          </text>
        </g>
      )}
    </svg>
  );
}
