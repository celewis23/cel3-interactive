export type ConversionEvent = "capability_view" | "intelligence_demo_launch" | "intelligence_demo_interaction" | "portfolio_interaction" | "platform_builder_start" | "platform_builder_complete" | "assessment_cta_click" | "project_inquiry_submit" | "discovery_booking_complete";
export type ConversionParams = { practice?: string; demo?: string; interaction?: string; projectType?: string; project?: string; solution?: string; featureCount?: number };
const values: Record<string, Set<string>> = {
  practice: new Set(["intelligence", "operations", "automation", "software", "experiences"]),
  demo: new Set(["executive", "restaurant", "retail", "services", "marketing", "manufacturing"]),
  interaction: new Set(["date_range", "segment", "entity", "search", "sort", "drilldown", "reset", "export_csv", "simulate_task", "architecture_node", "filter"]),
  projectType: new Set(["business-intelligence", "executive-dashboard", "business-operations", "internal-application", "legacy-modernization", "ai-automation", "customer-portal", "saas-product", "mobile-application", "website-commerce", "system-integration", "not-sure"]),
  project: new Set(["sacred-vibes-yoga", "magdalenas-metaphysical", "haus-of-anubis", "calm-therapeutic-massage", "blu-lotus-garden", "mr-1-dribble-pull-up", "forgeos", "griotos", "biobox", "meterwise", "flowforge", "archeionos"]),
  solution: new Set(["Business intelligence", "Operational platforms", "Custom applications", "AI and automation", "SaaS", "Web and e-commerce", "Mobile experiences", "all"]),
};
export function safeConversionParams(input: ConversionParams): Record<string, string | number> {
  const safe: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "featureCount" && typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 200) safe[key] = value;
    else if (typeof value === "string" && values[key]?.has(value)) safe[key] = value;
  }
  return safe;
}
export function trackConversion(event: ConversionEvent, params: ConversionParams = {}) {
  if (typeof window === "undefined") return;
  if (navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  try { if (window.localStorage.getItem("c3_ignore") === "1") return; } catch { return; }
  const safe = safeConversionParams(params);
  window.dispatchEvent(new CustomEvent("cel3:conversion", { detail: { event, params: safe } }));
  const analytics = window as Window & { gtag?: (command: string, event: string, params: Record<string, string | number>) => void };
  analytics.gtag?.("event", event, safe);
}
