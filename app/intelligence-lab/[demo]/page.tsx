import Link from "next/link";
import { notFound } from "next/navigation";
import { demos, getDemo } from "@/lib/intelligence/catalog";
import { demoIds, isDemoId } from "@/lib/intelligence/model";
import { pageMetadata, breadcrumbData, jsonLd } from "@/lib/marketing/seo";
import { PageIntro } from "@/components/marketing/ContentPrimitives";
import { IntelligenceDashboard } from "@/components/intelligence/IntelligenceDashboard";
type Props = { params: Promise<{ demo: string }> };
export function generateStaticParams() { return demoIds.map(demo => ({ demo })); }
export async function generateMetadata({ params }: Props) { const { demo: id } = await params; if (!isDemoId(id)) notFound(); const demo = getDemo(id); return pageMetadata(`${demo.title} Demo`, `${demo.description} Interactive demonstration using simulated data.`, `/intelligence-lab/${id}`); }
export default async function Page({ params }: Props) {
  const { demo: id } = await params; if (!isDemoId(id)) notFound(); const demo = getDemo(id);
  return <main className="marketing-site min-h-screen bg-[#070c14] text-white"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbData([{ name: "Home", path: "/" }, { name: "Intelligence Lab", path: "/intelligence-lab" }, { name: demo.title, path: `/intelligence-lab/${id}` }])) }} /><PageIntro eyebrow="Intelligence Lab · Synthetic data" title={demo.title} description={demo.description} /><div className="mx-auto max-w-[1440px] px-5 py-6"><nav aria-label="Intelligence demonstrations" className="flex flex-wrap gap-2">{demos.map(item => <Link key={item.id} aria-current={item.id === id ? "page" : undefined} href={`/intelligence-lab/${item.id}`} className={`rounded-lg border px-3 py-2 text-xs ${item.id === id ? "border-sky-300/60 bg-sky-300/10 text-sky-100" : "border-white/15 text-white/65 hover:border-white/40"}`}>{item.title}</Link>)}</nav></div><IntelligenceDashboard key={id} demoId={id} /></main>;
}
