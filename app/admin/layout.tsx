import type { Metadata } from "next";
import AdminShell from "./AdminShell";
import PwaInstall from "@/components/apps/PwaInstall";

export const metadata: Metadata = {
  manifest: "/admin/manifest.webmanifest",
  appleWebApp: { capable: true, title: "CEL3 Backoffice", statusBarStyle: "black-translucent" },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell><PwaInstall owner />{children}</AdminShell>;
}
