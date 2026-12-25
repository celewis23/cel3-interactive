"use client";

import { useEffect, useState } from "react";
import { Download, CheckCircle } from "lucide-react";
import { deviceStatus } from "@/lib/app-hub/device-status";

type RelatedApp = { platform: string; id?: string; version?: string };
type Props = {
  packageName: string | null;
  downloadUrl: string;
  latestCode: number;
  versions: { name: string; code: number }[];
  platform?: string;
};

export default function DeviceDownload({ packageName, downloadUrl, latestCode, versions, platform = "android" }: Props) {
  const label = platform === "windows" ? "Windows installer" : "APK";
  const [installed, setInstalled] = useState<RelatedApp | null>(null);
  useEffect(() => {
    const browser = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<RelatedApp[]> };
    if (platform !== "android" || !packageName || !browser.getInstalledRelatedApps) return;
    let active = true;
    const check = async () => {
      try {
        const apps = await browser.getInstalledRelatedApps!();
        if (active) setInstalled(apps.find(app => app.platform === "play" && app.id === packageName) ?? null);
      } catch { if (active) setInstalled(null); }
    };
    void check();
    const visible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", visible);
    return () => { active = false; document.removeEventListener("visibilitychange", visible); };
  }, [packageName, platform]);
  const status = deviceStatus(installed?.version, latestCode, versions);
  const current = status === "current";
  const update = status === "update";
  const style = "flex items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 py-3 font-medium text-slate-950";
  return <div className="space-y-3">
    <div aria-live="polite">
      {current ? <p className={style}><CheckCircle size={18} />Up to date</p> :
        <a className={style} href={downloadUrl}><Download size={18} />{update ? "Update available" : `Download ${label}`}</a>}
      <p className="hub-muted mt-3 text-sm">
        {current ? `Installed version ${installed?.version}.` : update ? `Version ${installed?.version} is installed on this device. Keep the app installed to preserve your data.` : installed ? "App detected. Check Software Updates inside the app to confirm its version before downloading." : "If you already have this app, check Software Updates inside the app. This browser may not be able to detect it."}
      </p>
    </div>
    {current && <a className="hub-accent block text-center text-sm underline" href={downloadUrl}>Download {label} again</a>}
  </div>;
}
