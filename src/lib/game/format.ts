export function peso(n: number, withSign = false): string {
  const rounded = Math.round(n);
  const abs = Math.abs(rounded).toLocaleString("en-PH");
  if (withSign) return `${rounded < 0 ? "−" : "+"}₱${abs}`;
  return `${rounded < 0 ? "−" : ""}₱${abs}`;
}

export function clockFromMs(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function stars(satisfaction: number): string {
  const n = Math.round((satisfaction / 100) * 5 * 2) / 2;
  const full = Math.floor(n);
  const half = n - full >= 0.5;
  return "★".repeat(full) + (half ? "½" : "") + "☆".repeat(Math.max(0, 5 - full - (half ? 1 : 0)));
}

export function pct(n: number): string {
  return `${Math.round(n)}%`;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
