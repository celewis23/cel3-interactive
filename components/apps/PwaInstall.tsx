"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
function installedSnapshot() {
  return /; wv\)/.test(navigator.userAgent) || window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}
function subscribeInstalled(callback: () => void) {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback); window.addEventListener("appinstalled", callback);
  return () => { media.removeEventListener("change", callback); window.removeEventListener("appinstalled", callback); };
}
export default function PwaInstall({ owner = false }: { owner?: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [instructions, setInstructions] = useState(false);
  const installed = useSyncExternalStore(subscribeInstalled, installedSnapshot, () => true);
  useEffect(() => {
    // Native hosts already provide installation, updates and notification controls.
    if (/; wv\)/.test(navigator.userAgent)) return;
    const capture = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const complete = () => { setPrompt(null); };
    window.addEventListener("beforeinstallprompt", capture); window.addEventListener("appinstalled", complete);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", complete); };
  }, []);
  if (installed) return null;
  return <div className="px-4 py-2 text-sm">
    <button type="button" className="text-sky-400 underline" onClick={async () => {
      if (prompt) { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }
      else setInstructions(!instructions);
    }}>Install {owner ? "Owner Console" : "Client Portal"}</button>
    {instructions && <div className="mt-2 rounded-xl border border-white/15 bg-black p-4 text-white">
      <p>On iPhone or iPad, open this page in Safari, tap Share, then Add to Home Screen. On Android, use your browser’s Install app or Add to Home Screen menu.</p>
      <p className="mt-2">PWAs do not install APK updates automatically. Visit <a className="text-sky-400 underline" href={`/apps/${owner ? "cel3-console" : "cel3-client-portal"}`}>App Hub</a> for releases. Web content refreshes from the website.</p>
    </div>}
  </div>;
}
