"use client";
import { useState } from "react";
export default function OwnerDownloadForm({ unlocked, platform = "android" }: { unlocked: boolean; platform?: "android" | "windows" }) {
  const download = `/api/apps/cel3-console/download?platform=${platform}`;
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(unlocked);
  if (ready) return <a className="mt-6 inline-block rounded-xl bg-sky-400 px-5 py-3 font-medium text-slate-950" href={download}>Download owner console {platform === "windows" ? "Windows installer" : "APK"}</a>;
  return <form className="mt-6 space-y-4" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/apps/cel3-console/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const result = await response.json();
      if (!response.ok) { setError(typeof result.error === "string" ? result.error : result.error?.message ?? "Unable to unlock this download"); return; }
      setCode(""); setReady(true);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- This endpoint returns an APK attachment, so the browser must handle it.
      window.location.assign(download);
    } catch { setError("Unable to connect. Please try again."); }
    finally { setBusy(false); }
  }}>
    <label className="block" htmlFor="owner-access-code">Access code</label>
    <input id="owner-access-code" type="password" inputMode="numeric" autoComplete="off" required maxLength={128} value={code} onChange={event => setCode(event.target.value)} className="hub-outline w-full rounded-xl p-3" />
    {error && <p role="alert" className="text-red-500">{error}</p>}
    <button disabled={busy} className="rounded-xl bg-sky-400 px-5 py-3 font-medium text-slate-950 disabled:opacity-60">{busy ? "Checking…" : "Unlock download"}</button>
  </form>;
}
