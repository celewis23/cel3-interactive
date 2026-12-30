"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import PortalAssistant from "@/components/portal/PortalAssistant";
import PortalAppControls from "@/components/portal/PortalAppControls";
import IosPushPrompt from "@/components/portal/IosPushPrompt";
import DateInputAutoPicker from "@/components/shared/DateInputAutoPicker";

const NAV = [
  { label: "Get Started", href: "/portal/onboarding" },
  { label: "Dashboard", href: "/portal" },
  { label: "Projects", href: "/portal/projects" },
  { label: "Files", href: "/portal/files" },
  { label: "Messages", href: "/portal/messages" },
  { label: "Newsletters", href: "/portal/newsletters" },
  { label: "Requests", href: "/portal/requests" },
  { label: "Invoices", href: "/portal/invoices" },
  { label: "Estimates", href: "/portal/estimates" },
  { label: "Contracts", href: "/portal/contracts" },
  { label: "Appointments", href: "/portal/appointments" },
];

export default function PortalShell({
  user,
  children,
}: {
  user: {
    name: string | null;
    company: string | null;
    email: string;
    siteUrl?: string | null;
    managementUrl?: string | null;
    profileImageUrl?: string | null;
  };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    return window.localStorage.getItem("cel3-portal-theme") === "light" ? "light" : "dark";
  });
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState(user.profileImageUrl ?? null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-portal-theme", theme);
    window.localStorage.setItem("cel3-portal-theme", theme);
  }, [theme]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    function handleProfileImageUpdated(event: Event) {
      const detail = (event as CustomEvent<{ profileImageUrl?: string | null }>).detail;
      setProfileImageUrl(detail?.profileImageUrl ?? null);
    }
    window.addEventListener("cel3-profile-image-updated", handleProfileImageUpdated);
    return () => window.removeEventListener("cel3-profile-image-updated", handleProfileImageUpdated);
  }, []);

  async function handleLogout() {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration("/portal/").catch(() => null);
      const subscription = await registration?.pushManager.getSubscription().catch(() => null);
      if (subscription) {
        await fetch("/api/portal/notifications/push", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => null);
        await subscription.unsubscribe().catch(() => null);
      }
    }
    await fetch("/api/portal/auth/logout", { method: "POST" });
    router.push("/portal/auth/login");
  }

  useEffect(() => {
    let cancelled = false;
    async function loadUnread() {
      try {
        const res = await fetch("/api/messages/unread-count", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setUnreadMessages(data.count ?? 0);
      } catch {
        // ignore polling failures
      }
    }
    void loadUnread();
    const id = window.setInterval(loadUnread, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const initials = (user.name ?? user.company ?? user.email)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";

  function profileAvatar(className: string, textClassName = "text-sm") {
    return (
      <span className={`${className} flex items-center justify-center overflow-hidden rounded-full bg-sky-500/15 text-sky-400 font-semibold ${textClassName}`}>
        {profileImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profileImageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          initials
        )}
      </span>
    );
  }

  const shellClass = theme === "light"
    ? "portal-theme-light min-h-screen bg-[#f3f2ee] text-[#111111] flex flex-col"
    : "portal-theme-dark min-h-screen bg-[#0d0d0d] text-white flex flex-col";
  const headerClass = theme === "light"
    ? "border-b border-black/10 bg-[#f7f6f2]/95 backdrop-blur-sm flex-shrink-0"
    : "border-b border-white/8 bg-[#0a0a0a] flex-shrink-0";
  const mobileHeaderClass = theme === "light"
    ? "md:hidden border-b border-black/10 bg-[#f7f6f2] px-4 py-2"
    : "md:hidden border-b border-white/8 bg-[#0a0a0a] px-4 py-2";
  const brandClass = theme === "light" ? "text-sm font-semibold text-[#111111] flex-shrink-0" : "text-sm font-semibold text-white flex-shrink-0";
  const iconButtonClass = theme === "light"
    ? "w-10 h-10 rounded-full border border-black/10 bg-white/70 text-[#111111] hover:bg-white transition-colors flex items-center justify-center"
    : "w-10 h-10 rounded-full border border-white/10 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center";
  const menuClass = theme === "light"
    ? "absolute right-0 top-full z-[1000] mt-3 w-72 rounded-2xl border border-black/10 bg-white/95 shadow-[0_24px_80px_rgba(0,0,0,0.12)] backdrop-blur-xl overflow-hidden"
    : "absolute right-0 top-full z-[1000] mt-3 w-72 rounded-2xl border border-white/10 bg-[#101010]/95 shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl overflow-hidden";
  const rowClass = theme === "light"
    ? "flex items-center gap-3 px-4 py-3 text-sm text-[#111111] hover:bg-black/5 transition-colors"
    : "flex items-center gap-3 px-4 py-3 text-sm text-white hover:bg-white/5 transition-colors";
  const mutedClass = theme === "light" ? "text-black/50" : "text-white/40";

  function openMenu() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMenuOpen(true);
  }

  function closeMenuSoon() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setMenuOpen(false);
      closeTimerRef.current = null;
    }, 320);
  }

  return (
    <div className={`portal-shell ${shellClass}`}>
      <DateInputAutoPicker />

      {/* Top bar */}
      <header className={headerClass}>
        <div className="max-w-[1800px] mx-auto px-4 lg:px-10 h-14 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 md:grid-cols-[minmax(9rem,1fr)_minmax(0,max-content)_minmax(9rem,1fr)]">
            <Link href="/portal" className={brandClass}>
              CEL3 <span className="text-sky-400">Interactive</span>
            </Link>
          <div className="hidden min-w-0 overflow-x-auto md:block">
            <nav aria-label="Client portal navigation" className="flex w-max min-w-full items-center justify-center gap-0.5">
              {NAV.map((item) => {
                const isActive =
                  item.href === "/portal"
                    ? pathname === "/portal"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      isActive
                        ? "bg-sky-500/10 text-sky-400"
                        : theme === "light"
                          ? "text-black/60 hover:text-black hover:bg-black/5"
                          : "text-white/50 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.href === "/portal/messages" && unreadMessages > 0 && (
                      <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-bold text-black">
                        {unreadMessages > 99 ? "99+" : unreadMessages}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setTheme((prev) => prev === "dark" ? "light" : "dark")}
              className={iconButtonClass}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1.5m0 15V21m9-9h-1.5m-15 0H3m15.364 6.364-1.06-1.06M6.697 6.697 5.636 5.636m12.728 0-1.06 1.061M6.697 17.303l-1.061 1.06M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0Z" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3c-.008.116-.01.233-.01.35A7.5 7.5 0 0018.65 10.8c.117 0 .234-.002.35-.01Z" />
                </svg>
              )}
            </button>
            <div
              ref={menuRef}
              className="relative"
              onMouseEnter={openMenu}
              onMouseLeave={closeMenuSoon}
            >
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`${iconButtonClass} overflow-hidden`}
                aria-label="Open account menu"
              >
                {profileAvatar("w-full h-full")}
              </button>

              {menuOpen && (
                <div className={menuClass} onMouseEnter={openMenu} onMouseLeave={closeMenuSoon}>
                  <div className={`px-4 py-4 border-b ${theme === "light" ? "border-black/8" : "border-white/8"}`}>
                    <div className="flex items-center gap-3">
                      {profileAvatar("w-11 h-11", "text-base")}
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${theme === "light" ? "text-[#111111]" : "text-white"}`}>
                          {user.name ?? user.company ?? "Portal Account"}
                        </p>
                        <p className={`text-xs truncate ${mutedClass}`}>{user.email}</p>
                      </div>
                    </div>
                  </div>

                  <div className="py-2">
                    {user.managementUrl && (
                      <Link href="/portal/manage-site" target="_blank" className={rowClass}>
                        <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5h15m-13.5-3.75L17.25 4.5m-8.25 0h8.25v8.25" />
                        </svg>
                        <span>Manage Site</span>
                      </Link>
                    )}
                    {user.siteUrl && (
                      <a href={user.siteUrl} target="_blank" rel="noopener noreferrer" className={rowClass}>
                        <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                        </svg>
                        <span>Open Site</span>
                      </a>
                    )}
                    <Link href="/portal/settings" className={rowClass}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 12h9.75m-9.75 6h9.75M3.75 6h.008v.008H3.75V6Zm0 6h.008v.008H3.75V12Zm0 6h.008v.008H3.75V18Z" />
                      </svg>
                      <span>Settings</span>
                    </Link>
                    <Link href="/portal/privacy" className={rowClass}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 9h10.5A2.25 2.25 0 0019.5 17.25v-4.5A2.25 2.25 0 0017.25 10.5H6.75A2.25 2.25 0 004.5 12.75v4.5A2.25 2.25 0 006.75 19.5Z" />
                      </svg>
                      <span>Privacy</span>
                    </Link>
                    <PortalAppControls rowClass={rowClass} />
                    <div className={`px-4 py-3 border-t mt-2 ${theme === "light" ? "border-black/8" : "border-white/8"}`}>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className={`w-full flex items-center gap-3 text-left text-sm transition-colors ${theme === "light" ? "text-[#111111] hover:text-sky-600" : "text-white hover:text-sky-300"}`}
                      >
                        <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                        </svg>
                        <span>Log out</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile nav */}
      <div className={mobileHeaderClass}>
        <nav aria-label="Client portal navigation" className="overflow-x-auto">
        <div className="flex w-max min-w-full justify-center gap-1">
          {NAV.map((item) => {
            const isActive =
              item.href === "/portal"
                ? pathname === "/portal"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors flex-shrink-0 ${
                  isActive
                    ? "bg-sky-500/10 text-sky-400"
                    : theme === "light"
                      ? "text-black/60 hover:text-black hover:bg-black/5"
                      : "text-white/50 hover:text-white hover:bg-white/5"
                }`}
              >
                <span>{item.label}</span>
                {item.href === "/portal/messages" && unreadMessages > 0 && (
                  <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-bold text-black">
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
        </nav>
      </div>

      <main className="flex-1 max-w-[1800px] w-full mx-auto px-4 lg:px-10 py-8">{children}</main>
      <PortalAssistant />
      <IosPushPrompt />
    </div>
  );
}
