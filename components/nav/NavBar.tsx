"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Container } from "@/components/layout/Container";
import { Logo } from "@/components/brand/Logo";
import { NAV_LINKS, PILLAR_LINKS } from "@/lib/siteLinks";
import { trackConversion } from "@/lib/marketing/events";
export function NavBar({ navigationOrigin = "" }: { navigationOrigin?: string }) {
  const pathname = usePathname(), rootRef = useRef<HTMLDivElement>(null), capabilityButton = useRef<HTMLButtonElement>(null), mobileButton = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false), [open, setOpen] = useState(false), [capabilitiesOpen, setCapabilitiesOpen] = useState(false);
  const focusFirstCapability = useRef(false);
  useEffect(() => {
    if (!capabilitiesOpen || !focusFirstCapability.current) return;
    const timer = window.setTimeout(() => {
      document.querySelector<HTMLAnchorElement>("#capability-navigation a")?.focus();
      focusFirstCapability.current = false;
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260);
    return () => window.clearTimeout(timer);
  }, [capabilitiesOpen]);
  const href = (path: string) => path.startsWith("/") ? `${navigationOrigin}${path}` : path;
  useEffect(() => { const update = () => setScrolled(window.scrollY > 10); const frame = window.requestAnimationFrame(update); window.addEventListener("scroll", update, { passive: true }); return () => { window.cancelAnimationFrame(frame); window.removeEventListener("scroll", update); }; }, []);
  useEffect(() => { const frame = window.requestAnimationFrame(() => { setOpen(false); setCapabilitiesOpen(false); }); return () => window.cancelAnimationFrame(frame); }, [pathname]);
  useEffect(() => { const close = (event: KeyboardEvent) => { if (event.key !== "Escape") return; if (capabilitiesOpen) { setCapabilitiesOpen(false); capabilityButton.current?.focus(); } if (open) { setOpen(false); mobileButton.current?.focus(); } }; const outside = (event: MouseEvent) => { if (!rootRef.current?.contains(event.target as Node)) setCapabilitiesOpen(false); }; window.addEventListener("keydown", close); document.addEventListener("mousedown", outside); return () => { window.removeEventListener("keydown", close); document.removeEventListener("mousedown", outside); }; }, [capabilitiesOpen, open]);
  useEffect(() => { if (!open) return; const before = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden"; return () => { document.documentElement.style.overflow = before; }; }, [open]);
  return <div ref={rootRef} className="site-navigation fixed inset-x-0 top-0 z-50" data-scrolled={scrolled || open}>
    {open && <button type="button" aria-label="Close navigation backdrop" onClick={() => setOpen(false)} className="fixed inset-0 top-[72px] bg-black/60 lg:hidden" />}
    <header className="site-navigation-bar relative"><Container><div className="flex h-[72px] items-center justify-between gap-5"><Logo className="site-navigation-logo" href={href("/")} />
      <nav aria-label="Main navigation" className="hidden items-center gap-5 lg:flex">
        <div
          className="site-navigation-disclosure relative"
          onPointerEnter={event => { if (event.pointerType === "mouse") setCapabilitiesOpen(true); }}
          onPointerLeave={event => { if (event.pointerType === "mouse" && !event.currentTarget.contains(document.activeElement)) setCapabilitiesOpen(false); }}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setCapabilitiesOpen(false); }}
        >
          <button
            ref={capabilityButton}
            type="button"
            aria-expanded={capabilitiesOpen}
            aria-controls="capability-navigation"
            onClick={() => setCapabilitiesOpen(value => !value)}
            onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); if (capabilitiesOpen) document.querySelector<HTMLAnchorElement>("#capability-navigation a")?.focus(); else { focusFirstCapability.current = true; setCapabilitiesOpen(true); } } }}
            className="site-navigation-link inline-flex items-center gap-1 py-3 text-sm"
          >
            Capabilities
            <svg className="site-navigation-chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="capability-navigation" inert={!capabilitiesOpen} aria-hidden={!capabilitiesOpen} data-open={capabilitiesOpen} className="site-navigation-drawer absolute left-0 top-full w-[360px]">
            <div className="site-navigation-panel rounded-xl p-2 shadow-xl"><ul>{PILLAR_LINKS.map(link => <li key={link.href}><Link href={href(link.href)} aria-current={pathname === link.href ? "page" : undefined} className="site-navigation-mobile-link block rounded-lg border-0 px-4 py-3 text-sm" onClick={() => setCapabilitiesOpen(false)}>{link.label}</Link></li>)}</ul></div>
          </div>
        </div>
        {NAV_LINKS.filter(link => link.label !== "Capabilities").map(link => <Link key={link.href} href={href(link.href)} aria-current={pathname === link.href ? "page" : undefined} className="site-navigation-link py-3 text-sm">{link.label}</Link>)}
        <Link href={href("/build-your-platform")} onClick={() => trackConversion("platform_builder_start")} className="site-navigation-cta rounded-lg px-4 py-2.5 text-sm font-semibold">Start a Project</Link>
      </nav>
      <button ref={mobileButton} type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen(value => !value)} className="site-navigation-toggle flex h-10 w-10 items-center justify-center rounded-lg lg:hidden"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">{open ? <path d="m6 6 12 12M6 18 18 6" /> : <path d="M4 6h16M4 12h16M4 18h16" />}</svg></button>
    </div></Container>
    {open && <nav id="mobile-navigation" aria-label="Mobile navigation" className="site-navigation-panel max-h-[calc(100dvh-72px)] overflow-y-auto border-x-0 border-b-0 px-6 py-6 lg:hidden"><div className="mx-auto max-w-6xl"><p className="site-navigation-muted mb-3 text-xs uppercase tracking-widest">Capabilities</p><ul className="space-y-1">{PILLAR_LINKS.map(link => <li key={link.href}><Link href={href(link.href)} onClick={() => setOpen(false)} className="site-navigation-mobile-link block rounded-lg border-0 px-3 py-3 text-sm">{link.label}</Link></li>)}</ul><div className="mt-5 grid grid-cols-2 gap-2 border-t border-[var(--nav-border)] pt-4">{NAV_LINKS.filter(link => link.label !== "Capabilities").map(link => <Link key={link.href} href={href(link.href)} onClick={() => setOpen(false)} className="site-navigation-mobile-link rounded-lg px-3 py-3 text-sm">{link.label}</Link>)}</div><Link href={href("/build-your-platform")} onClick={() => { setOpen(false); trackConversion("platform_builder_start"); }} className="site-navigation-cta mt-5 block rounded-lg px-4 py-3 text-center text-sm font-semibold">Start a Project</Link><div className="mt-5 flex flex-wrap gap-5 text-xs"><Link className="site-navigation-link" href="https://apps.cel3interactive.com">App Hub</Link><Link className="site-navigation-link" href={href("/portal")}>Client Portal</Link><Link className="site-navigation-link" href={href("/assessment")} onClick={() => trackConversion("assessment_cta_click")}>Discovery assessment</Link></div></div></nav>}
    </header>
  </div>;
}
