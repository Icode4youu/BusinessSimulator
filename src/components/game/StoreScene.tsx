"use client";

import { memo, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_AISLE_NAMES, PRODUCT_BY_ID } from "@/lib/game/catalog";
import { peso } from "@/lib/game/format";
import type { Customer, ProductId, Snapshot } from "@/lib/game/types";

const XX = 32;
const YY = 23;
const YX = 18;
const ZH = 36;
const W = 15;
const H = 11;
const WALL_H = 3;
const OX = H * YX + 24;
const OY = WALL_H * ZH + 24;
export const VIEW_W = OX + W * XX + 24;
export const VIEW_H = OY + H * YY + 30;

function iso(x: number, y: number, z = 0): [number, number] {
  return [OX + x * XX - y * YX, OY + y * YY - z * ZH];
}
const pts = (arr: [number, number][]) => arr.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
const depthOf = (x: number, y: number) => y + x * 0.015;

const faceY = (x: number, y: number, d: number, h: number) => {
  const [ox, oy] = iso(x, y + d, h);
  return `matrix(${XX} 0 0 ${ZH} ${ox} ${oy})`;
};
const faceX = (x: number, y: number, w: number, d: number, h: number) => {
  const [ox, oy] = iso(x + w, y + d, h);
  return `matrix(${YX} ${-YY} 0 ${ZH} ${ox} ${oy})`;
};
const faceTop = (x: number, y: number, h: number) => {
  const [ox, oy] = iso(x, y, h);
  return `matrix(${XX} 0 ${-YX} ${YY} ${ox} ${oy})`;
};

interface FixtureGeometry {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  kind: "shelf" | "fridge" | "stand";
  front: "x" | "y";
}

interface Fixture extends FixtureGeometry {
  id: ProductId;
}

const FIXTURES: Fixture[] = [
  { id: "drinks", x: 4.7, y: 0.38, w: 1.55, d: 0.75, h: 2.05, kind: "fridge", front: "y" },
  { id: "dairy", x: 6.5, y: 0.38, w: 1.55, d: 0.75, h: 2.05, kind: "fridge", front: "y" },
  { id: "snacks", x: 2.8, y: 3.0, w: 2.55, d: 1, h: 1.55, kind: "shelf", front: "y" },
  { id: "pantry", x: 6.15, y: 3.0, w: 2.55, d: 1, h: 1.55, kind: "shelf", front: "y" },
  { id: "bakery", x: 9.5, y: 3.0, w: 2.55, d: 1, h: 1.55, kind: "shelf", front: "y" },
  { id: "produce", x: 12.65, y: 1.15, w: 1.8, d: 0.95, h: 0.9, kind: "stand", front: "y" },
];

const DECOR_FREEZER: FixtureGeometry = { x: 8.3, y: 0.38, w: 1.55, d: 0.75, h: 2.05, kind: "fridge", front: "y" };
const EXTRA_AISLES = [
  { x: 3.0, y: 5.25, w: 2.55, d: 1, h: 1.55, label: "HOUSEHOLD" },
  { x: 6.35, y: 5.25, w: 2.55, d: 1, h: 1.55, label: "SEASONAL" },
];
const COUNTER = { x: 10.8, y: 6.55, w: 3.0, d: 1.1, h: 1.0 };
const CASHIER_POS = { x: 11.4, y: 6.12 };
const STAFF_POS = [
  { x: 11.1, y: 6.18 },
  { x: 10.15, y: 6.25 },
  { x: 13.55, y: 6.1 },
];
const VISUAL_FILL_MAX = 40;
const DOOR = { x: 8.8, y: 10.35 };
const queuePos = (i: number) => ({
  x: 10.95 - i * 0.28 + (i % 2) * 0.58,
  y: 8.15 + i * 0.22 + (i % 2) * 0.04,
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
  const f = FIXTURES.find((fx) => fx.id === first) ?? FIXTURES[2];
  const jitter = (((c.id * 37) % 5) - 2) * 0.22;
  if (f.front === "y") return { x: f.x + f.w / 2 + jitter, y: f.y + f.d + 0.9 };
  return { x: f.x + f.w + 0.9, y: f.y + f.d / 2 + jitter };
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
  stroke = "rgba(76,29,149,0.35)",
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
        strokeLinejoin="round"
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
        strokeLinejoin="round"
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
        strokeLinejoin="round"
      />
    </g>
  );
}

function FixtureLabel({ f, label, color = "#6d28d9" }: { f: FixtureGeometry; label: string; color?: string }) {
  const width = f.front === "x" ? f.d : f.w;
  const transform = f.front === "x" ? faceX(f.x, f.y, f.w, f.d, f.h) : faceY(f.x, f.y, f.d, f.h);
  const plateH = f.h < 1.1 ? 0.25 : 0.3;
  const plateW = Math.min(width - 0.14, f.h < 1.1 ? 1.18 : 1.52);
  const plateX = (width - plateW) / 2;
  const plateY = f.kind === "shelf" ? -0.02 : 0.045;
  const fontSize = f.h < 1.1 ? 0.13 : 0.16;
  return (
    <g transform={transform}>
      <rect x={plateX + 0.025} y={plateY + 0.035} width={plateW} height={plateH} rx={0.065} fill="rgba(42,20,88,0.34)" />
      <rect x={plateX} y={plateY} width={plateW} height={plateH} rx={0.065} fill={color} stroke="rgba(255,255,255,0.9)" strokeWidth={0.025} />
      <rect x={plateX + 0.04} y={plateY + 0.035} width={plateW - 0.08} height={plateH * 0.25} rx={0.04} fill="rgba(255,255,255,0.18)" />
      <text
        x={width / 2}
        y={plateY + plateH * 0.69}
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight={900}
        fill="#f8fafc"
        stroke="rgba(76,29,149,0.72)"
        strokeWidth={0.016}
        paintOrder="stroke"
        textLength={plateW - 0.16}
        lengthAdjust="spacingAndGlyphs"
      >
        {label.slice(0, 18).toUpperCase()}
      </text>
    </g>
  );
}

function ShelfItems({ f, units, color }: { f: FixtureGeometry; units: number; color: string }) {
  const rows = 5;
  const slots = 8;
  const shelfTop = 0.36;
  const shelfBottom = 0.12;
  const rowH = (f.h - shelfTop - shelfBottom) / rows;
  const filled = Math.min(Math.floor(units), slots * rows);
  const rects: ReactNode[] = [];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < slots; i++) {
      if (n >= filled) break;
      n++;
      const step = (f.w - 0.28) / slots;
      const u = 0.14 + i * step + step * 0.1;
      const uw = step * 0.78;
      const accents = ["#fb923c", "#facc15", "#38bdf8", "#f472b6", "#4ade80"];
      const itemColor = (i + r) % 5 === 0 ? accents[(i * 2 + r) % accents.length] : i % 2 === 0 ? color : shade(color, -28);
      const heightJitter = ((i * 7 + r * 3) % 3) * 0.05;
      const v = shelfTop + r * rowH + rowH * (0.12 + heightJitter * 0.35);
      const ih = rowH * (0.72 - heightJitter * 0.28);
      rects.push(
        <g key={`${r}-${i}`}>
          <rect x={u} y={v} width={uw} height={ih} rx={0.04} fill={itemColor} stroke="rgba(76,29,149,0.24)" strokeWidth={0.014} />
          <rect x={u + uw * 0.15} y={v + ih * 0.13} width={uw * 0.7} height={ih * 0.2} rx={0.02} fill="rgba(255,255,255,0.48)" />
          <rect x={u + uw * 0.22} y={v + ih * 0.64} width={uw * 0.56} height={ih * 0.14} rx={0.02} fill="rgba(255,255,255,0.28)" />
        </g>,
      );
    }
  }
  return (
    <g transform={faceY(f.x, f.y, f.d, f.h)}>
      <rect x={0} y={0} width={f.w} height={f.h} rx={0.06} fill="#7c3aed" />
      <rect x={0.07} y={0.08} width={f.w - 0.14} height={f.h - 0.16} rx={0.045} fill="#f5f2ff" />
      <rect x={0.07} y={0.08} width={f.w - 0.14} height={0.16} rx={0.04} fill="#a78bfa" opacity={0.55} />
      {Array.from({ length: rows }, (_, r) => (
        <g key={r}>
          <rect x={0.09} y={shelfTop + r * rowH + rowH * 0.87} width={f.w - 0.18} height={rowH * 0.11} rx={0.018} fill="#8b5cf6" />
          <rect x={0.09} y={shelfTop + r * rowH + rowH * 0.87} width={f.w - 0.18} height={0.018} fill="#c4b5fd" />
        </g>
      ))}
      {rects}
      <rect x={0.07} y={f.h - 0.13} width={f.w - 0.14} height={0.09} rx={0.025} fill="#5b21b6" />
      <rect x={0.13} y={f.h - 0.105} width={0.46} height={0.045} rx={0.018} fill="#fde047" opacity={0.9} />
    </g>
  );
}

function FridgeDoor({ f, units, color }: { f: FixtureGeometry; units: number; color: string }) {
  const width = f.front === "x" ? f.d : f.w;
  const transform = f.front === "x" ? faceX(f.x, f.y, f.w, f.d, f.h) : faceY(f.x, f.y, f.d, f.h);
  const rows = 6;
  const slots = 7;
  const top = 0.32;
  const bottom = 0.18;
  const rowH = (f.h - top - bottom) / rows;
  const filled = Math.min(Math.floor(units), slots * rows);
  const rects: ReactNode[] = [];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < slots; i++) {
      if (n >= filled) break;
      n++;
      const step = (width - 0.34) / slots;
      const u = 0.17 + i * step + step * 0.16;
      const uw = step * 0.58;
      const accents = ["#38bdf8", "#fb923c", "#a78bfa", "#4ade80", "#facc15"];
      const itemColor = (i + r) % 4 === 0 ? accents[(i + r * 2) % accents.length] : i % 2 === 0 ? color : shade(color, -34);
      const heightJitter = ((i * 5 + r * 3) % 3) * 0.04;
      const v = top + r * rowH + rowH * (0.16 + heightJitter * 0.3);
      const ih = rowH * (0.64 - heightJitter * 0.25);
      rects.push(
        <g key={`${r}-${i}`}>
          <rect x={u + uw * 0.18} y={v - 0.028} width={uw * 0.64} height={0.045} rx={0.014} fill={shade(itemColor, -58)} />
          <rect x={u} y={v} width={uw} height={ih} rx={0.045} fill={itemColor} />
          <rect x={u + uw * 0.2} y={v + ih * 0.33} width={uw * 0.6} height={ih * 0.27} rx={0.015} fill="rgba(255,255,255,0.58)" />
        </g>,
      );
    }
  }
  return (
    <g transform={transform}>
      <rect x={0} y={0} width={width} height={f.h} rx={0.07} fill="#2563eb" />
      <rect x={0.055} y={0.07} width={width - 0.11} height={f.h - 0.13} rx={0.055} fill="#dbeafe" />
      <rect x={0.12} y={top - 0.06} width={width - 0.24} height={f.h - top - bottom + 0.03} rx={0.045} fill="#155e75" />
      {rects}
      <rect x={0.12} y={top - 0.06} width={width - 0.24} height={f.h - top - bottom + 0.03} rx={0.045} fill="url(#fridgeGlass)" stroke="rgba(255,255,255,0.72)" strokeWidth={0.025} />
      <line x1={width / 2} y1={top - 0.05} x2={width / 2} y2={f.h - bottom + 0.02} stroke="rgba(255,255,255,0.72)" strokeWidth={0.025} />
      <rect x={width / 2 - 0.11} y={0.72} width={0.045} height={0.62} rx={0.02} fill="#f8fafc" />
      <rect x={width / 2 + 0.065} y={0.72} width={0.045} height={0.62} rx={0.02} fill="#f8fafc" />
      <rect x={0.07} y={f.h - 0.14} width={width - 0.14} height={0.09} rx={0.025} fill="#4c1d95" />
    </g>
  );
}

function ProduceTop({ f, units }: { f: FixtureGeometry; units: number }) {
  const colors = ["#22c55e", "#ef4444", "#f97316", "#84cc16", "#eab308", "#16a34a"];
  const cols = 8;
  const rows = 5;
  const total = Math.min(Math.floor(units), cols * rows);
  const dots: ReactNode[] = [];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      if (n >= total) break;
      n++;
      const cx = 0.25 + (i * (f.w - 0.5)) / (cols - 1);
      const cy = 0.2 + (r * (f.d - 0.4)) / (rows - 1);
      dots.push(
        <g key={`${r}-${i}`}>
          <ellipse cx={cx} cy={cy} rx={0.13} ry={0.1} fill={colors[(i + r) % colors.length]} stroke="rgba(76,29,149,0.22)" strokeWidth={0.02} />
          <ellipse cx={cx - 0.035} cy={cy - 0.03} rx={0.035} ry={0.02} fill="rgba(255,255,255,0.36)" />
          <ellipse cx={cx + 0.045} cy={cy - 0.07} rx={0.045} ry={0.018} fill="#166534" />
        </g>,
      );
    }
  }
  return (
    <g transform={faceTop(f.x, f.y, f.h)}>
      <rect x={0.05} y={0.05} width={f.w - 0.1} height={f.d - 0.1} fill="#5b21b6" rx={0.06} />
      <rect x={0.12} y={0.11} width={f.w - 0.24} height={f.d - 0.22} fill="#312e81" rx={0.045} opacity={0.72} />
      <line x1={f.w / 2} y1={0.08} x2={f.w / 2} y2={f.d - 0.08} stroke="#c4b5fd" strokeWidth={0.035} opacity={0.8} />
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
  const barColor = patience === undefined ? "" : patience > 60 ? "#4ade80" : patience > 30 ? "#facc15" : "#f87171";
  return (
    <g className={animate ? "customer" : undefined} style={style}>
      <g transform="scale(0.8)">
        <ellipse cx={0} cy={0} rx={9} ry={4} fill="rgba(49,46,129,0.28)" />
        <g className="customer-body">
          <rect x={-5.5} y={-13} width={4.5} height={11} rx={2} fill={a.pants} />
          <rect x={1} y={-13} width={4.5} height={11} rx={2} fill={a.pants} />
          <rect x={-6.5} y={-3} width={6} height={3} rx={1.5} fill="#312e81" />
          <rect x={0.5} y={-3} width={6} height={3} rx={1.5} fill="#312e81" />
          <rect x={-8} y={-33} width={16} height={22} rx={6} fill={a.shirt} />
          {apron && <rect x={-5} y={-27} width={10} height={15} rx={2} fill={apron} />}
          <rect x={-11} y={-31} width={4} height={12} rx={2} fill={a.shirt} />
          <rect x={7} y={-31} width={4} height={12} rx={2} fill={a.shirt} />
          <circle cx={0} cy={-40} r={8} fill={a.skin} />
          <path d="M -8 -41 A 8 8 0 0 1 8 -41 L 8 -39 Q 0 -44 -8 -39 Z" fill={a.hair} />
          {!apron && <rect x={8} y={-22} width={9} height={7} rx={1} fill="#e11d48" stroke="#881337" strokeWidth={0.6} />}
        </g>
        {patience !== undefined && (
          <g transform="translate(0,-54)">
            <rect x={-13} y={-3} width={26} height={5} rx={2} fill="#312e81" stroke="rgba(255,255,255,0.5)" strokeWidth={0.5} />
            <rect x={-12.5} y={-2.5} width={Math.max(0, (25 * patience) / 100)} height={4} rx={1.7} fill={barColor} />
          </g>
        )}
        {bubble && (
          <g transform="translate(0,-66)">
            <rect x={-11} y={-11} width={22} height={20} rx={6} fill="#fff" stroke="rgba(109,40,217,0.28)" />
            <path d="M -3 9 L 0 14 L 3 9 Z" fill="#fff" />
            <text y={4} textAnchor="middle" fontSize={12}>
              {bubble}
            </text>
          </g>
        )}
        {label && (
          <g transform="translate(0,-54)">
            <rect x={-22} y={0} width={44} height={11} rx={5} fill="rgba(76,29,149,0.9)" stroke="rgba(255,255,255,0.28)" strokeWidth={0.6} />
            <text y={8} textAnchor="middle" fontSize={7} fontWeight={800} fill="#ede9fe">
              {label}
            </text>
          </g>
        )}
      </g>
    </g>
  );
}

function Plant({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const [px, py] = iso(x, y, 0);
  return (
    <g transform={`translate(${px} ${py}) scale(${scale})`}>
      <ellipse cx={0} cy={1} rx={12} ry={5} fill="rgba(49,46,129,0.22)" />
      <path d="M -8 -13 L 8 -13 L 6 2 L -6 2 Z" fill="#f8fafc" stroke="#c4b5fd" strokeWidth={1} />
      <path d="M -8 -13 L 8 -13 L 6 -9 L -6 -9 Z" fill="#ddd6fe" />
      <ellipse cx={-6} cy={-21} rx={5} ry={11} fill="#22c55e" transform="rotate(-28 -6 -21)" />
      <ellipse cx={6} cy={-21} rx={5} ry={11} fill="#16a34a" transform="rotate(28 6 -21)" />
      <ellipse cx={0} cy={-25} rx={5.5} ry={13} fill="#4ade80" />
      <ellipse cx={-2} cy={-28} rx={2} ry={7} fill="#bbf7d0" opacity={0.45} transform="rotate(-18 -2 -28)" />
    </g>
  );
}

function ShoppingCarts({ x, y }: { x: number; y: number }) {
  const [px, py] = iso(x, y, 0);
  return (
    <g transform={`translate(${px} ${py})`}>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${i * 7} ${-i * 2}) scale(${1 - i * 0.07})`} opacity={1 - i * 0.12}>
          <ellipse cx={0} cy={1} rx={17} ry={5} fill="rgba(49,46,129,0.2)" />
          <path d="M -16 -34 L 13 -30 L 8 -12 L -10 -13 Z" fill="rgba(147,197,253,0.32)" stroke="#64748b" strokeWidth={1.7} strokeLinejoin="round" />
          <path d="M -13 -30 L 10 -27 M -12 -25 L 9 -22 M -11 -20 L 8 -17 M -6 -33 L -4 -13 M 1 -32 L 2 -13 M 8 -31 L 6 -13" stroke="#94a3b8" strokeWidth={0.9} />
          <path d="M -17 -35 L -22 -42 L -15 -42" fill="none" stroke="#64748b" strokeWidth={2} strokeLinecap="round" />
          <path d="M -9 -12 L -5 -5 M 7 -12 L 11 -5 M -6 -5 L 12 -5" stroke="#64748b" strokeWidth={1.7} strokeLinecap="round" />
          <circle cx={-5} cy={-3} r={3} fill="#475569" />
          <circle cx={12} cy={-3} r={3} fill="#475569" />
        </g>
      ))}
    </g>
  );
}

function Planter({ x, w }: { x: number; w: number }) {
  const y = 10.62;
  const d = 0.32;
  const h = 0.32;
  const leafCount = Math.max(3, Math.floor(w * 2.4));
  return (
    <g>
      <Box x={x} y={y} w={w} d={d} h={h} top="#c4b5fd" left="#8b5cf6" right="#7c3aed" stroke="rgba(76,29,149,0.42)" />
      <g transform={faceTop(x, y, h)}>
        {Array.from({ length: leafCount }, (_, i) => {
          const cx = 0.22 + (i * (w - 0.44)) / Math.max(1, leafCount - 1);
          return (
            <g key={i}>
              <ellipse cx={cx} cy={0.16} rx={0.17} ry={0.13} fill={i % 2 ? "#22c55e" : "#4ade80"} />
              <ellipse cx={cx - 0.04} cy={0.11} rx={0.06} ry={0.035} fill="#bbf7d0" opacity={0.5} />
            </g>
          );
        })}
      </g>
    </g>
  );
}

function FrontRail({ x1, x2 }: { x1: number; x2: number }) {
  const y = 11;
  const posts = Array.from({ length: Math.max(2, Math.ceil((x2 - x1) / 1.7) + 1) }, (_, i) => x1 + (i * (x2 - x1)) / (Math.max(2, Math.ceil((x2 - x1) / 1.7) + 1) - 1));
  return (
    <g>
      <polygon points={pts([iso(x1, y, 0.14), iso(x2, y, 0.14), iso(x2, y, 0.78), iso(x1, y, 0.78)])} fill="rgba(186,230,253,0.25)" stroke="rgba(96,165,250,0.55)" strokeWidth={1.2} />
      {posts.map((x) => {
        const [sx, sy] = iso(x, y, 0);
        const [tx, ty] = iso(x, y, 0.86);
        return (
          <g key={x}>
            <line x1={sx} y1={sy} x2={tx} y2={ty} stroke="#6d28d9" strokeWidth={2.4} strokeLinecap="round" />
            <circle cx={tx} cy={ty} r={2.6} fill="#c4b5fd" stroke="#6d28d9" strokeWidth={0.7} />
          </g>
        );
      })}
    </g>
  );
}

function StaticScene({ storeName }: { storeName: string }) {
  const marqueeName = Array.from(storeName.trim() || "MinSiBiz").slice(0, 16).join("").toUpperCase();
  const floor = pts([iso(0, 0), iso(W, 0), iso(W, H), iso(0, H)]);
  const tiles: ReactNode[] = [];
  const xTiles = Array.from({ length: 11 }, (_, i) => i * 1.5);
  const yTiles = [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5, H];
  xTiles.forEach((i) =>
    tiles.push(<line key={`x${i}`} x1={iso(i, 0)[0]} y1={iso(i, 0)[1]} x2={iso(i, H)[0]} y2={iso(i, H)[1]} stroke="rgba(109,40,217,0.08)" strokeWidth={0.8} />),
  );
  yTiles.forEach((j) =>
    tiles.push(<line key={`y${j}`} x1={iso(0, j)[0]} y1={iso(0, j)[1]} x2={iso(W, j)[0]} y2={iso(W, j)[1]} stroke="rgba(109,40,217,0.08)" strokeWidth={0.8} />),
  );

  const wallBack = pts([iso(0, 0, 0), iso(W, 0, 0), iso(W, 0, WALL_H), iso(0, 0, WALL_H)]);
  const wallLeft = pts([iso(0, 0, 0), iso(0, H, 0), iso(0, H, WALL_H), iso(0, 0, WALL_H)]);
  const wallRight = pts([iso(W, 0, 0), iso(W, H, 0), iso(W, H, WALL_H), iso(W, 0, WALL_H)]);
  const entranceMat = pts([iso(7.65, 10.15), iso(10.15, 10.15), iso(10.15, 11.55), iso(7.65, 11.55)]);
  const exitMat = pts([iso(0.15, 5.05), iso(1.15, 5.05), iso(1.15, 6.25), iso(0.15, 6.25)]);
  const [bx, by] = iso(0, 0, WALL_H);
  const [lx, ly] = iso(0, H, WALL_H);
  const [rx, ry] = iso(W, H, WALL_H);
  const gateY = 10.94;
  const gateX1 = 7.45;
  const gateX2 = 10.35;
  const [gateSignX, gateSignY] = iso(gateX1, gateY, 1.72);
  const [gateSignRightX] = iso(gateX2, gateY, 1.72);
  const gateSignW = gateSignRightX - gateSignX;
  const gateSignH = (1.72 - 1.05) * ZH;
  const [gateTextX, gateTextY] = iso((gateX1 + gateX2) / 2, gateY, 1.43);

  return (
    <g>
      <defs>
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor="#fffaf1" />
          <stop offset="0.52" stopColor="#f4efff" />
          <stop offset="1" stopColor="#ded3f8" />
        </linearGradient>
        <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9ceff" />
          <stop offset="0.58" stopColor="#bfaeF3" />
          <stop offset="1" stopColor="#9f8bdc" />
        </linearGradient>
        <linearGradient id="wallGrad2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cec1fb" />
          <stop offset="1" stopColor="#9280cf" />
        </linearGradient>
        <linearGradient id="fridgeGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e0f2fe" stopOpacity="0.72" />
          <stop offset="0.42" stopColor="#7dd3fc" stopOpacity="0.28" />
          <stop offset="1" stopColor="#2563eb" stopOpacity="0.34" />
        </linearGradient>
        <linearGradient id="woodGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f5c985" />
          <stop offset="1" stopColor="#d9904f" />
        </linearGradient>
        <linearGradient id="purpleSign" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id="fixtureTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ddd6fe" />
        </linearGradient>
        <linearGradient id="fixtureLeft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
        <linearGradient id="fixtureRight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c4b5fd" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <filter id="softShadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#312e81" floodOpacity="0.36" />
        </filter>
        <filter id="softGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      <polygon points={floor} transform="translate(0 15)" fill="#312e81" opacity={0.28} />
      <polygon points={wallRight} fill="url(#wallGrad2)" stroke="rgba(76,29,149,0.38)" opacity={0.92} />
      <polygon points={wallLeft} fill="url(#wallGrad2)" stroke="rgba(76,29,149,0.38)" />
      <polygon points={wallBack} fill="url(#wallGrad)" stroke="rgba(76,29,149,0.38)" />

      <g transform={`matrix(${XX} 0 0 ${ZH} ${bx} ${by})`}>
        <rect x={0} y={0} width={W} height={0.12} fill="#7c3aed" />
        <rect x={0} y={WALL_H - 0.24} width={W} height={0.24} fill="#5b21b6" />
        {Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1={1.2 + i * 1.55} y1={0.22} x2={1.2 + i * 1.55} y2={WALL_H - 0.28} stroke="rgba(255,255,255,0.13)" strokeWidth={0.025} />
        ))}

        <g filter="url(#softShadow)">
          {Array.from({ length: 11 }, (_, i) => {
            const seg = 0.58;
            const x = 4.3 + i * seg;
            return <rect key={i} x={x} y={-0.04} width={seg + 0.012} height={0.28} fill={i % 2 ? "#f8fafc" : "#7c3aed"} stroke="rgba(76,29,149,0.18)" strokeWidth={0.012} />;
          })}
          {Array.from({ length: 11 }, (_, i) => (
            <circle key={i} cx={4.59 + i * 0.58} cy={0.23} r={0.18} fill={i % 2 ? "#f8fafc" : "#7c3aed"} stroke="rgba(76,29,149,0.12)" strokeWidth={0.012} />
          ))}
          <rect x={4.6} y={0.42} width={5.8} height={0.48} rx={0.09} fill="url(#purpleSign)" stroke="rgba(255,255,255,0.85)" strokeWidth={0.035} />
          <path d="M 4.82 0.61 L 4.91 0.61 L 4.99 0.76 L 5.22 0.76 L 5.29 0.65 L 5.01 0.65 M 5.05 0.82 L 5.05 0.82 M 5.19 0.82 L 5.19 0.82" fill="none" stroke="#ffffff" strokeWidth={0.04} strokeLinecap="round" strokeLinejoin="round" />
          <text x={7.5} y={0.72} textAnchor="middle" fontSize={0.27} fontWeight={900} fill="#ffffff" fontFamily="Trebuchet MS, Segoe UI, sans-serif" letterSpacing={0.04} textLength={4.35} lengthAdjust="spacingAndGlyphs">
            {marqueeName}
          </text>
          <text x={7.5} y={0.85} textAnchor="middle" fontSize={0.105} fontWeight={900} fill="#ddd6fe" fontFamily="Trebuchet MS, Segoe UI, sans-serif" letterSpacing={0.2}>
            STORE
          </text>
        </g>

        {Array.from({ length: 9 }, (_, i) => (
          <g key={i}>
            <circle cx={4.02 + i * 0.72} cy={1.04} r={0.18} fill="#fde68a" opacity={0.24} filter="url(#softGlow)" />
            <line x1={3.9 + i * 0.72} y1={1.02} x2={4.24 + i * 0.72} y2={1.02} stroke="rgba(255,255,255,0.35)" strokeWidth={0.018} />
            <circle cx={4.02 + i * 0.72} cy={1.04} r={0.045} fill="#fde68a" opacity={0.95} />
          </g>
        ))}

        <g filter="url(#softShadow)">
          <rect x={10.15} y={0.82} width={3.85} height={1.45} rx={0.05} fill="url(#woodGrad)" opacity={0.96} />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1={10.3 + i * 0.5} y1={0.86} x2={10.3 + i * 0.5} y2={2.22} stroke="rgba(120,53,15,0.2)" strokeWidth={0.025} />
          ))}
          <rect x={10.38} y={1.05} width={3.35} height={0.72} rx={0.08} fill="#4c1d95" stroke="rgba(255,255,255,0.75)" strokeWidth={0.028} />
          <text x={12.05} y={1.45} textAnchor="middle" fontSize={0.2} fontWeight={900} fill="#fff" fontFamily="Trebuchet MS, Segoe UI, sans-serif" textLength={2.95} lengthAdjust="spacingAndGlyphs">
            SHOP · EARN · GROW
          </text>
          <text x={12.05} y={1.65} textAnchor="middle" fontSize={0.105} fontWeight={800} fill="#ddd6fe" fontFamily="Trebuchet MS, Segoe UI, sans-serif">
            risk-free business practice
          </text>
        </g>

      </g>

      <g transform={`matrix(${YX} ${-YY} 0 ${ZH} ${lx} ${ly})`}>
        <rect x={0} y={0} width={H} height={0.12} fill="#7c3aed" />
        <rect x={0} y={WALL_H - 0.24} width={H} height={0.24} fill="#5b21b6" />

        <g filter="url(#softShadow)">
          <rect x={4.45} y={0.82} width={2.05} height={2.1} rx={0.07} fill="#f8fafc" />
          <rect x={4.62} y={1.05} width={1.72} height={1.78} rx={0.05} fill="#6d28d9" />
          <rect x={4.78} y={1.24} width={1.4} height={1.25} rx={0.04} fill="#8b5cf6" opacity={0.75} />
          <rect x={4.72} y={0.62} width={1.52} height={0.36} rx={0.055} fill="#4c1d95" stroke="#fff" strokeWidth={0.025} />
          <text x={5.48} y={0.88} textAnchor="middle" fontSize={0.22} fontWeight={900} fill="#fff" fontFamily="Trebuchet MS, Segoe UI, sans-serif">
            EXIT
          </text>
          <path d="M 5.05 1.86 L 5.78 1.86 M 5.55 1.63 L 5.82 1.86 L 5.55 2.09" fill="none" stroke="#fff" strokeWidth={0.1} strokeLinecap="round" strokeLinejoin="round" />
        </g>

        <g filter="url(#softShadow)">
          <rect x={0.58} y={0.88} width={2.15} height={1.34} rx={0.07} fill="#fff7ed" stroke="#c4b5fd" strokeWidth={0.035} />
          <text x={1.655} y={1.2} textAnchor="middle" fontSize={0.19} fontWeight={900} fill="#6d28d9" fontFamily="Trebuchet MS, Segoe UI, sans-serif">
            Better Choices
          </text>
          <text x={1.655} y={1.48} textAnchor="middle" fontSize={0.19} fontWeight={900} fill="#6d28d9" fontFamily="Trebuchet MS, Segoe UI, sans-serif">
            Brighter Tomorrow
          </text>
          <path d="M 1.47 1.78 C 1.35 1.66 1.2 1.78 1.31 1.9 L 1.47 2.04 L 1.63 1.9 C 1.74 1.78 1.59 1.66 1.47 1.78 Z" fill="#8b5cf6" />
        </g>

        <rect x={7.3} y={1.05} width={2.35} height={1.1} rx={0.06} fill="#bae6fd" stroke="#f8fafc" strokeWidth={0.04} opacity={0.9} />
        <rect x={9.9} y={1.18} width={0.85} height={0.86} rx={0.06} fill="#ddd6fe" stroke="#f8fafc" strokeWidth={0.035} />
      </g>

      <g transform={`matrix(${YX} ${-YY} 0 ${ZH} ${rx} ${ry})`}>
        <rect x={0} y={0} width={H} height={0.12} fill="#7c3aed" />
        <rect x={0} y={WALL_H - 0.24} width={H} height={0.24} fill="#5b21b6" />
        <rect x={4.6} y={0.55} width={2.4} height={0.92} rx={0.06} fill="#bae6fd" stroke="#f8fafc" strokeWidth={0.04} opacity={0.72} />
        <rect x={7.45} y={0.72} width={1.05} height={0.72} rx={0.06} fill="#ddd6fe" stroke="#f8fafc" strokeWidth={0.035} opacity={0.82} />
      </g>

      <polygon points={floor} fill="url(#floorGrad)" stroke="rgba(76,29,149,0.44)" strokeWidth={1.1} />
      <ellipse cx={iso(4.8, 4.2)[0]} cy={iso(4.8, 4.2)[1]} rx={76} ry={30} fill="#fde68a" opacity={0.12} filter="url(#softGlow)" />
      <ellipse cx={iso(10.2, 4.6)[0]} cy={iso(10.2, 4.6)[1]} rx={82} ry={32} fill="#ffffff" opacity={0.15} filter="url(#softGlow)" />
      <ellipse cx={iso(8.8, 8.9)[0]} cy={iso(8.8, 8.9)[1]} rx={92} ry={30} fill="#c4b5fd" opacity={0.12} filter="url(#softGlow)" />
      {tiles}
      <polygon points={pts([iso(3.0, 1.2), iso(10.4, 1.2), iso(8.0, 8.5), iso(1.4, 7.2)])} fill="#ffffff" opacity={0.16} />
      <polygon points={pts([iso(5.2, 4.1), iso(12.8, 3.5), iso(11.2, 8.2), iso(4.2, 8.8)])} fill="#ffffff" opacity={0.09} />
      <polygon points={pts([iso(7.2, 10.95), iso(10.6, 10.95), iso(10.6, 11.78), iso(7.2, 11.78)])} fill="#eee9fb" opacity={0.96} stroke="rgba(109,40,217,0.28)" strokeWidth={0.9} />
      <polygon points={entranceMat} fill="#6d28d9" opacity={0.94} stroke="#c4b5fd" strokeWidth={0.9} />
      <g transform={faceTop(7.65, 10.15, 0)}>
        <path d="M 1.25 0.32 L 1.25 0.72 M 1.02 0.54 L 1.25 0.3 L 1.48 0.54" fill="none" stroke="#fff" strokeWidth={0.09} strokeLinecap="round" strokeLinejoin="round" />
        <text x={1.25} y={1.15} textAnchor="middle" fontSize={0.18} fontWeight={900} fill="#fff" fontFamily="Trebuchet MS, Segoe UI, sans-serif" letterSpacing={0.08}>
          ENTRANCE
        </text>
      </g>
      <polygon points={exitMat} fill="#7c3aed" opacity={0.72} />
      <g transform={faceTop(0.15, 5.05, 0)}>
        <text x={0.5} y={0.78} textAnchor="middle" fontSize={0.15} fontWeight={900} fill="#fff" fontFamily="Trebuchet MS, Segoe UI, sans-serif">
          EXIT
        </text>
      </g>

      {[gateX1, gateX2].map((gx) => {
        const [sx, sy] = iso(gx, gateY, 0);
        const [tx, ty] = iso(gx, gateY, 1.78);
        return (
          <g key={gx} filter="url(#softShadow)">
            <line x1={sx} y1={sy} x2={tx} y2={ty} stroke="#6d28d9" strokeWidth={4.2} strokeLinecap="round" />
            <line x1={sx - 2.5} y1={sy - 5} x2={tx - 2.5} y2={ty + 4} stroke="rgba(255,255,255,0.35)" strokeWidth={1.1} strokeLinecap="round" />
            <circle cx={tx} cy={ty} r={4} fill="#c4b5fd" stroke="#6d28d9" strokeWidth={1.2} />
          </g>
        );
      })}
      <rect x={gateSignX} y={gateSignY} width={gateSignW} height={gateSignH} rx={7} fill="url(#purpleSign)" stroke="rgba(255,255,255,0.82)" strokeWidth={1.2} filter="url(#softShadow)" />
      <text x={gateTextX} y={gateTextY + 3.5} textAnchor="middle" fontSize={13} fontWeight={900} fill="#fff" fontFamily="Trebuchet MS, Segoe UI, sans-serif" letterSpacing={1.1}>
        ENTRANCE
      </text>

      <FrontRail x1={0.7} x2={6.9} />
      <FrontRail x1={10.9} x2={14.45} />
      <Planter x={1.15} w={5.25} />
      <Planter x={11.2} w={2.95} />

      <Box x={0.35} y={7.25} w={0.62} d={1.85} h={0.42} top="#c4b5fd" left="#7c3aed" right="#8b5cf6" stroke="rgba(76,29,149,0.42)" />
      <Box x={0.23} y={7.25} w={0.18} d={1.85} h={0.84} top="#a78bfa" left="#6d28d9" right="#7c3aed" stroke="rgba(76,29,149,0.42)" />
      <ShoppingCarts x={1.75} y={9.0} />

      <Plant x={1.0} y={5.0} scale={0.92} />
      <Plant x={2.1} y={9.45} scale={0.82} />
      <Plant x={6.9} y={9.75} scale={0.82} />
      <Plant x={10.85} y={9.7} scale={0.82} />
      <Plant x={14.25} y={2.0} scale={0.9} />
      <Plant x={10.35} y={1.35} scale={0.75} />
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

  type Entity = { depth: number; key: string; node: ReactNode };
  const entities: Entity[] = [];

  for (const f of FIXTURES) {
    const p = PRODUCT_BY_ID[f.id];
    const stock = state.stock[f.id];
    const visualUnits = Math.max(0, Math.min(stock, VISUAL_FILL_MAX, capacityPerProduct));
    const depth = depthOf(f.x + f.w / 2, f.y + f.d / 2);
    let node: ReactNode;
    if (f.kind === "fridge") {
      node = (
        <g filter="url(#softShadow)">
          <Box x={f.x} y={f.y} w={f.w} d={f.d} h={f.h} top="url(#fixtureTop)" left="url(#fixtureLeft)" right="url(#fixtureRight)" />
          <FridgeDoor f={f} units={visualUnits} color={f.id === "dairy" ? "#fef3c7" : p.color} />
        </g>
      );
    } else if (f.kind === "stand") {
      node = (
        <g filter="url(#softShadow)">
          <Box x={f.x} y={f.y} w={f.w} d={f.d} h={f.h} top="#a78bfa" left="#6d28d9" right="#7c3aed" />
          <ProduceTop f={f} units={visualUnits} />
        </g>
      );
    } else {
      node = (
        <g filter="url(#softShadow)">
          <Box x={f.x} y={f.y} w={f.w} d={f.d} h={f.h} top="url(#fixtureTop)" left="url(#fixtureLeft)" right="url(#fixtureRight)" />
          <ShelfItems f={f} units={visualUnits} color={p.color} />
        </g>
      );
    }
    node = (
      <g>
        {node}
        <FixtureLabel f={f} label={p.name} />
      </g>
    );
    entities.push({ depth, key: f.id, node });
  }

  entities.push({
    depth: depthOf(DECOR_FREEZER.x + DECOR_FREEZER.w / 2, DECOR_FREEZER.y + DECOR_FREEZER.d / 2),
    key: "decor-freezer",
    node: (
      <g filter="url(#softShadow)">
        <Box x={DECOR_FREEZER.x} y={DECOR_FREEZER.y} w={DECOR_FREEZER.w} d={DECOR_FREEZER.d} h={DECOR_FREEZER.h} top="url(#fixtureTop)" left="url(#fixtureLeft)" right="url(#fixtureRight)" />
        <FridgeDoor f={DECOR_FREEZER} units={34} color="#93c5fd" />
        <FixtureLabel f={DECOR_FREEZER} label="Frozen Treats" />
      </g>
    ),
  });

  EXTRA_AISLES.slice(0, Math.max(0, aisles - 1)).forEach((a, i) => {
    entities.push({
      depth: depthOf(a.x + a.w / 2, a.y + a.d / 2),
      key: `extra-${i}`,
      node: (
        <g filter="url(#softShadow)">
          <Box x={a.x} y={a.y} w={a.w} d={a.d} h={a.h} top="url(#fixtureTop)" left="url(#fixtureLeft)" right="url(#fixtureRight)" />
          <g transform={faceY(a.x, a.y, a.d, a.h)}>
            <rect x={0} y={0} width={a.w} height={a.h} rx={0.06} fill="#7c3aed" />
            <rect x={0.07} y={0.08} width={a.w - 0.14} height={a.h - 0.16} rx={0.045} fill="#f5f2ff" />
            {[0, 1, 2].map((r) => (
              <g key={r}>
                <rect x={0.09} y={(r + 1) * (a.h / 3) - 0.04} width={a.w - 0.18} height={0.045} rx={0.015} fill="#8b5cf6" />
                {[0, 1, 2, 3, 4, 5].map((k) => (
                  <g key={k}>
                    <rect x={0.18 + k * 0.37} y={r * (a.h / 3) + 0.15} width={0.27} height={0.27} rx={0.04} fill={["#a78bfa", "#f472b6", "#2dd4bf"][(k + r) % 3]} stroke="rgba(76,29,149,0.18)" strokeWidth={0.012} />
                    <rect x={0.22 + k * 0.37} y={r * (a.h / 3) + 0.19} width={0.19} height={0.05} rx={0.015} fill="rgba(255,255,255,0.42)" />
                  </g>
                ))}
              </g>
            ))}
            <rect x={0.06} y={0.045} width={a.w - 0.12} height={0.34} rx={0.055} fill="#6d28d9" stroke="rgba(255,255,255,0.82)" strokeWidth={0.025} />
            <text x={a.w / 2} y={0.285} textAnchor="middle" fontSize={0.19} fontWeight={900} fill="#f8fafc" textLength={a.w - 0.18} lengthAdjust="spacingAndGlyphs">
              {(customAisleNames[i] || DEFAULT_AISLE_NAMES[i] || a.label).slice(0, 18).toUpperCase()}
            </text>
          </g>
        </g>
      ),
    });
  });

  entities.push({
    depth: depthOf(COUNTER.x + COUNTER.w / 2, COUNTER.y + COUNTER.d / 2),
    key: "counter",
    node: (
      <g onClick={onCounterClick} style={{ cursor: onCounterClick ? "pointer" : "default" }} filter="url(#softShadow)">
        <Box x={COUNTER.x} y={COUNTER.y} w={COUNTER.w} d={COUNTER.d} h={COUNTER.h} top="#f5f2ff" left="#6d28d9" right="#7c3aed" stroke="rgba(76,29,149,0.45)" />
        <g>
          <polygon points={pts([iso(12.28, 6.74, 1.18), iso(13.12, 6.74, 1.18), iso(13.12, 6.74, 1.78), iso(12.28, 6.74, 1.78)])} fill="#1e293b" stroke="rgba(255,255,255,0.35)" strokeWidth={0.8} strokeLinejoin="round" />
          <polygon points={pts([iso(12.36, 6.75, 1.28), iso(13.04, 6.75, 1.28), iso(13.04, 6.75, 1.68), iso(12.36, 6.75, 1.68)])} fill="#38bdf8" opacity={0.92} />
          <line x1={iso(12.7, 6.78, 1.0)[0]} y1={iso(12.7, 6.78, 1.0)[1]} x2={iso(12.7, 6.78, 1.2)[0]} y2={iso(12.7, 6.78, 1.2)[1]} stroke="#1e293b" strokeWidth={3} strokeLinecap="round" />
          <polygon points={pts([iso(12.48, 6.7, 1.0), iso(12.92, 6.7, 1.0), iso(13.0, 6.9, 1.0), iso(12.4, 6.9, 1.0)])} fill="#334155" opacity={0.95} />
        </g>
        <g transform={faceTop(COUNTER.x, COUNTER.y, COUNTER.h)}>
          <rect x={0.18} y={0.14} width={1.15} height={0.72} rx={0.06} fill="#ddd6fe" />
          <rect x={0.28} y={0.22} width={0.95} height={0.5} rx={0.04} fill="#94a3b8" />
          <rect x={1.65} y={0.12} width={1.12} height={0.72} rx={0.06} fill="#312e81" />
          <rect x={1.76} y={0.2} width={0.9} height={0.46} rx={0.025} fill="#38bdf8" />
          <rect x={1.97} y={0.84} width={0.48} height={0.12} rx={0.03} fill="#312e81" />
        </g>
        <g transform={faceY(COUNTER.x, COUNTER.y, COUNTER.d, COUNTER.h)}>
          <rect x={0.16} y={0.19} width={COUNTER.w - 0.32} height={0.58} rx={0.08} fill="rgba(255,255,255,0.12)" />
          <path d="M 0.48 0.43 L 0.58 0.43 L 0.68 0.64 L 1.02 0.64 L 1.11 0.48 L 0.65 0.48 M 0.73 0.73 L 0.73 0.73 M 0.96 0.73 L 0.96 0.73" fill="none" stroke="#ede9fe" strokeWidth={0.055} strokeLinecap="round" strokeLinejoin="round" />
          <text x={1.95} y={0.6} textAnchor="middle" fontSize={0.24} fontWeight={900} fill="#ede9fe" fontFamily="Trebuchet MS, Segoe UI, sans-serif">
            CHECKOUT
          </text>
        </g>
      </g>
    ),
  });

  entities.push({
    depth: depthOf(CASHIER_POS.x, CASHIER_POS.y),
    key: "cashier",
    node: <Person x={CASHIER_POS.x} y={CASHIER_POS.y} avatar={1} apron="#a78bfa" label="CASHIER" />,
  });
  for (let i = 0; i < staff; i++) {
    const p = STAFF_POS[i];
    entities.push({
      depth: depthOf(p.x, p.y),
      key: `staff-${i}`,
      node: <Person x={p.x} y={p.y} avatar={4 + i} apron="#4ade80" label={`STAFF ${i + 1}`} />,
    });
  }

  for (const c of state.customers) {
    const pos = c.state === "queued" ? queuePos(queueIndex.get(c.id) ?? 0) : shopSpot(c);
    const bubble = c.state === "shopping" ? "🛒" : c.patience > 60 ? "😊" : c.patience > 30 ? "😐" : "😠";
    entities.push({
      depth: depthOf(pos.x, pos.y),
      key: `c-${c.id}`,
      node: <Person x={pos.x} y={pos.y} avatar={c.avatar} bubble={bubble} patience={c.state === "queued" ? c.patience : undefined} from={doorPx} animate />,
    });
  }

  entities.sort((a, b) => a.depth - b.depth);

  const [counterX, counterY] = iso(COUNTER.x + COUNTER.w / 2, COUNTER.y + COUNTER.d / 2, COUNTER.h + 1.2);
  const [dockX, dockY] = iso(DOOR.x, DOOR.y, 1.8);

  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="h-auto w-full select-none" role="img" aria-label="Front-facing purple supermarket interior">
      <MemoStatic storeName={snap.storeName} />
      {entities.map((e) => (
        <g key={e.key}>{e.node}</g>
      ))}

      {FIXTURES.map((f) => {
        if (f.kind === "fridge") return null;
        const stock = state.stock[f.id];
        const fill = Math.max(0, Math.min(1, stock / capacityPerProduct));
        const color = fill > 0.5 ? "#4ade80" : fill > 0.2 ? "#facc15" : "#f87171";
        const [bx, by] = iso(f.x + f.w / 2, f.y + f.d / 2, f.h + 0.62);
        const p = PRODUCT_BY_ID[f.id];
        return (
          <g key={`ui-${f.id}`} transform={`translate(${bx},${by})`}>
            <line x1={0} y1={9} x2={0} y2={22} stroke="rgba(76,29,149,0.45)" strokeWidth={1.1} />
            <circle cx={0} cy={22} r={1.8} fill="rgba(76,29,149,0.45)" />
            <rect x={-34} y={-9} width={68} height={18} rx={9} fill="rgba(255,255,255,0.94)" stroke="rgba(109,40,217,0.48)" strokeWidth={0.9} />
            <rect x={-29} y={-5.5} width={58} height={3} rx={1.5} fill="#ddd6fe" />
            <rect x={-29} y={-5.5} width={58 * fill} height={3} rx={1.5} fill={color} />
            <text y={6.5} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#312e81">
              {stock === 0 ? "OUT · " : ""}{p.emoji} {peso(state.prices[f.id])} · {stock}
            </text>
            {stock === 0 && (
              <circle cx={27} cy={3} r={3} fill="#f87171" className="blink" />
            )}
          </g>
        );
      })}

      {popups.map((p, i) => {
        const [x, y] = p.at === "counter" ? [counterX, counterY] : [dockX, dockY];
        return (
          <text key={p.id} x={x + p.dx} y={y - i * 14} textAnchor="middle" fontSize={16} fill={p.color} className="popup">
            {p.text}
          </text>
        );
      })}

      {snap.closing && snap.status === "open" && (
        <g transform={`translate(${iso(DOOR.x, DOOR.y, 1.6)[0]},${iso(DOOR.x, DOOR.y, 1.6)[1]})`}>
          <rect x={-34} y={-10} width={68} height={18} rx={6} fill="#dc2626" stroke="#fff" />
          <text y={3} textAnchor="middle" fontSize={9} fontWeight={900} fill="#fff">
            CLOSED
          </text>
        </g>
      )}
    </svg>
  );
}
