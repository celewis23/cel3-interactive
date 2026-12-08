"use client";
import { useState } from "react";
import { Moon, Sun } from "lucide-react";
export default function HubTheme({ children }: { children: React.ReactNode }) {
  const [light, setLight] = useState(false);
  return (
    <div
      className="hub-surface min-h-screen pt-28 pb-20"
      data-hub-theme={light ? "light" : "dark"}
    >
      <div className="mx-auto mb-5 flex max-w-6xl justify-end px-6">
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
