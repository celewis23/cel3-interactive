"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import LiveTimer from "@/components/admin/time/LiveTimer";
import AIAssistant from "@/components/admin/ai/AIAssistant";
import AdminNotificationManager from "@/components/admin/notifications/AdminNotificationManager";
import DateInputAutoPicker from "@/components/shared/DateInputAutoPicker";

interface CurrentUser {
  name: string;
  email: string;
  roleName: string;
  isOwner: boolean;
  profileImageUrl: string | null;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const TEAM_NAV: NavItem = {
  label: "Team",
  href: "/admin/announcements",
  icon: (
    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
    </svg>
  ),
};

const NAV: NavItem[] = [
  {
    label: "App Hub",
    href: "/admin/apps",
    icon: <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>,
  },
  {
    label: "Dashboard",
    href: "/admin",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
      </svg>
    ),
  },
  {
    label: "Projects",
    href: "/admin/projects",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25v1.5M12 9v3.75m3-6v6" />
      </svg>
    ),
  },
  {
    label: "Pipeline",
    href: "/admin/pipeline",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 4.5h14.25M3 9h9.75M3 13.5h9.75m4.5-4.5v12m0 0l-3.75-3.75M17.25 21L21 17.25" />
      </svg>
    ),
  },
  {
    label: "Lead Intelligence",
    href: "/admin/lead-intelligence",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 5.25h16.5M3.75 12h16.5M3.75 18.75h16.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 5.25v13.5M16.5 5.25v13.5M9.75 12a2.25 2.25 0 104.5 0 2.25 2.25 0 00-4.5 0z" />
      </svg>
    ),
  },
  {
    label: "Platform Leads",
    href: "/admin/leads/platform-builder",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 6.75A2.25 2.25 0 016.75 4.5h10.5a2.25 2.25 0 012.25 2.25v10.5a2.25 2.25 0 01-2.25 2.25H6.75a2.25 2.25 0 01-2.25-2.25V6.75z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 9h7.5M8.25 12h5.5M8.25 15h3.5" />
      </svg>
    ),
  },
  {
    label: "Fit Requests",
    href: "/admin/fit-requests",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75l2.25 2.25L15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    label: "Estimates",
    href: "/admin/estimates",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
      </svg>
    ),
  },
  {
    label: "Email",
    href: "/admin/email",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
      </svg>
    ),
  },
  {
    label: "Drive",
    href: "/admin/drive",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
      </svg>
    ),
  },
  {
    label: "Photos",
    href: "/admin/photos",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
      </svg>
    ),
  },
  {
    label: "Calendar",
    href: "/admin/calendar",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5m-9-6h.008v.008H12V9.75zm0 3h.008v.008H12v-.008zm0 3h.008v.008H12v-.008zm2.25-6h.008v.008H14.25V9.75zm0 3h.008v.008H14.25v-.008zm0 3h.008v.008H14.25v-.008zm2.25-6h.008v.008H16.5V9.75zm0 3h.008v.008H16.5v-.008zm0 3h.008v.008H16.5v-.008zm-6.75-6h.008v.008H9.75V9.75zm0 3h.008v.008H9.75v-.008zm0 3h.008v.008H9.75v-.008zm-2.25 6h.008v.008H7.5v-.008zm0-3h.008v.008H7.5V15zm0-3h.008v.008H7.5V12z" />
      </svg>
    ),
  },
  {
    label: "Tasks",
    href: "/admin/tasks",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75h9m-9 5.25h9m-9 5.25h9M6 7.5h.008v.008H6V7.5zm0 5.25h.008v.008H6v-.008zm0 5.25h.008v.008H6v-.008z" />
      </svg>
    ),
  },
  {
    label: "Meet",
    href: "/admin/meet",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
      </svg>
    ),
  },
  {
    label: "Chat",
    href: "/admin/chat",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
      </svg>
    ),
  },
  {
    label: "Messages",
    href: "/admin/messages",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3h5.25m-8.25 8.25h15A2.25 2.25 0 0021 17.25V6.75A2.25 2.25 0 0018.75 4.5H5.25A2.25 2.25 0 003 6.75v10.5A2.25 2.25 0 005.25 19.5Zm0 0-2.25 2.25" />
      </svg>
    ),
  },
  {
    label: "Newsletters",
    href: "/admin/newsletters",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 5.25A2.25 2.25 0 016.75 3h10.5a2.25 2.25 0 012.25 2.25v13.5A2.25 2.25 0 0117.25 21H6.75a2.25 2.25 0 01-2.25-2.25V5.25z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 7.5h7.5M8.25 11.25h7.5M8.25 15h4.5" />
      </svg>
    ),
  },
  {
    label: "Campaigns",
    href: "/admin/campaigns",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51-4.66-2.51m0 0-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0-4.661 2.51m16.5 1.615a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.981l7.5-4.039a2.25 2.25 0 012.134 0l7.5 4.039a2.25 2.25 0 011.183 1.98V19.5Z" />
      </svg>
    ),
  },
  {
    label: "Clients",
    href: "/admin/contacts",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
      </svg>
    ),
  },
  {
    label: "Mockups",
    href: "/admin/mockups",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42" />
      </svg>
    ),
  },
  {
    label: "Case Studies",
    href: "/admin/case-studies",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
      </svg>
    ),
  },
  {
    label: "Site Content",
    href: "/admin/content",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
      </svg>
    ),
  },
  {
    label: "Web Traffic",
    href: "/admin/traffic",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m-18.432 0A8.959 8.959 0 013 12c0-1.605.42-3.113 1.157-4.418" />
      </svg>
    ),
  },
  {
    label: "Portal Users",
    href: "/admin/portal-users",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
      </svg>
    ),
  },
  {
    label: "Client Sites",
    href: "/admin/client-sites",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m-18.432 0A8.959 8.959 0 013 12c0-1.605.42-3.113 1.157-4.418" />
      </svg>
    ),
  },
  {
    label: "Client Requests",
    href: "/admin/portal-requests",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3h5.25m-8.25 8.25h15A2.25 2.25 0 0 0 21 17.25V6.75A2.25 2.25 0 0 0 18.75 4.5H5.25A2.25 2.25 0 0 0 3 6.75v10.5A2.25 2.25 0 0 0 5.25 19.5Zm0 0-2.25 2.25" />
      </svg>
    ),
  },
  {
    label: "Staff",
    href: "/admin/staff",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
      </svg>
    ),
  },
  {
    label: "Onboarding",
    href: "/admin/onboarding",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    label: "Time",
    href: "/admin/time",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
      </svg>
    ),
  },
  {
    label: "Notes",
    href: "/admin/notes",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
      </svg>
    ),
  },
  {
    label: "Expenses",
    href: "/admin/expenses",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
  },
  {
    label: "Contracts",
    href: "/admin/contracts",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
      </svg>
    ),
  },
  {
    label: "Billing",
    href: "/admin/billing",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 21z" />
      </svg>
    ),
  },
  {
    label: "Forms",
    href: "/admin/forms",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
      </svg>
    ),
  },
  {
    label: "Integrations",
    href: "/admin/integrations",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
      </svg>
    ),
  },
  {
    label: "API Access",
    href: "/admin/api-access",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
      </svg>
    ),
  },
  {
    label: "Automations",
    href: "/admin/automations",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    ),
  },
  {
    label: "Assets",
    href: "/admin/assets",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
      </svg>
    ),
  },
  {
    label: "Activity Log",
    href: "/admin/audit",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
      </svg>
    ),
  },
  {
    label: "Meterwise",
    href: "/admin/meterwise",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.5h3.75l2.25-7.5 4.5 15 2.25-7.5H21" />
      </svg>
    ),
  },
  {
    label: "Bookings",
    href: "/admin/bookings",
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5" />
      </svg>
    ),
  },
];

const NAV_ITEMS: NavItem[] = [...NAV, TEAM_NAV];

const NAV_SECTION_DEFS = [
  {
    title: "Overview",
    hrefs: ["/admin", "/admin/announcements", "/admin/traffic", "/admin/meterwise"],
  },
  {
    title: "Clients",
    hrefs: [
      "/admin/pipeline",
      "/admin/lead-intelligence",
      "/admin/leads/platform-builder",
      "/admin/fit-requests",
      "/admin/mockups",
      "/admin/contacts",
      "/admin/estimates",
      "/admin/contracts",
      "/admin/billing",
      "/admin/bookings",
      "/admin/portal-users",
      "/admin/client-sites",
      "/admin/portal-requests",
      "/admin/onboarding",
      "/admin/forms",
    ],
  },
  {
    title: "Delivery",
    hrefs: ["/admin/projects", "/admin/tasks", "/admin/calendar", "/admin/time", "/admin/notes"],
  },
  {
    title: "Communication",
    hrefs: ["/admin/email", "/admin/messages", "/admin/newsletters", "/admin/campaigns", "/admin/chat", "/admin/meet"],
  },
  {
    title: "Content",
    hrefs: ["/admin/apps", "/admin/drive", "/admin/assets", "/admin/photos", "/admin/content", "/admin/case-studies"],
  },
  {
    title: "Operations",
    hrefs: ["/admin/expenses", "/admin/staff", "/admin/automations", "/admin/integrations", "/admin/api-access", "/admin/audit"],
  },
];

const MOBILE_PRIMARY_TABS = [
  "/admin",
  "/admin/projects",
  "/admin/email",
  "/admin/messages",
].map((href) => NAV_ITEMS.find((item) => item.href === href)).filter((item): item is NavItem => Boolean(item));

const NAV_SECTIONS = NAV_SECTION_DEFS.map((section) => ({
  title: section.title,
  items: section.hrefs
    .map((href) => NAV_ITEMS.find((item) => item.href === href))
    .filter((item): item is NavItem => Boolean(item)),
}));

function isNavItemActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href.split("?")[0]);
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [newRequestsCount, setNewRequestsCount] = useState(0);
  const [meterwiseConfigured, setMeterwiseConfigured] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    return window.localStorage.getItem("cel3-admin-theme") === "light" ? "light" : "dark";
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreDragging, setMoreDragging] = useState(false);
  const [moreDragOffset, setMoreDragOffset] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const moreDragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    fetch("/api/admin/auth/me")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (d) {
          setCurrentUser({
            name: d.name,
            email: d.email,
            roleName: d.roleName,
            isOwner: d.isOwner,
            profileImageUrl: d.profileImageUrl ?? null,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handleProfileImageUpdated(event: Event) {
      const detail = (event as CustomEvent<{ name?: string | null; profileImageUrl?: string | null }>).detail;
      setCurrentUser((current) => current ? {
        ...current,
        name: detail?.name ?? current.name,
        profileImageUrl: detail?.profileImageUrl ?? current.profileImageUrl,
      } : current);
    }
    window.addEventListener("cel3-profile-image-updated", handleProfileImageUpdated);
    return () => window.removeEventListener("cel3-profile-image-updated", handleProfileImageUpdated);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-admin-theme", theme);
    window.localStorage.setItem("cel3-admin-theme", theme);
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
    if (!moreOpen) {
      document.documentElement.style.overflow = "";
      return;
    }
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [moreOpen]);

  useEffect(() => {
    let cancelled = false;
    async function fetchUnread() {
      try {
        const res = await fetch("/api/admin/email/status");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setUnreadCount(data.unreadCount ?? 0);
      } catch { /* ignore */ }
    }
    fetchUnread();
    const id = setInterval(fetchUnread, 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchUnreadMessages() {
      try {
        const res = await fetch("/api/messages/unread-count");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setUnreadMessages(data.count ?? 0);
      } catch { /* ignore */ }
    }
    fetchUnreadMessages();
    const id = setInterval(fetchUnreadMessages, 30_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchUnreadAnnouncements() {
      try {
        const res = await fetch("/api/admin/announcements/unread-count");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setUnreadAnnouncements(data.count ?? 0);
      } catch { /* ignore */ }
    }
    fetchUnreadAnnouncements();
    const id = setInterval(fetchUnreadAnnouncements, 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchNewRequests() {
      try {
        const res = await fetch("/api/admin/portal-requests/count");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setNewRequestsCount(data.count ?? 0);
      } catch { /* ignore */ }
    }
    fetchNewRequests();
    const id = setInterval(fetchNewRequests, 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchMeterwiseStatus() {
      try {
        const res = await fetch("/api/admin/meterwise/config");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setMeterwiseConfigured(Boolean(data.configured));
      } catch { /* ignore */ }
    }
    fetchMeterwiseStatus();
    const id = setInterval(fetchMeterwiseStatus, 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  // Don't render shell on login/pin pages
  if (pathname.startsWith("/admin/login") || pathname.startsWith("/admin/pin")) {
    return <>{children}</>;
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
  }

  const initials = (currentUser?.name || currentUser?.email || "Admin")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "A";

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

  function profileAvatar(className: string, textClassName = "text-sm") {
    return (
      <span className={`${className} flex items-center justify-center overflow-hidden rounded-full bg-sky-500/15 text-sky-400 font-semibold ${textClassName}`}>
        {currentUser?.profileImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={currentUser.profileImageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          initials
        )}
      </span>
    );
  }

  function closeMoreMenu() {
    setMoreOpen(false);
    setMoreDragging(false);
    setMoreDragOffset(0);
    moreDragStartYRef.current = null;
  }

  function handleMoreHandlePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    moreDragStartYRef.current = event.clientY;
    setMoreDragging(true);
    setMoreDragOffset(0);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleMoreHandlePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    if (moreDragStartYRef.current === null) return;
    const nextOffset = Math.max(0, event.clientY - moreDragStartYRef.current);
    setMoreDragOffset(Math.min(nextOffset, 180));
  }

  function finishMoreHandleDrag(event: React.PointerEvent<HTMLButtonElement>) {
    if (moreDragStartYRef.current === null) return;
    const finalOffset = Math.max(0, event.clientY - moreDragStartYRef.current);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    moreDragStartYRef.current = null;
    setMoreDragging(false);
    if (finalOffset > 48) {
      closeMoreMenu();
      return;
    }
    setMoreDragOffset(0);
  }

  function cancelMoreHandleDrag(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    moreDragStartYRef.current = null;
    setMoreDragging(false);
    setMoreDragOffset(0);
  }

  const shellClass = theme === "light"
    ? "min-h-screen bg-[#f1efea] text-[#111111] flex"
    : "min-h-screen bg-black text-white flex";
  const sidebarClass = theme === "light"
    ? "hidden lg:flex flex-col w-56 bg-[#f6f4ef] border-r border-black/8 flex-shrink-0"
    : "hidden lg:flex flex-col w-56 bg-[#0a0a0a] border-r border-white/8 flex-shrink-0";
  const desktopTopbarClass = theme === "light"
    ? "relative z-[2000] hidden lg:flex items-center justify-between px-8 h-16 border-b border-black/8 bg-[#f8f6f1]/95 backdrop-blur-sm flex-shrink-0"
    : "relative z-[2000] hidden lg:flex items-center justify-between px-8 h-16 border-b border-white/8 bg-[#0a0a0a]/95 backdrop-blur-sm flex-shrink-0";
  const mobileHeaderClass = theme === "light"
    ? "relative z-[2000] lg:hidden flex items-center justify-between px-5 py-3.5 border-b border-black/8 flex-shrink-0 bg-[#f8f6f1]"
    : "relative z-[2000] lg:hidden flex items-center justify-between px-5 py-3.5 border-b border-white/8 flex-shrink-0 bg-[#0a0a0a]";
  const iconButtonClass = theme === "light"
    ? "w-10 h-10 rounded-full border border-black/10 bg-white/70 text-[#111111] hover:bg-white transition-colors flex items-center justify-center"
    : "w-10 h-10 rounded-full border border-white/10 bg-white/5 text-white hover:bg-white/10 transition-colors flex items-center justify-center";
  const menuClass = theme === "light"
    ? "absolute right-0 top-full z-[1000] mt-3 w-80 rounded-2xl border border-black/10 bg-white/95 shadow-[0_24px_80px_rgba(0,0,0,0.12)] backdrop-blur-xl overflow-hidden"
    : "absolute right-0 top-full z-[1000] mt-3 w-80 rounded-2xl border border-white/10 bg-[#101010]/95 shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl overflow-hidden";
  const accountRowClass = theme === "light"
    ? "flex items-center gap-3 px-4 py-3 text-sm text-[#111111] hover:bg-black/5 transition-colors"
    : "flex items-center gap-3 px-4 py-3 text-sm text-white hover:bg-white/5 transition-colors";
  const shellMutedClass = theme === "light" ? "text-black/45" : "text-white/35";
  const isEmailInbox = pathname === "/admin/email";
  const isMessagesWorkspace = pathname === "/admin/messages" || pathname.startsWith("/admin/messages/");
  const isFullBleedWorkspace = isEmailInbox || pathname === "/admin/notes";
  const mainClass = isFullBleedWorkspace
    ? "flex-1 min-h-0 overflow-hidden flex flex-col pb-14 lg:pb-0"
    : isMessagesWorkspace
      ? "flex-1 min-h-0 w-full p-4 pb-28 lg:flex lg:flex-col lg:overflow-hidden lg:p-0"
      : "flex-1 p-4 pb-28 lg:p-8 max-w-6xl w-full mx-auto";
  const bottomBarClass = theme === "light"
    ? "lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#f8f6f1]/95 backdrop-blur-md border-t border-black/8 flex items-stretch"
    : "lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0a0a0a]/95 backdrop-blur-md border-t border-white/8 flex items-stretch";
  const moreSheetClass = theme === "light"
    ? `fixed bottom-0 inset-x-0 z-50 bg-[#f8f6f1] rounded-t-2xl border-t border-black/10 lg:hidden flex flex-col ${moreDragging ? "" : "transition-transform duration-300 ease-out"} max-h-[85dvh] ${
        moreOpen ? "translate-y-0" : "translate-y-full"
      }`
    : `fixed bottom-0 inset-x-0 z-50 bg-[#0f0f0f] rounded-t-2xl border-t border-white/10 lg:hidden flex flex-col ${moreDragging ? "" : "transition-transform duration-300 ease-out"} max-h-[85dvh] ${
        moreOpen ? "translate-y-0" : "translate-y-full"
      }`;
  const navSectionLabelClass = theme === "light" ? "text-black/35" : "text-white/28";
  const currentNavItem = NAV_ITEMS.find((item) => isNavItemActive(pathname, item.href));

  function getNavBadgeCount(item: NavItem) {
    if (item.href === "/admin/email") return unreadCount;
    if (item.href === "/admin/messages") return unreadMessages;
    if (item.href === "/admin/announcements") return unreadAnnouncements;
    if (item.href === "/admin/portal-requests") return newRequestsCount;
    return 0;
  }

  function getNavBadge(item: NavItem) {
    const count = getNavBadgeCount(item);
    if (count <= 0) return null;
    const badgeClass = item.href === "/admin/announcements" ? "bg-amber-500" : "bg-sky-500";
    return (
      <span className={`min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full ${badgeClass} text-white text-[10px] font-semibold leading-none`}>
        {count > 99 ? "99+" : count}
      </span>
    );
  }

  return (
    <div className={`admin-shell ${shellClass} ${isEmailInbox ? "h-dvh min-h-0 overflow-hidden" : isMessagesWorkspace ? "lg:h-dvh lg:min-h-0 lg:overflow-hidden" : ""}`}>
      <DateInputAutoPicker />

      {/* Sidebar — desktop only */}
      <aside className={sidebarClass}>
        {/* Logo */}
        <div className={`px-5 py-5 ${theme === "light" ? "border-b border-black/8" : "border-b border-white/8"}`}>
          <div className="text-xs tracking-widest uppercase text-sky-400 mb-0.5">Backoffice</div>
          <div className={`text-sm font-semibold ${theme === "light" ? "text-[#111111]" : "text-white"}`}>CEL3 Interactive</div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="pb-4 last:pb-0">
              <div className={`px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.2em] ${navSectionLabelClass}`}>
                {section.title}
              </div>
              <div className="space-y-0.5">
                {section.items.filter((item) => item.href !== "/admin/meterwise" || meterwiseConfigured).map((item) => {
                  const isActive = isNavItemActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                        isActive
                          ? "bg-sky-500/10 text-sky-400"
                          : theme === "light"
                            ? "text-black/55 hover:text-black hover:bg-black/5"
                            : "text-white/50 hover:text-white hover:bg-white/5"
                      }`}
                    >
                      {item.icon}
                      <span className="flex-1">{item.label}</span>
                      {getNavBadge(item)}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Live Timer */}
        <div className={theme === "light" ? "border-t border-black/8" : "border-t border-white/8"}>
          <LiveTimer />
        </div>

        {/* Footer */}
        <div className={`px-3 py-4 ${theme === "light" ? "border-t border-black/8" : "border-t border-white/8"}`}>
          {/* Current user identity */}
          {currentUser && (
            <Link href="/admin/profile" title="Manage your profile and password" className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-sky-500/10">
              {profileAvatar("h-8 w-8", "text-xs")}
              <div className="min-w-0">
                <div className={`text-xs font-medium truncate ${theme === "light" ? "text-black/75" : "text-white/70"}`}>{currentUser.name}</div>
                <div className={`text-[10px] mt-0.5 truncate ${theme === "light" ? "text-black/40" : "text-white/30"}`}>{currentUser.email}</div>
              </div>
            </Link>
          )}
          <button
            onClick={handleLogout}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors w-full ${
              theme === "light" ? "text-black/50 hover:text-black hover:bg-black/5" : "text-white/40 hover:text-white hover:bg-white/5"
            }`}
          >
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
            </svg>
            Sign out
          </button>
          <Link
            href="/"
            target="_blank"
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors mt-0.5 ${
              theme === "light" ? "text-black/50 hover:text-black hover:bg-black/5" : "text-white/40 hover:text-white hover:bg-white/5"
            }`}
          >
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
            View site
          </Link>
        </div>
      </aside>

      {/* More sheet backdrop — mobile only */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 lg:hidden"
          onClick={closeMoreMenu}
        />
      )}

      {/* More sheet — slides up from bottom on mobile */}
      <div
        className={moreSheetClass}
        style={moreOpen && moreDragOffset > 0 ? { transform: `translateY(${moreDragOffset}px)` } : undefined}
      >
        {/* Drag handle / close area */}
        <div className={`flex items-center justify-between gap-3 px-4 pt-3 pb-2 flex-shrink-0 ${theme === "light" ? "border-b border-black/8" : "border-b border-white/8"}`}>
          <button
            type="button"
            aria-label="Close more menu"
            onClick={closeMoreMenu}
            onPointerDown={handleMoreHandlePointerDown}
            onPointerMove={handleMoreHandlePointerMove}
            onPointerUp={finishMoreHandleDrag}
            onPointerCancel={cancelMoreHandleDrag}
            className="flex min-h-10 flex-1 touch-none items-center justify-center rounded-xl"
          >
            <span className={`w-11 h-1.5 rounded-full ${theme === "light" ? "bg-black/25" : "bg-white/25"}`} />
          </button>
          <button
            type="button"
            onClick={closeMoreMenu}
            className={`min-h-10 rounded-xl px-3 text-sm font-medium transition-colors ${theme === "light" ? "text-black/55 hover:bg-black/5 hover:text-black" : "text-white/55 hover:bg-white/8 hover:text-white"}`}
          >
            Close
          </button>
        </div>

        {/* All nav items */}
        <nav className="flex-1 overflow-y-auto px-3 py-2">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="pb-4 last:pb-0">
              <div className={`px-4 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-[0.2em] ${navSectionLabelClass}`}>
                {section.title}
              </div>
              <div className="space-y-0.5">
                {section.items.filter((item) => item.href !== "/admin/meterwise" || meterwiseConfigured).map((item) => {
                  const isActive = isNavItemActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMoreMenu}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-sky-500/10 text-sky-400"
                          : theme === "light"
                            ? "text-black/70"
                            : "text-white/70"
                      }`}
                    >
                      {item.icon}
                      <span className="flex-1">{item.label}</span>
                      {getNavBadge(item)}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User + actions footer */}
        <div className={`flex-shrink-0 px-4 py-3 pb-8 ${theme === "light" ? "border-t border-black/8" : "border-t border-white/8"}`}>
          {currentUser && (
            <Link href="/admin/profile" onClick={closeMoreMenu} title="Manage your profile and password" className="mb-1 flex items-center gap-3 rounded-xl px-4 py-2 hover:bg-sky-500/10">
              {profileAvatar("h-10 w-10", "text-sm")}
              <div className="min-w-0">
                <div className={`text-sm font-medium truncate ${theme === "light" ? "text-[#111111]" : "text-white"}`}>{currentUser.name}</div>
                <div className={`text-xs mt-0.5 truncate ${theme === "light" ? "text-black/40" : "text-white/40"}`}>{currentUser.email}</div>
              </div>
            </Link>
          )}
          <button
            onClick={() => { closeMoreMenu(); handleLogout(); }}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm w-full ${
              theme === "light" ? "text-black/60" : "text-white/60"
            }`}
          >
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
            </svg>
            Sign out
          </button>
          <Link
            href="/"
            target="_blank"
            onClick={closeMoreMenu}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm ${
              theme === "light" ? "text-black/60" : "text-white/60"
            }`}
          >
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
            View site
          </Link>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className={desktopTopbarClass}>
          <div>
            <div className="text-xs tracking-[0.28em] uppercase font-semibold text-sky-400">
              {currentNavItem?.label ?? "Backoffice"}
            </div>
            <div className={`text-sm mt-0.5 ${shellMutedClass}`}>
              Premium controls for your workspace, account, and theme.
            </div>
          </div>
          <div className="flex items-center gap-3">
            {currentUser?.email && (
              <span className={`hidden xl:block text-sm max-w-[260px] truncate ${shellMutedClass}`}>
                {currentUser.email}
              </span>
            )}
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
                          {currentUser?.name ?? "Admin Account"}
                        </p>
                        <p className={`text-xs truncate ${shellMutedClass}`}>{currentUser?.email ?? "Loading account"}</p>
                        <p className={`text-[11px] truncate mt-1 ${shellMutedClass}`}>{currentUser?.roleName ?? "Workspace access"}</p>
                      </div>
                    </div>
                  </div>

                  <div className="py-2">
                    <Link href="/admin/profile" className={accountRowClass}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0ZM4.5 20.25a7.5 7.5 0 0115 0" />
                      </svg>
                      <span>My profile &amp; password</span>
                    </Link>
                    <Link href="/admin/settings" className={accountRowClass}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12a7.5 7.5 0 1115 0 7.5 7.5 0 01-15 0Zm7.5-3v3l2.25 2.25" />
                      </svg>
                      <span>Settings</span>
                    </Link>
                    <Link href="/admin/android" className={accountRowClass}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" /></svg>
                      <span>Download Android console</span>
                    </Link>
                    <Link href="/admin/privacy" className={accountRowClass}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 9h10.5A2.25 2.25 0 0019.5 17.25v-4.5A2.25 2.25 0 0017.25 10.5H6.75A2.25 2.25 0 004.5 12.75v4.5A2.25 2.25 0 006.75 19.5Z" />
                      </svg>
                      <span>Privacy</span>
                    </Link>
                    <div className={`px-4 pt-2 pb-1 text-xs ${shellMutedClass}`}>
                      Signed in as {currentUser?.email ?? "your admin account"}
                    </div>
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

        <div className={mobileHeaderClass}>
          <span className="text-xs tracking-widest uppercase font-semibold text-sky-400">
            {currentNavItem?.label ?? "Backoffice"}
          </span>
          <div className="flex items-center gap-2">
            <Link href="/admin/android" className="rounded-lg border border-sky-400/25 px-2 py-1.5 text-[11px] font-medium text-sky-400">Android app</Link>
            <button
              type="button"
              onClick={() => setTheme((prev) => prev === "dark" ? "light" : "dark")}
              className={iconButtonClass}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1.5m0 15V21m9-9h-1.5m-15 0H3m15.364 6.364-1.06-1.06M6.697 6.697 5.636 5.636m12.728 0-1.06 1.061M6.697 17.303l-1.061 1.06M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0Z" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3c-.008.116-.01.233-.01.35A7.5 7.5 0 0018.65 10.8c.117 0 .234-.002.35-.01Z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={iconButtonClass}
              aria-label="Open more menu"
            >
              {profileAvatar("w-full h-full", "text-xs")}
            </button>
          </div>
        </div>

        <main className={mainClass}>
          {children}
        </main>
      </div>

      {/* Bottom tab bar — mobile only */}
      <nav
        className={bottomBarClass}
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {MOBILE_PRIMARY_TABS.map((tab) => {
          const isActive = isNavItemActive(pathname, tab.href);
          const badgeCount = getNavBadgeCount(tab);
          const badgeColor = tab.href === "/admin/announcements" ? "amber" : "sky";
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 relative min-h-[56px] transition-colors ${
                isActive ? "text-sky-400" : theme === "light" ? "text-black/40" : "text-white/40"
              }`}
            >
              <div className="relative">
                {tab.icon}
                {badgeCount > 0 && (
                  <span className={`absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 flex items-center justify-center rounded-full ${
                    badgeColor === "amber" ? "bg-amber-500" : "bg-sky-500"
                  } text-white text-[9px] font-bold leading-none`}>
                    {badgeCount > 99 ? "99+" : badgeCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium">{tab.href === "/admin" ? "Home" : tab.label}</span>
            </Link>
          );
        })}

        {/* More tab */}
        <button
          onClick={() => setMoreOpen(true)}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 min-h-[56px] ${
            theme === "light" ? "text-black/40" : "text-white/40"
          }`}
        >
          <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
          <span className="text-[10px] font-medium">More</span>
        </button>
      </nav>

      {/* AI Assistant — floating panel, rendered outside the sidebar/content flow */}
      <AdminNotificationManager aboveComposer={isMessagesWorkspace} />
      <AIAssistant theme={theme} aboveComposer={isMessagesWorkspace} />
    </div>
  );
}
