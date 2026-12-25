/* eslint-disable @next/next/no-img-element -- Publisher media is delivered through the App Hub storage adapter. */
import Link from "next/link";
import { Box, Search, ShieldCheck, Download, Globe } from "lucide-react";
import { sql, type HubApp } from "@/lib/app-hub/db";
import { publicApp } from "@/lib/app-hub/public-api";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "App Hub",
  description: "Discover, install and update software from CEL3 Interactive.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 200) : "";
  const platform = typeof params.platform === "string" ? params.platform : "";
  const category = typeof params.category === "string" ? params.category : "";
  const sort = params.sort === "new" ? "created_at DESC" : "updated_at DESC";
  let apps: ReturnType<typeof publicApp>[] = [];
  let categories: { category: string }[] = [];
  let unavailable = false;
  try {
    const [a, c] = await Promise.all([
      sql.query<HubApp>(
        `SELECT * FROM hub_applications WHERE visibility='public' AND status IN ('available','beta','coming_soon','discontinued') AND ($1='' OR name ILIKE '%'||$1||'%' OR description ILIKE '%'||$1||'%') AND ($2='' OR platform=$2) AND ($3='' OR category=$3) ORDER BY ${sort} LIMIT 100`,
        [q, platform, category],
      ),
      sql.query<{ category: string }>(
        "SELECT DISTINCT category FROM hub_applications WHERE visibility='public' AND status IN ('available','beta','coming_soon','discontinued') ORDER BY category",
      ),
    ]);
    apps = a.map(publicApp);
    categories = c;
  } catch {
    unavailable = true;
  }
  return (
    <main className="mx-auto max-w-6xl px-6">
      <section className="relative overflow-hidden rounded-3xl hub-card p-8 md:p-14">
        <div className="pointer-events-none absolute -right-20 -top-32 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl" />
        <p className="hub-accent text-sm font-medium tracking-[.2em]">
          CEL3 APP HUB
        </p>
        <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight tracking-tight md:text-6xl">
          Software that
          <br />
          moves you forward.
        </h1>
        <p className="hub-muted mt-6 max-w-xl text-lg leading-relaxed">
          Discover. Install. Update. Evolve.
          <br />
          Explore applications built by CEL3 Interactive, with clear release
          notes, Android packages and Windows installers.
        </p>
        <div className="hub-muted mt-8 flex flex-wrap gap-5 text-sm">
          <span className="flex items-center gap-2">
            <ShieldCheck size={17} />
            Verified Android releases
          </span>
          <span className="flex items-center gap-2">
            <Download size={17} />
            Windows installers
          </span>
          <span className="flex items-center gap-2">
            <Globe size={17} />
            Web applications
          </span>
        </div>
      </section>
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="hub-accent text-sm">THE COLLECTION</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              Explore applications
            </h2>
          </div>
          <p className="hub-muted text-sm">Direct from the publisher.</p>
        </div>
        <form key={JSON.stringify([q, platform, category, sort])} className="my-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_160px_190px_170px_auto]">
          <label className="relative">
            <span className="sr-only">Search applications</span>
            <Search size={18} className="hub-muted absolute left-3 top-3.5" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Find your next application"
              className="w-full rounded-xl py-3 pl-10 pr-3 text-sm"
            />
          </label>
          <label>
            <span className="sr-only">Platform</span>
            <select
              name="platform"
              defaultValue={platform}
              className="w-full rounded-xl p-3 text-sm"
            >
              <option value="">All platforms</option>
              <option value="android">Android</option>
              <option value="windows">Windows</option>
              <option value="web">Web</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Category</span>
            <select
              name="category"
              defaultValue={category}
              className="w-full rounded-xl p-3 text-sm"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.category}>{c.category}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Sort applications</span>
            <select
              name="sort"
              defaultValue={params.sort === "new" ? "new" : "updated"}
              className="w-full rounded-xl p-3 text-sm"
            >
              <option value="updated">Recently updated</option>
              <option value="new">Recently released</option>
            </select>
          </label>
          <button className="rounded-xl bg-sky-400 px-5 py-3 text-sm font-medium text-slate-950">
            Search
          </button>
        </form>
        {unavailable ? (
          <div role="status" className="hub-card rounded-2xl p-10">
            <h3 className="text-xl font-medium">
              The collection is temporarily unavailable
            </h3>
            <p className="hub-muted mt-3">Please check back shortly.</p>
          </div>
        ) : apps.length === 0 ? (
          <div className="hub-card rounded-2xl p-12 text-center">
            <Box className="hub-accent mx-auto" size={36} />
            <h3 className="mt-5 text-xl font-medium">
              {q || platform || category
                ? "No matching applications"
                : "Our next chapter is taking shape."}
            </h3>
            <p className="hub-muted mx-auto mt-3 max-w-md">
              {q || platform || category
                ? "Try another search or platform."
                : "Public applications will appear here when they’re ready. Internal releases remain available to authorized testers."}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {apps.map((app) => (
              <Link
                href={`/apps/${app.slug}`}
                key={app.id}
                className="hub-card hub-card-link rounded-2xl p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-sky-500/10 text-sky-400">
                    {app.icon_url ? (
                      <img
                        src={app.icon_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Box size={30} />
                    )}
                  </div>
                  <span className="hub-outline rounded-full px-2.5 py-1 text-xs">
                    {app.status.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="hub-muted mt-5 text-xs uppercase tracking-wider">
                  {app.category}
                </p>
                <h3 className="mt-2 text-xl font-semibold">{app.name}</h3>
                <p className="hub-muted mt-2 line-clamp-3 text-sm leading-relaxed">
                  {app.description}
                </p>
                <div className="hub-accent mt-6 flex items-center gap-2 text-sm">
                  {app.platform === "web" ? (
                    <Globe size={16} />
                  ) : (
                    <Download size={16} />
                  )}{" "}
                  {app.platform === "web" ? "Web application" : app.platform === "windows" ? "Windows" : "Android"}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
