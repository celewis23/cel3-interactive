/* eslint-disable @next/next/no-img-element -- Publisher media is delivered through the App Hub storage adapter. */
import Link from "next/link";
import { notFound } from "next/navigation";
import { Box, Globe, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import DeviceDownload from "@/components/hub/DeviceDownload";
import ScreenshotGallery from "@/components/hub/ScreenshotGallery";
import { findApp, sql, type HubRelease, type Artifact } from "@/lib/app-hub/db";
import FirstPartyInstallOptions from "@/components/apps/FirstPartyInstallOptions";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { manifest: `/apps/${encodeURIComponent(slug)}/manifest.webmanifest` };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const app = await findApp(slug);
  if (
    !app ||
    app.visibility !== "public" ||
    !["available", "beta", "coming_soon", "discontinued"].includes(app.status)
  )
    notFound();
  const releases = await sql.query<
    HubRelease & Pick<Artifact, "size_bytes" | "sha256" | "signing_sha256">
  >(
    "SELECT r.*,a.size_bytes,a.sha256,a.signing_sha256 FROM hub_releases r JOIN hub_artifacts a ON a.release_id=r.id JOIN hub_release_channels c ON c.release_id=r.id WHERE r.application_id=$1 AND c.channel='stable' AND r.status='published' AND a.validated=true ORDER BY r.version_code DESC LIMIT 30",
    [app.id],
  );
  const latest = releases[0];
  const available = ["available", "beta"].includes(app.status);
  // Android browsers expose versionName, not versionCode. Exclude names reused
  // across any builds/channels; those cannot establish an exact installed build.
  const uniqueVersions = latest ? await sql.query<{ name: string; code: number }>(
    "SELECT version_name AS name, MIN(version_code)::int AS code FROM hub_releases WHERE application_id=$1 GROUP BY version_name HAVING COUNT(DISTINCT version_code)=1",
    [app.id],
  ) : [];
  const publicNames = new Set(releases.map(release => release.version_name));
  return (
    <main className="mx-auto max-w-6xl px-6">
      <Link href="/apps" className="hub-muted text-sm">
        All applications
      </Link>
      <section className="hub-card mt-6 rounded-3xl p-7 md:p-12">
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div className="max-w-2xl">
            <div className="mb-6 grid h-20 w-20 place-items-center overflow-hidden rounded-2xl bg-sky-400/10 text-sky-400">
              {app.icon_url ? (
                <img
                  src={app.icon_url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <Box size={36} />
              )}
            </div>
            <p className="hub-accent text-sm">
              {app.publisher} · {app.category}
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              {app.name}
            </h1>
            {app.subtitle && (
              <p className="hub-muted mt-3 text-xl">{app.subtitle}</p>
            )}
            <p className="hub-muted mt-6 whitespace-pre-line text-lg leading-relaxed">
              {app.description}
            </p>
          </div>
          <div className="w-full space-y-4 md:w-64">
            <p className="hub-outline inline-flex rounded-full px-3 py-1.5 text-sm">
              {app.status.replaceAll("_", " ")}
            </p>
            {available && (app.platform === "android" || app.platform === "windows") && latest ? (
              <DeviceDownload platform={app.platform} packageName={app.package_name} downloadUrl={app.slug === "cel3-console" || app.slug === "cel3-console-windows" ? `/apps/cel3-console/download?platform=${app.platform}` : `/api/v1/releases/${latest.id}/download`} latestCode={Number(latest.version_code)} versions={uniqueVersions.filter(v => publicNames.has(v.name)).map(v => ({ name: v.name, code: Number(v.code) }))} />
            ) : available && app.platform === "web" && app.launch_url ? (
              <a
                className="flex items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 py-3 font-medium text-slate-950"
                href={app.launch_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Globe size={18} />
                Launch application
              </a>
            ) : (
              <p className="hub-muted text-sm">
                {app.status === "coming_soon"
                  ? "Coming soon. Check back for release details."
                  : app.status === "discontinued"
                    ? "This application has been discontinued."
                    : "No public package is available yet."}
              </p>
            )}
            {latest && (
              <dl className="hub-muted space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt>Stable version</dt>
                  <dd>{latest.version_name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Released</dt>
                  <dd>
                    {new Date(latest.published_at).toLocaleDateString("en-US")}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt>Package size</dt>
                  <dd>{(Number(latest.size_bytes) / 1048576).toFixed(1)} MB</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Android SDK</dt>
                  <dd>{latest.minimum_sdk}+</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      </section>
      <FirstPartyInstallOptions slug={app.slug} />
      <ScreenshotGallery appName={app.name} screenshots={app.screenshots} />
      <div className="mt-10 grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {app.features.length > 0 && (
            <section className="hub-card rounded-2xl p-6">
              <h2 className="text-2xl font-semibold">Built for you</h2>
              <ul className="hub-muted mt-5 list-disc space-y-3 pl-5">
                {app.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </section>
          )}
          {app.video_url && (
            <a
              href={app.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="hub-card block rounded-2xl p-6 hub-accent"
            >
              Watch the application video
            </a>
          )}
          {app.platform === "windows" && <section className="hub-card rounded-2xl p-6">
            <h2 className="text-2xl font-semibold">Installing on Windows</h2>
            <p className="hub-muted mt-4">Download and open the MSI installer on Windows 10 build 19041 or newer (x64). The app needs Microsoft Edge WebView2 Runtime. Open it from the Start menu after installation.</p>
            <p className="hub-muted mt-4">This beta installer does not have a Windows publisher certificate; Windows may show an unknown-publisher warning. In-app updates verify the CEL3 Hub signature and installer checksum before offering installation.</p>
            <p className="hub-muted mt-4">Choose Software updates inside the app to update now or later. Keep it installed during updates to retain sign-in. Desktop alerts work while the app is running, including in the notification area. Mac downloads are not available yet.</p>
          </section>}
          {app.platform === "android" && (
            <section className="hub-card rounded-2xl p-6">
              <h2 className="text-2xl font-semibold">Installing on Android</h2>
              <ol className="hub-muted mt-5 list-decimal space-y-3 pl-5">
                <li>Download the APK on a compatible Android device.</li>
                <li>
                  Open the downloaded package. If prompted, allow your browser
                  to install unknown apps in Android Settings.
                </li>
                <li>
                  Review the Android installer prompt and confirm installation.
                  You can disable the browser’s install permission afterward.
                </li>
                <li>
                  For an update, keep the existing app installed. Compatible
                  package and signing identities let Android preserve its data;
                  the app manages its own data migrations.
                </li>
              </ol>
              <p className="hub-muted mt-4 text-sm">
                Android requires user confirmation. Installation can be blocked
                by device policy or an incompatible signing certificate.
              </p>
            </section>
          )}
          <section className="hub-card rounded-2xl p-6">
            <h2 className="text-2xl font-semibold">Release notes</h2>
            {releases.length ? (
              releases.map((r) => (
                <article className="hub-outline mt-5 rounded-xl p-5" key={r.id}>
                  <h3 className="font-medium">
                    {r.version_name}{" "}
                    <span className="hub-muted text-sm">
                      · stable ·{" "}
                      {new Date(r.published_at).toLocaleDateString("en-US")}
                    </span>
                  </h3>
                  <ul className="hub-muted mt-3 list-disc space-y-2 pl-5 text-sm">
                    {r.release_notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </article>
              ))
            ) : (
              <p className="hub-muted mt-4">No public stable releases.</p>
            )}
          </section>
        </div>
        <aside className="space-y-6">
          <section className="hub-card rounded-2xl p-6">
            <h2 className="font-semibold">Application information</h2>
            <dl className="hub-muted mt-5 space-y-4 text-sm">
              <div>
                <dt>Publisher</dt>
                <dd className="mt-1">{app.publisher}</dd>
              </div>
              <div>
                <dt>Platform</dt>
                <dd className="mt-1">
                  {app.platform === "android" ? "Android" : app.platform === "windows" ? "Windows x64" : "Web browser"}
                </dd>
              </div>
              <div>
                <dt>Pricing</dt>
                <dd className="mt-1">Contact publisher</dd>
              </div>
            </dl>
            <div className="hub-accent mt-5 grid gap-3 text-sm">
              {[
                [app.support_url, "Support"],
                [app.privacy_url, "Privacy policy"],
                [app.documentation_url, "Documentation"],
              ].map(
                ([url, label]) =>
                  url && (
                    <a
                      href={url}
                      key={label}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {label}
                    </a>
                  ),
              )}
            </div>
          </section>
          {latest && (
            <section className="hub-card rounded-2xl p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <ShieldCheck size={18} />
                Package integrity
              </h2>
              <p className="hub-muted mt-3 text-sm">
                Android signature and package identity validated before
                publication.
              </p>
              <p className="hub-muted mt-4 text-xs">SHA-256</p>
              <code className="mt-2 block break-all text-xs">
                {latest.sha256}
              </code>
              <p className="hub-muted mt-4 text-xs">
                Signing certificate SHA-256
              </p>
              <code className="mt-2 block break-all text-xs">
                {latest.signing_sha256}
              </code>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
