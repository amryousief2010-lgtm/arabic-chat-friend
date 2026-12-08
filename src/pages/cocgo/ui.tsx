import { COCGO_COLORS as C, GOLDEN as G } from "@/lib/cocgo/format";

/** Shared cocgo building blocks (golden-ratio scale from the 42px logo: 6 → 10 → 16 → 26 → 42 → 68). */
export const font = { fontFamily: "Cairo, sans-serif" } as const;

export function Btn(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "orange" | "purple" | "ghost" | "danger" }) {
  const { tone = "purple", style, className = "", ...rest } = props;
  const bg = tone === "orange" ? C.orange : tone === "purple" ? C.purple : tone === "danger" ? "#B42318" : "transparent";
  const color = tone === "ghost" ? C.purple : "#fff";
  return (
    <button
      {...rest}
      className={`rounded-xl font-bold disabled:opacity-50 active:scale-[0.98] transition ${className}`}
      style={{ background: bg, color, minHeight: G.xl, padding: `0 ${G.md}px`, fontSize: G.md,
        border: tone === "ghost" ? `1.5px solid ${C.purple}` : "none", ...style }}
    />
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block" style={{ marginBottom: G.md }}>
      <span className="block font-semibold" style={{ fontSize: 14, marginBottom: G.xs, color: C.purple }}>{label}</span>
      {children}
    </label>
  );
}

export const inputCls = "w-full rounded-xl border bg-white outline-none focus:ring-2";
export const inputStyle = { minHeight: G.xl, padding: `0 ${G.sm + 2}px`, fontSize: G.md, borderColor: "#d9cfe3" } as const;

/** Dates for the courier: Latin digits, Cairo time. */
export function fmtDateTime(s: string | null | undefined): string {
  if (!s) return "";
  return new Date(s).toLocaleString("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
export function fmtDate(s: string | null | undefined): string {
  if (!s) return "";
  return new Date(s).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric" });
}
