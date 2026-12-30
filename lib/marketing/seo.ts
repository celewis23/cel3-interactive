import type { Metadata } from "next";
export const SITE_ORIGIN = "https://www.cel3interactive.com";
export function pageMetadata(title: string, description: string, path: string): Metadata {
  const url = `${SITE_ORIGIN}${path}`;
  return {
    title: { absolute: `${title} | CEL3 Interactive` }, description, alternates: { canonical: url },
    openGraph: { type: "website", title, description, url, siteName: "CEL3 Interactive" },
    twitter: { card: "summary_large_image", title, description },
  };
}
export function breadcrumbData(items: { name: string; path: string }[]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: `${SITE_ORIGIN}${item.path}` })) };
}
export function jsonLd(value: unknown) { return JSON.stringify(value).replace(/</g, "\\u003c"); }
