import Link from "next/link";
import { firstPartyApp } from "@/lib/app-hub/first-party";

export default function FirstPartyInstallOptions({ slug }: { slug: string }) {
  const app = firstPartyApp(slug);
  if (!app) return null;
  return <section className="hub-card mt-6 rounded-2xl p-6">
    <h2 className="text-2xl font-semibold">Choose your device</h2>
    <div className="mt-5 grid gap-6 md:grid-cols-2">
      <div><h3 className="font-medium">Android APK</h3>
        <p className="hub-muted mt-2 text-sm">Download the verified package from the Android listing. The app checks for updates and lets you choose Update now or Not now. Keep it installed when updating to preserve your sign-in and data.</p>
        <Link className="hub-accent mt-3 inline-block" href={`/apps/${app.slug}`}>Android releases</Link>
      </div>
      <div><h3 className="font-medium">Windows</h3>
        <p className="hub-muted mt-2 text-sm">Native Windows app with an MSI installer, saved device sign-in and in-app updates you can install now or later. Windows 10 build 19041 or newer, x64. Mac downloads are on hold.</p>
        <Link className="hub-accent mt-3 inline-block" href={`/apps/${app.slug}-windows`}>Windows releases</Link>
      </div>
      <div><h3 className="font-medium">iPhone and iPad</h3>
        <p className="hub-muted mt-2 text-sm">Use the PWA today: open the app in Safari, tap Share, then Add to Home Screen. A native Apple download is not available yet. APK files work on Android only.</p>
        <a className="hub-accent mt-3 inline-block" href={app.path}>Open {app.name}</a>
      </div>
      <div><h3 className="font-medium">PWA / Home Screen app</h3>
        <p className="hub-muted mt-2 text-sm">PWAs do not get automatic APK updates or use the Android installer. Return to App Hub to review new releases and open the latest web app. Live web content loads from the website when you open or refresh it.</p>
        <a className="hub-accent mt-3 inline-block" href={app.path}>Open / install PWA</a>
      </div>
    </div>
    <p className="hub-muted mt-5 text-sm">Allow notifications in the app and device settings. Android background alerts may be delayed by battery restrictions. On iPhone, notifications require the Home Screen app.</p>
  </section>;
}
