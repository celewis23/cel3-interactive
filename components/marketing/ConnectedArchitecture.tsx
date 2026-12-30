"use client";
import { useState } from "react";
import { trackConversion } from "@/lib/marketing/events";
const systems = ["Websites", "CRM", "Payments", "Accounting", "Inventory", "Scheduling", "Marketing", "Enterprise systems", "Databases", "External APIs"];
const platform = ["Data integration", "Application logic", "Business workflows", "Security and permissions", "APIs", "Intelligent automation"];
const outcomes = ["Business intelligence", "Executive dashboards", "Business operations", "Automated workflows", "Employee experiences", "Customer experiences", "AI-assisted decision support"];
const flows: Record<string, { description: string; outcomes: string[] }> = {
  Websites: { description: "Connect a public experience to authorized customer records, inquiries, and useful business workflows.", outcomes: ["Customer experiences", "Business operations"] },
  CRM: { description: "Bring customer context and relationship activity into a shared operating view, with access based on each person's role.", outcomes: ["Business intelligence", "Business operations", "Customer experiences"] },
  Payments: { description: "Read supported payment information and connect financial visibility to reviewed follow-up workflows.", outcomes: ["Executive dashboards", "Business intelligence", "Automated workflows"] },
  Accounting: { description: "Consolidate supported accounting data around consistent reporting periods and financial definitions.", outcomes: ["Executive dashboards", "Business intelligence"] },
  Inventory: { description: "Make inventory exceptions visible and route replenishment decisions to the people authorized to approve them.", outcomes: ["Business operations", "Automated workflows", "Employee experiences"] },
  Scheduling: { description: "Connect appointments, staff capacity, and service activity to a clearer view of daily operations.", outcomes: ["Business operations", "Employee experiences", "Customer experiences"] },
  Marketing: { description: "Connect supported campaign and customer data to channel comparisons and reviewed follow-up decisions.", outcomes: ["Business intelligence", "Executive dashboards", "AI-assisted decision support"] },
  "Enterprise systems": { description: "Bridge supported enterprise interfaces with purpose-built applications, shared rules, and controlled access.", outcomes: ["Business operations", "Employee experiences", "Automated workflows"] },
  Databases: { description: "Turn authorized source records into consistent business models, useful interfaces, and traceable reporting.", outcomes: ["Business intelligence", "Executive dashboards", "AI-assisted decision support"] },
  "External APIs": { description: "Connect supported services through explicit permissions, monitored requests, and recoverable workflows.", outcomes: ["Automated workflows", "Business operations", "Customer experiences"] },
};
export function ConnectedArchitecture() {
  const [selected, setSelected] = useState("CRM");
  const flow = flows[selected];
  return <div><p className="mb-6 max-w-3xl text-base leading-8 text-white/70">Choose a system to see how its information can connect to useful outcomes. You do not have to replace everything to connect what matters.</p><div className="grid gap-5 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
    <div className="rounded-xl border border-white/15 p-5"><h3 className="mb-4 text-sm font-semibold">01 · Data &amp; business systems</h3><div className="grid grid-cols-2 gap-2">{systems.map(system => <button key={system} type="button" aria-pressed={selected === system} onClick={() => { setSelected(system); trackConversion("intelligence_demo_interaction", { interaction: "architecture_node" }); }} className={`rounded-lg border px-3 py-3 text-left text-xs transition-colors ${selected === system ? "border-sky-300 bg-sky-300/10 text-sky-100" : "border-white/15 text-white/65 hover:border-white/40"}`}>{system}</button>)}</div></div>
    <FlowArrow />
    <div className="rounded-xl border border-sky-300/40 bg-sky-300/5 p-5"><h3 className="mb-4 text-sm font-semibold text-sky-200">02 · CEL3 platform</h3><ul className="space-y-3">{platform.map(item => <li key={item} className="flex items-center gap-3 text-sm text-white/80"><span aria-hidden="true" className="h-1 w-1 rounded-full bg-sky-300" />{item}</li>)}</ul></div>
    <FlowArrow />
    <div className="rounded-xl border border-white/15 p-5"><h3 className="mb-4 text-sm font-semibold">03 · Business outcomes</h3><ul className="space-y-3">{outcomes.map(item => <li key={item} className={`rounded-lg border px-3 py-2 text-sm ${flow.outcomes.includes(item) ? "border-sky-300/40 text-sky-100" : "border-transparent text-white/45"}`}>{item}</li>)}</ul></div>
  </div><div aria-live="polite" className="mt-5 rounded-xl border border-white/15 p-5"><p className="text-xs uppercase tracking-wider text-sky-300">Example connection · {selected}</p><p className="mt-2 max-w-4xl text-sm leading-7 text-white/75">{flow.description}</p><p className="mt-3 text-xs text-white/45">Illustrative architecture. No services are connected and no data is read or changed.</p></div></div>;
}
function FlowArrow() { return <div className="flex items-center justify-center text-sky-300" aria-hidden="true"><span className="lg:hidden">↓</span><svg className="hidden h-8 w-8 lg:block" viewBox="0 0 32 20"><path d="M0 10h27m-7-6 7 6-7 6" fill="none" stroke="currentColor" className="architecture-flow" /></svg></div>; }
