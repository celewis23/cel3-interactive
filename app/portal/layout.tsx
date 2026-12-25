import type { Metadata } from "next";
import PwaInstall from "@/components/apps/PwaInstall";

export const metadata: Metadata = {
  title: "Client Portal — CEL3 Interactive",
  description: "Your dedicated client portal",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "CEL3 Portal", statusBarStyle: "black-translucent" },
};

export default function PortalRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#0d0d0d] text-white"><PwaInstall />{children}</div>;
}
