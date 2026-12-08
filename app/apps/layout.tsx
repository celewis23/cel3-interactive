import HubTheme from "@/components/apps/HubTheme";
import "./hub.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <HubTheme>{children}</HubTheme>;
}
