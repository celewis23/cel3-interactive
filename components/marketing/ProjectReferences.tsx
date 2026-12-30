import Link from "next/link";
import { workCatalogProjects } from "@/lib/workCatalog";
import { workEvidence } from "@/lib/marketing/workEvidence";
export function ProjectReferences({ slugs }: { slugs: string[] }) {
  return <div className="grid gap-4 md:grid-cols-3">{slugs.map(slug => {
    const project = workCatalogProjects.find(item => item.slug === slug), evidence = workEvidence[slug];
    if (!project || !evidence) return null;
    return <Link key={slug} href={`/work/${slug}`} className="group rounded-xl border border-white/15 bg-white/[0.025] p-5 transition-colors hover:border-sky-300/60"><p className="text-[11px] font-medium uppercase tracking-wider text-sky-300">{evidence.classification}</p><h3 className="mt-3 text-lg font-semibold group-hover:text-sky-200">{project.title}</h3><p className="mt-3 text-sm leading-7 text-white/65">{evidence.challenge}</p><p className="mt-5 text-xs text-white/50">{evidence.status}</p><span className="mt-4 inline-block text-sm text-sky-300">Explore the project →</span></Link>;
  })}</div>;
}
