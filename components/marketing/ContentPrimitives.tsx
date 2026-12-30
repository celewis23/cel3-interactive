import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/layout/Container";
import { ConversionLink } from "./ConversionLink";
export const primaryButton = "inline-flex items-center justify-center rounded-lg bg-sky-400 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300";
export const secondaryButton = "inline-flex items-center justify-center rounded-lg border border-white/25 px-5 py-3 text-sm font-medium text-white transition-colors hover:border-sky-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300";
export function PageIntro({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return <section className="border-b border-white/10 pt-32 pb-16 md:pt-40 md:pb-20"><Container><Link href="/" className="text-sm text-white/60 hover:text-sky-300">Home</Link><p className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">{eyebrow}</p><h1 className="mt-5 max-w-5xl text-4xl leading-[1.08] font-semibold tracking-tight md:text-6xl">{title}</h1><p className="mt-6 max-w-3xl text-base leading-8 text-white/70 md:text-lg">{description}</p>{children}</Container></section>;
}
export function ContentSection({ id, eyebrow, title, children }: { id?: string; eyebrow?: string; title: string; children: ReactNode }) {
  return <section id={id} className="scroll-mt-28 border-b border-white/10 py-16 md:py-20"><Container>{eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">{eyebrow}</p>}<h2 className="mt-3 max-w-4xl text-3xl font-semibold tracking-tight md:text-4xl">{title}</h2><div className="mt-8">{children}</div></Container></section>;
}
export function BulletList({ items }: { items: string[] }) {
  return <ul className="space-y-3">{items.map(item => <li key={item} className="flex gap-3 text-sm leading-7 text-white/75"><span aria-hidden="true" className="mt-3 h-1 w-1 shrink-0 rounded-full bg-sky-300" /><span>{item}</span></li>)}</ul>;
}
export function ProjectConversation({ projectType }: { projectType?: string }) {
  return <div className="flex flex-wrap items-center gap-4"><ConversionLink href={projectType ? `/build-your-platform?project=${projectType}` : "/build-your-platform"} className={primaryButton} event="platform_builder_start" eventParams={projectType ? { projectType } : undefined}>Start a Project <span aria-hidden="true" className="ml-2">↗</span></ConversionLink><ConversionLink href="/assessment" className="text-sm text-white/70 underline underline-offset-4 hover:text-sky-300" event="assessment_cta_click">Or explore the $150 discovery assessment</ConversionLink></div>;
}
