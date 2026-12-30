"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { NavBar } from "@/components/nav/NavBar";
import Footer from "@/components/sections/Footer";

const CHROME_EXCLUDED_PREFIXES = [
  "/admin",
  "/portal",
  "/forms",
  "/contracts",
  "/estimates",
  "/downloads",
  "/mockups/riversiderally",
];

function shouldShowSiteChrome(pathname: string) {
  return !CHROME_EXCLUDED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function SiteChrome({ children, navigationOrigin }: { children: ReactNode; navigationOrigin?: string }) {
  const pathname = usePathname() || "/";

  if (!shouldShowSiteChrome(pathname)) return <>{children}</>;

  return (
    <MotionProvider>
      <div className="site-chrome min-h-screen bg-black text-white">
        <NavBar navigationOrigin={navigationOrigin} />
        {children}
        <Footer navigationOrigin={navigationOrigin} />
      </div>
    </MotionProvider>
  );
}
