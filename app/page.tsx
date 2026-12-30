import { Hero } from "@/components/hero/Hero";
import { HomeArchitecture, HomeBusinessChallenges, HomeCapabilities, HomeIndustries, HomeProcess, HomeSoftwareWork } from "@/components/marketing/HomeSections";
import { ContentSection, primaryButton } from "@/components/marketing/ContentPrimitives";
import FitSectionClient from "@/components/sections/FitSectionClient";
import { BRAND_STATEMENT } from "@/lib/marketing/capabilities";
import { SITE_ORIGIN, jsonLd, pageMetadata } from "@/lib/marketing/seo";
export const metadata = pageMetadata("Custom Software & Business Intelligence Development", "CEL3 Interactive is a Richmond, VA software development company specializing in custom business intelligence platforms, enterprise applications, business operations systems, AI automation, and web experiences.", "/");
export default function Page() {
  return <main className="marketing-site min-h-screen bg-black text-white"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "Organization", name: "CEL3 Interactive", url: SITE_ORIGIN, description: BRAND_STATEMENT }) }} /><Hero /><HomeBusinessChallenges /><HomeCapabilities /><HomeArchitecture /><HomeSoftwareWork /><HomeIndustries /><HomeProcess /><ContentSection eyebrow="Start with the business challenge" title="Let's build the system your business actually needs."><p className="max-w-3xl text-base leading-8 text-white/70">Whether you need a custom intelligence platform, a modernized enterprise application, or a fully connected business operating system, CEL3 Interactive can help you turn your requirements into working software.</p><a href="#fit" className={`${primaryButton} mt-7`}>Start a Conversation</a></ContentSection><FitSectionClient /></main>;
}
