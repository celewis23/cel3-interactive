"use client";
import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const hubLinks = [
  { label: "All Apps", query: "" },
  { label: "Android", query: "platform=android" },
  { label: "Windows", query: "platform=windows" },
  { label: "Web Apps", query: "platform=web" },
  { label: "New Releases", query: "sort=new" },
  { label: "Recently Updated", query: "sort=updated" },
];

export default function HubTheme({ children }: { children: React.ReactNode }) {
  const [light, setLight] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isCollection = pathname === "/" || pathname === "/apps";
  return (
    <div
      className="hub-surface min-h-screen pt-28 pb-20"
      data-hub-theme={light ? "light" : "dark"}
    >
      <div className="mx-auto mb-6 flex max-w-6xl flex-wrap items-center gap-4 px-6">
        <nav aria-label="App Hub" className="flex flex-1 flex-wrap items-center justify-start gap-2">
          {hubLinks.map(({ label, query }) => {
            const filter = new URLSearchParams(query);
            const next = new URLSearchParams(isCollection ? searchParams.toString() : "");
            filter.forEach((value, key) => next.set(key, value));
            const target = query ? next.toString() : "";
            const selected = isCollection && (query
              ? [...filter].every(([key, value]) => searchParams.get(key) === value)
              : searchParams.size === 0);
            return (
              <Link
                key={label}
                href={`/apps${target ? `?${target}` : ""}`}
                aria-current={selected ? "page" : undefined}
                className={`hub-nav-link rounded-full px-4 py-2 text-sm font-medium ${selected ? "hub-nav-active" : "hub-muted"}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <button
          aria-label={`Use ${light ? "dark" : "light"} theme`}
          onClick={() => setLight(!light)}
          className="hub-outline flex items-center gap-2 rounded-full px-3 py-2 text-sm"
        >
          {light ? <Moon size={16} /> : <Sun size={16} />}{" "}
          {light ? "Dark" : "Light"}
        </button>
      </div>
      {children}
    </div>
  );
}
