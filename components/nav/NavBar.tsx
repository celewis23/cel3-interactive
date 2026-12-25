"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Container } from "../layout/Container";
import { NAV_LINKS } from "@/lib/siteLinks";
import { Logo } from "../brand/Logo";

export function NavBar() {
  const [active, setActive] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // keep nav links consistent (exclude Fit from the inline list)
  const links = useMemo(
    () => NAV_LINKS.filter((l) => l.label !== "Fit").map((link) => ({
      ...link,
      href: link.href.startsWith("/")
        ? `https://www.cel3interactive.com${link.href}`
        : link.href,
    })),
    []
  );

  useEffect(() => {
    const onScroll = () => setActive(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menu when route changes
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setOpen(false));
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  // Escape to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Lock body scroll when menu is open
  useEffect(() => {
    if (!open) {
      document.documentElement.style.overflow = "";
      return;
    }
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const headerClass = "site-navigation-bar";

  function handleLogoClick(event: MouseEvent<HTMLAnchorElement>) {
    if (pathname !== "/" || window.location.hostname !== "www.cel3interactive.com") return;
    event.preventDefault();
    setOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="site-navigation fixed inset-x-0 top-0 z-50" data-scrolled={active || open}>
      {/* Backdrop (tap to close) — rendered first so it sits below the panel */}
      {open ? (
        <button
          type="button"
          aria-label="Close menu backdrop"
          onClick={() => setOpen(false)}
          className="md:hidden fixed inset-0 top-[72px] bg-black/40"
        />
      ) : null}

      <div className={headerClass}>
        <Container>
          <div className="flex items-center justify-between py-4">
            <div className="text-white font-semibold tracking-tight">
              <Logo className="site-navigation-logo" href="https://www.cel3interactive.com" onClick={handleLogoClick} />
            </div>

            {/* Desktop nav */}
            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-7">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="site-navigation-link text-sm"
                >
                  {l.label}
                </Link>
              ))}

              <Link
                href="https://www.cel3interactive.com/#fit"
                className="site-navigation-cta text-sm rounded-full px-4 py-2"
              >
                Start Discovery
              </Link>
            </nav>

            {/* Mobile toggle */}
            <div className="md:hidden flex items-center gap-2">
              <button
                type="button"
                aria-label={open ? "Close menu" : "Open menu"}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className={[
                  "site-navigation-toggle relative h-10 w-10 rounded-full",
                  "hover:bg-white/10 left-[-25px]",
                  "focus:outline-none focus:ring-2 focus:ring-white/15",
                ].join(" ")}
              >
                {/* Hamburger / Close icon */}
                <span className="sr-only">{open ? "Close" : "Menu"}</span>
                <div className="absolute left-1/2 top-1/2 w-5 -translate-x-1/2 -translate-y-1/2">
                  <span
                    className={[
                      "block h-[2px] w-5 rounded-full bg-current transition-transform duration-200",
                      open ? "translate-y-[6px] rotate-45" : "translate-y-0 rotate-0",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "mt-[5px] block h-[2px] w-5 rounded-full bg-current transition-opacity duration-200",
                      open ? "opacity-0" : "opacity-100",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "mt-[5px] block h-[2px] w-5 rounded-full bg-current transition-transform duration-200",
                      open ? "-translate-y-[6px] -rotate-45" : "translate-y-0 rotate-0",
                    ].join(" ")}
                  />
                </div>

                {/* tiny “signal” dot */}
                <span
                  className={[
                    "absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full",
                    open ? "bg-[rgb(var(--accent))]" : "bg-white/20",
                  ].join(" ")}
                />
              </button>
            </div>
          </div>
        </Container>

        {/* Mobile panel */}
        <div
          className={[
            "md:hidden overflow-hidden transition-[max-height,opacity] duration-200",
            open ? "max-h-[520px] opacity-100" : "max-h-0 opacity-0",
          ].join(" ")}
        >
          <Container>
            <div className="pb-5">
              <div className="site-navigation-panel rounded-2xl p-4">
                {/* subtle top sweep */}
                <div className="relative h-px w-full bg-white/10 overflow-hidden rounded-full">
                  <div
                    className="absolute inset-y-0 -left-24 w-24 opacity-60"
                    style={{
                      background:
                        "linear-gradient(to right, transparent, rgba(var(--accent),0.55), transparent)",
                      animation: open ? "navSweep 2.4s linear infinite" : "none",
                    }}
                  />
                </div>

                <div className="mt-4 grid gap-2">
                  {links.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className={[
                        "site-navigation-mobile-link rounded-xl px-4 py-3",
                        "text-sm",
                        "flex items-center justify-between",
                      ].join(" ")}
                    >
                      <span>{l.label}</span>
                      <span className="site-navigation-muted text-xs tracking-[0.22em] uppercase">
                        open
                      </span>
                    </Link>
                  ))}
                </div>

                <Link
                  href="https://www.cel3interactive.com/#fit"
                  onClick={() => setOpen(false)}
                  className={[
                    "mt-4 block text-center rounded-full px-5 py-3 text-sm",
                    "site-navigation-cta",
                    "hover:bg-[rgba(var(--accent),0.95)] hover:border-transparent",
                  ].join(" ")}
                >
                  Start Discovery
                </Link>
              </div>
            </div>
          </Container>

          <style>{`
            @keyframes navSweep {
              0% { transform: translateX(0); opacity: 0; }
              15% { opacity: .55; }
              50% { opacity: .75; }
              85% { opacity: .55; }
              100% { transform: translateX(520px); opacity: 0; }
            }
          `}</style>
        </div>
      </div>

    </div>
  );
}
