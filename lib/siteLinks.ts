import { capabilities } from "@/lib/marketing/capabilities";
export type NavLink = { href: string; label: string };

export const NAV_LINKS: NavLink[] = [
  { href: "/#capabilities", label: "Capabilities" },
  { href: "/industries", label: "Industries" },
  { href: "/work", label: "Our Work" },
  { href: "/intelligence-lab", label: "Intelligence Lab" },
  { href: "/#approach", label: "Approach" },
];

export const PILLAR_LINKS: NavLink[] = capabilities.map(capability => ({ label: capability.navTitle, href: capability.path }));
