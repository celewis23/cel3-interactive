import { Suspense } from "react";
import { Container } from "@/components/layout/Container";
import HomeSuccessBanner from "@/components/homeSuccess/HomeSuccessBanner";
import { IntelligencePreview } from "@/components/marketing/IntelligencePreview";
import { ConversionLink } from "@/components/marketing/ConversionLink";
import { primaryButton, secondaryButton } from "@/components/marketing/ContentPrimitives";
export function Hero() {
  return <section id="top" className="border-b border-white/10 bg-black pt-32 pb-16 md:pt-40 md:pb-24"><Container><Suspense fallback={null}><HomeSuccessBanner /></Suspense><div className="grid items-center gap-12 lg:grid-cols-[1.12fr_1fr]">
    <div><p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">Custom Software · Business Intelligence · AI</p><h1 className="mt-5 max-w-3xl text-4xl leading-[1.08] font-semibold tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">We build the software that moves your business forward.</h1><p className="mt-6 max-w-2xl text-base leading-8 text-white/75 md:text-lg">Custom business intelligence platforms, enterprise applications, intelligent automation, and digital experiences engineered around the way your business operates.</p><p className="mt-5 max-w-xl text-sm leading-7 text-white/60">Connect your systems. Understand your data. Streamline your operations. Make better decisions.</p><div className="mt-8 flex flex-wrap gap-3"><a href="#capabilities" className={primaryButton}>Explore Our Capabilities</a><a href="#work" className={secondaryButton}>View Our Work</a></div><p className="mt-5 text-xs leading-6 text-white/55">Have a specific challenge? <ConversionLink href="/assessment" event="assessment_cta_click" className="text-sky-200 underline underline-offset-4">Start with the existing $150 discovery assessment.</ConversionLink></p></div>
    <IntelligencePreview />
  </div><p className="mt-12 max-w-3xl border-l border-sky-300/50 pl-5 text-lg leading-8 text-white/80">We build software around the way your business actually operates.</p></Container></section>;
}
