"use client";
import type { Metric } from "@/lib/intelligence/catalog";
export function formatMetric(value: number | null, format: Metric["format"]) {
  if (value === null || !Number.isFinite(value)) return "—";
  if (format === "currency") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value / 100);
  if (format === "percent") return `${(value * 100).toFixed(1)}%`;
  if (format === "multiple") return `${value.toFixed(2)}×`;
  if (format === "hour") return `${value % 12 || 12}:00 ${value >= 12 ? "PM" : "AM"}`;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value);
}
export function KpiCard({ metric, value, comparison }: { metric: Metric; value: number | null; comparison?: string }) {
  return <article className="min-w-0 rounded-xl border border-white/15 bg-white/[0.025] p-4"><h3 className="text-xs leading-5 text-white/65">{metric.label}</h3><p data-testid={`metric-${metric.key}`} className="mt-3 break-words text-[clamp(1.15rem,2vw,1.8rem)] font-semibold tracking-tight tabular-nums">{formatMetric(value, metric.format)}</p>{comparison && <p className="mt-2 text-[11px] text-white/45">{comparison}</p>}<details className="mt-3 text-[11px] text-white/50"><summary className="cursor-pointer">How this is calculated</summary><p className="mt-2 leading-6">{metric.definition}</p></details></article>;
}
export type BarItem = { label: string; value: number; target?: number; displayValue: string };
export function BarChart({ title, items, selected, onSelect }: { title: string; items: BarItem[]; selected: string; onSelect: (value: string) => void }) {
  const maximum = Math.max(1, ...items.flatMap(item => [item.value, item.target ?? 0]));
  return <section className="rounded-xl border border-white/15 p-5"><h3 className="font-semibold">{title}</h3><p className="mt-2 text-xs leading-6 text-white/50">Select a bar to filter all metrics and records. Select it again to clear.</p>{items.some(item => item.target !== undefined) && <p className="mt-2 text-[11px] text-white/55">Blue: net revenue · outline: sample target</p>}<ul className="mt-5 space-y-2">{items.map(item => <li key={item.label}><button type="button" aria-pressed={selected === item.label} onClick={() => onSelect(item.label)} className={`w-full rounded-lg border p-3 text-left hover:border-sky-300/60 ${selected === item.label ? "border-sky-300/60 bg-sky-300/5" : "border-transparent"}`}><span className="flex flex-wrap justify-between gap-2 text-xs"><span>{item.label}</span><span className="tabular-nums text-white/60">{item.displayValue}</span></span><svg aria-hidden="true" viewBox="0 0 500 26" preserveAspectRatio="none" className="mt-2 h-7 w-full"><rect x="0" y="3" width="500" height="20" rx="2" fill="white" opacity=".04" />{item.target !== undefined && <rect x="0" y="2" width={Math.max(0, item.target) / maximum * 499} height="22" rx="2" stroke="#94a3b8" strokeDasharray="4 3" fill="none" />}<rect x="0" y="7" width={Math.max(0, item.value) / maximum * 499} height="12" rx="2" fill="#7dd3fc" opacity=".8" /></svg></button></li>)}</ul>{!items.length && <p className="mt-6 text-sm text-white/55">No records match these filters.</p>}</section>;
}
export function TrendChart({ title, points }: { title: string; points: { label: string; value: number }[] }) {
  const max = Math.max(1, ...points.map(point => point.value));
  const path = points.map((point, index) => `${10 + index / Math.max(1, points.length - 1) * 780},${150 - point.value / max * 130}`).join(" ");
  return <section className="rounded-xl border border-white/15 p-5"><h3 className="font-semibold">{title}</h3>{points.length ? <><svg viewBox="0 0 800 170" role="img" aria-label={`${title}; ${points.length} daily observations. Exact values are available in the source-record table.`} className="mt-5 h-40 w-full"><path d="M10 150H790M10 85H790M10 20H790" stroke="white" strokeOpacity=".08" /><polyline points={path} stroke="#7dd3fc" strokeWidth="2.5" fill="none" /></svg><div className="flex justify-between text-[11px] text-white/45"><span>{points[0].label}</span><span>{points.at(-1)?.label}</span></div></> : <p className="mt-6 text-sm text-white/55">No records match these filters.</p>}</section>;
}
