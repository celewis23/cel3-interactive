"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import {
  Box,
  ShieldCheck,
  UploadCloud,
  BookOpen,
  KeyRound,
  Layers,
  Activity,
  Settings,
  RefreshCw,
} from "lucide-react";
import type { HubApp, HubRelease } from "@/lib/app-hub/db";

type Release = HubRelease & {
  channels?: string[];
  filename?: string;
  size_bytes?: number;
  sha256?: string;
  signing_sha256?: string;
  validation_result?: unknown;
};
type Detail = {
  application: HubApp;
  releases: Release[];
  signers: { sha256: string }[];
};
type Overview = {
  overview: Record<string, string>;
  events: { kind: string; count: string; bytes: string }[];
  audit: {
    id: string;
    action: string;
    actor: string;
    entity_id: string;
    created_at: string;
  }[];
  storageConfigured: boolean;
  signingConfigured: boolean;
};
type ApiKey = {
  id: string;
  name: string;
  scopes: string[];
  channels: string[];
  expires_at: string;
  revoked_at: string | null;
};
const input =
  "w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400";
const button =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-sky-400 disabled:opacity-40";
const secondary =
  "inline-flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-sm text-white/80 hover:bg-white/10 disabled:opacity-40";
const panel = "rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:p-6";
async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const res = await fetch(`/api/app-hub/${path}`, {
    method,
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error?.message ?? "Request failed");
  return result;
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm text-white/65">
      {label}
      {children}
    </label>
  );
}
const tabs = [
  { name: "Overview", icon: Activity },
  { name: "Applications", icon: Box },
  { name: "Releases", icon: Layers },
  { name: "Distribution", icon: ShieldCheck },
  { name: "Analytics", icon: Activity },
  { name: "Developer Center", icon: BookOpen },
  { name: "Security", icon: KeyRound },
  { name: "Settings", icon: Settings },
];
export default function AppHubConsole() {
  const [tab, setTab] = useState("Overview");
  const [apps, setApps] = useState<HubApp[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<HubApp> | null>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [secret, setSecret] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [a, o] = await Promise.all([
        api<{ applications: HubApp[] }>("apps"),
        api<Overview>("overview"),
      ]);
      setApps(a.applications);
      setOverview(o);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    if (!id) {
      setDetail(null);
      return;
    }
    const d = await api<Detail>(`apps/${id}`);
    setDetail(d);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      await refresh();
      if (selected) await loadDetail(selected);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function select(id: string) {
    setSelected(id);
    setError("");
    void loadDetail(id).catch((e) => setError(e.message));
  }
  async function saveApp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const data = Object.fromEntries(form);
    await run(async () => {
      await api(
        editing?.id ? `apps/${editing.id}` : "apps",
        editing?.id ? "PATCH" : "POST",
        {
          ...data,
          features: String(data.features ?? "")
            .split("\n")
            .filter(Boolean),
          screenshots: String(data.screenshots ?? "")
            .split("\n")
            .filter(Boolean),
        },
      );
      setEditing(null);
      setMessage("Application saved.");
    });
  }
  async function createRelease(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    await run(async () => {
      await api(`apps/${selected}/releases`, "POST", {
        ...values,
        version_code: Number(values.version_code),
        release_notes: String(values.release_notes).split("\n").filter(Boolean),
        required: values.required === "on",
      });
      form.reset();
      setMessage("Draft release created.");
    });
  }
  async function uploadApk(release: Release, file: File) {
    await run(async () => {
      const reservation = await api<{
        artifact: { pathname: string };
        uploadUrl: string;
      }>(`releases/${release.id}/upload`, "POST", {
        filename: file.name,
        size_bytes: file.size,
      });
      abort.current = new AbortController();
      setProgress(0);
      try {
        await upload(reservation.artifact.pathname, file, {
          access: "private",
          handleUploadUrl: reservation.uploadUrl,
          multipart: true,
          contentType: detail?.application.platform === "windows" ? "application/octet-stream" : "application/vnd.android.package-archive",
          abortSignal: abort.current.signal,
          onUploadProgress: (p) => setProgress(p.percentage),
        });
        await api(`releases/${release.id}/finalize`, "POST", {});
        setMessage("Upload complete. Queued for independent package validation.");
      } finally {
        setProgress(null);
        abort.current = null;
      }
    });
  }
  async function uploadMedia(
    app: HubApp,
    file: File,
    kind: "icon" | "screenshot",
  ) {
    await run(async () => {
      const { media } = await api<{ media: { id: string; pathname: string } }>(
        `apps/${app.id}/media`,
        "POST",
        { kind, content_type: file.type, size_bytes: file.size },
      );
      await upload(media.pathname, file, {
        access: "private",
        handleUploadUrl: "/api/app-hub/upload",
        contentType: file.type,
      });
      await api(`apps/${app.id}/media/${media.id}/finalize`, "POST", {});
      setMessage(`${kind === "icon" ? "Icon" : "Screenshot"} uploaded.`);
    });
  }
  return (
    <div className="app-hub-console mx-auto max-w-7xl space-y-6 pb-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm tracking-[0.2em] text-sky-400">
            CEL3 DEVELOPER CONSOLE
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            App Hub
          </h1>
          <p className="mt-2 text-white/55">
            One home for your software. Every release accounted for.
          </p>
        </div>
        <div className="flex gap-2">
          <Link className={secondary} href="/apps">
            View storefront
          </Link>
          <button
            className={secondary}
            onClick={() => void refresh()}
            aria-label="Refresh App Hub"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </header>
      <nav
        aria-label="App Hub sections"
        className="flex gap-1 overflow-x-auto border-b border-white/10 pb-2"
      >
        {tabs.map(({ name, icon: Icon }) => (
          <button
            key={name}
            onClick={() => {
              setTab(name);
              if (name === "Security")
                void api<{ keys: ApiKey[] }>("keys")
                  .then((r) => setKeys(r.keys))
                  .catch((e) => setError(e.message));
            }}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${tab === name ? "bg-sky-500/15 text-sky-300" : "text-white/55 hover:text-white"}`}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </nav>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          {error}
        </div>
      )}
      {message && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-200"
        >
          {message}
        </div>
      )}
      {loading && !overview && (
        <p className="text-white/50">Loading App Hub…</p>
      )}
      {tab === "Overview" && overview && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ["Applications", overview.overview.applications],
              ["Active releases", overview.overview.active_releases],
              ["Awaiting approval", overview.overview.pending_approvals],
              [
                "Stored packages",
                `${(Number(overview.overview.storage_bytes) / 1048576).toFixed(1)} MB`,
              ],
            ].map(([label, value]) => (
              <div className={panel} key={label}>
                <p className="text-sm text-white/50">{label}</p>
                <p className="mt-3 text-3xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <div className={panel}>
            <h2 className="text-lg font-medium">Release activity</h2>
            <Audit rows={overview.audit} />
          </div>
        </>
      )}
      {tab === "Applications" && (
        <>
          <div className="flex justify-between">
            <h2 className="text-xl font-medium">Application registry</h2>
            <button
              className={button}
              onClick={() =>
                setEditing({
                  platform: "android",
                  visibility: "internal",
                  status: "draft",
                  publisher: "CEL3 Interactive",
                })
              }
            >
              Register application
            </button>
          </div>
          {editing && (
            <form
              onSubmit={saveApp}
              className={`${panel} grid gap-4 md:grid-cols-2`}
            >
              <h3 className="text-lg font-medium md:col-span-2">
                {editing.id ? "Edit application" : "New application"}
              </h3>
              {[
                ["name", "Name"],
                ["slug", "Public slug"],
                ["subtitle", "Subtitle"],
                ["publisher", "Publisher"],
                ["category", "Category"],
                ["package_name", "Actual Android package identity"],
                ["launch_url", "Web launch URL"],
                ["support_url", "Support URL"],
                ["privacy_url", "Privacy policy URL"],
                ["documentation_url", "Documentation URL"],
                ["icon_url", "Icon URL"],
                ["video_url", "Promotional video URL"],
              ].map(([name, label]) => (
                <Field key={name} label={label}>
                  <input
                    className={input}
                    name={name}
                    defaultValue={String(editing[name as keyof HubApp] ?? "")}
                    required={["name", "slug"].includes(name)}
                    type={name.endsWith("url") ? "url" : "text"}
                  />
                </Field>
              ))}
              <Field label="Platform">
                <select
                  name="platform"
                  className={input}
                  defaultValue={editing.platform}
                >
                  <option value="android">Android APK</option>
                  <option value="windows">Windows MSI</option>
                  <option value="web">Web application</option>
                </select>
              </Field>
              <Field label="Visibility">
                <select
                  name="visibility"
                  className={input}
                  defaultValue={editing.visibility}
                >
                  {["internal", "private", "public"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Listing status">
                <select
                  name="status"
                  className={input}
                  defaultValue={editing.status}
                >
                  {[
                    "draft",
                    "available",
                    "beta",
                    "coming_soon",
                    "discontinued",
                    "archived",
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Description">
                <textarea
                  name="description"
                  rows={4}
                  className={input}
                  defaultValue={editing.description}
                />
              </Field>
              <Field label="Features (one per line)">
                <textarea
                  name="features"
                  rows={3}
                  className={input}
                  defaultValue={editing.features?.join("\n")}
                />
              </Field>
              <Field label="Screenshot HTTPS URLs (one per line)">
                <textarea
                  name="screenshots"
                  rows={3}
                  className={input}
                  defaultValue={editing.screenshots?.join("\n")}
                />
              </Field>
              <div className="flex gap-2 md:col-span-2">
                <button disabled={busy} className={button}>
                  Save application
                </button>
                <button
                  type="button"
                  className={secondary}
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {apps.map((app) => (
              <article className={panel} key={app.id}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-xl bg-sky-500/10 text-sky-300">
                      <Box />
                    </div>
                    <div>
                      <h3 className="text-lg font-medium">{app.name}</h3>
                      <p className="text-sm text-white/50">
                        {app.platform} · {app.visibility} ·{" "}
                        {app.status.replaceAll("_", " ")}
                      </p>
                    </div>
                  </div>
                  <button className={secondary} onClick={() => setEditing(app)}>
                    Edit
                  </button>
                </div>
                <p className="my-4 text-sm leading-relaxed text-white/60">
                  {app.description || "No description yet."}
                </p>
                <button
                  className="text-sm text-sky-300"
                  onClick={() => {
                    select(app.id);
                    setTab("Releases");
                  }}
                >
                  Manage releases
                </button>
                <div className="mt-4 flex gap-2">
                  {(["icon", "screenshot"] as const).map((kind) => (
                    <label key={kind} className={`${secondary} cursor-pointer`}>
                      Upload {kind}
                      <input
                        type="file"
                        className="hidden"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadMedia(app, file, kind);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  ))}
                </div>
              </article>
            ))}
          </div>
          {!loading && apps.length === 0 && (
            <div className={panel}>
              Register your first application to begin.
            </div>
          )}
        </>
      )}
      {["Releases", "Distribution"].includes(tab) && (
        <>
          <Field label="Application">
            <select
              className={input}
              value={selected}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose an application</option>
              {apps.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          {detail && tab === "Distribution" && (
            <div className={panel}>
              <h2 className="text-xl">{detail.application.name}</h2>
              <p className="mt-3 text-white/60">
                Current visibility: {detail.application.visibility}. Stable
                releases are public only when the listing is public and
                available or in beta. Every other channel requires a scoped
                reader credential.
              </p>
              <p className="mt-4 text-sm text-white/50">
                Organization membership is enforced on the server. Configure
                reader credentials in Security; mobile clients should obtain
                short-lived reader credentials from their own authenticated
                backend.
              </p>
              <button
                className={`${secondary} mt-5`}
                onClick={() => {
                  setEditing(detail.application);
                  setTab("Applications");
                }}
              >
                Edit distribution settings
              </button>
            </div>
          )}
          {detail && tab === "Releases" && (
            <>
              <div className={panel}>
                <h2 className="text-lg">
                  Register trusted signing certificate
                </h2>
                <p className="mt-2 text-sm text-white/50">
                  {detail.application.platform === "windows" ? "Windows beta installers may be unsigned; do not register an invented certificate. Register a real Authenticode certificate only when signed installers are available." : "Use the SHA-256 fingerprint from your actual production APK. New certificates require explicit trust review."}
                </p>
                <form
                  className="mt-4 flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = e.currentTarget;
                    const sha = new FormData(f).get("sha256");
                    void run(async () => {
                      await api(`apps/${selected}/signers`, "POST", {
                        sha256: sha,
                      });
                      f.reset();
                    });
                  }}
                >
                  <input
                    className={`${input} min-w-48 flex-1`}
                    name="sha256"
                    placeholder="SHA-256 certificate fingerprint"
                    required
                  />
                  <button className={secondary} disabled={busy}>
                    Register signer
                  </button>
                </form>
                {detail.signers.map((s) => (
                  <p
                    key={s.sha256}
                    className="mt-3 break-all font-mono text-xs text-white/60"
                  >
                    {s.sha256}
                  </p>
                ))}
              </div>
              {(detail.application.platform === "android" || detail.application.platform === "windows") && (
                <form
                  className={`${panel} grid gap-4 md:grid-cols-3`}
                  onSubmit={createRelease}
                >
                  <h2 className="text-lg md:col-span-3">
                    Create draft release
                  </h2>
                  <Field label="Version name">
                    <input
                      name="version_name"
                      className={input}
                      placeholder="e.g. 1.0.0"
                      required
                    />
                  </Field>
                  <Field label="Version code">
                    <input
                      name="version_code"
                      type="number"
                      min={1}
                      max={2100000000}
                      className={input}
                      required
                    />
                  </Field>
                  <Field label="Channel">
                    <select
                      name="channel"
                      defaultValue="internal"
                      className={input}
                    >
                      {[
                        "internal",
                        "alpha",
                        "beta",
                        "stable",
                        "enterprise",
                      ].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <div className="md:col-span-3">
                    <Field label="Release notes (one per line)">
                      <textarea
                        name="release_notes"
                        className={input}
                        rows={3}
                      />
                    </Field>
                  </div>
                  <label className="text-sm text-white/65">
                    <input type="checkbox" name="required" className="mr-2" />
                    Important update
                  </label>
                  <div className="md:col-span-3">
                    <button
                      className={button}
                      disabled={busy || !detail.application.package_name}
                    >
                      Create draft
                    </button>
                    {!detail.application.package_name && (
                      <p className="mt-3 text-sm text-amber-200">
                        Register the actual package identity in application
                        settings first.
                      </p>
                    )}
                  </div>
                </form>
              )}
              {progress !== null && (
                <div className={panel} role="status">
                  <div className="flex justify-between">
                    <p>Uploading package · {Math.round(progress)}%</p>
                    <button
                      className={secondary}
                      onClick={() => abort.current?.abort()}
                    >
                      Cancel
                    </button>
                  </div>
                  <progress
                    className="mt-3 w-full accent-sky-400"
                    max={100}
                    value={progress}
                  />
                </div>
              )}
              {detail.releases.map((r) => (
                <article key={r.id} className={panel}>
                  <div className="flex flex-wrap justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-medium">
                        {r.version_name}{" "}
                        <span className="text-sm text-white/60">
                          ({r.version_code})
                        </span>
                      </h3>
                      <p className="mt-1 text-sm text-sky-300">
                        {r.channels?.join(", ") ?? r.channel} ·{" "}
                        {r.status.replaceAll("_", " ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {["draft", "uploading"].includes(r.status) && (
                        <label className={`${secondary} cursor-pointer`}>
                          <UploadCloud size={16} />
                          Upload {detail.application.platform === "windows" ? "MSI" : "APK"}
                          <input
                            aria-label={`Upload package for ${r.version_name}`}
                            className="hidden"
                            type="file"
                            accept={detail.application.platform === "windows" ? ".msi" : ".apk"}
                            disabled={busy}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void uploadApk(r, f);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                      {r.status === "uploading" && (
                        <button
                          className={secondary}
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await api(
                                `releases/${r.id}/finalize`,
                                "POST",
                                {},
                              );
                            })
                          }
                        >
                          Retry finalization
                        </button>
                      )}
                      {r.status === "awaiting_approval" && (
                        <button
                          className={button}
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await api(`releases/${r.id}/approve`, "POST", {});
                            })
                          }
                        >
                          Approve validated release
                        </button>
                      )}
                      {r.status === "approved" && (
                        <button
                          className={button}
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await api(`releases/${r.id}/publish`, "POST", {});
                            })
                          }
                        >
                          Publish release
                        </button>
                      )}
                      {["published", "scheduled", "superseded"].includes(
                        r.status,
                      ) && (
                        <button
                          className={secondary}
                          disabled={busy}
                          onClick={() => {
                            const reason = window.prompt(
                              "Reason for withdrawing this release:",
                            );
                            if (reason)
                              void run(async () => {
                                await api(`releases/${r.id}/withdraw`, "POST", {
                                  reason,
                                });
                              });
                          }}
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </div>
                  {r.status === "approved" && (
                    <form
                      className="mt-4 flex flex-wrap items-end gap-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const date = new FormData(e.currentTarget).get(
                          "scheduled_at",
                        );
                        void run(async () => {
                          await api(`releases/${r.id}/schedule`, "POST", {
                            scheduled_at: new Date(String(date)).toISOString(),
                          });
                        });
                      }}
                    >
                      <Field label="Schedule publication (your local time)">
                        <input
                          type="datetime-local"
                          name="scheduled_at"
                          className={input}
                          required
                        />
                      </Field>
                      <button className={secondary} disabled={busy}>
                        Schedule release
                      </button>
                    </form>
                  )}
                  {r.status === "scheduled" && r.scheduled_at && (
                    <p className="mt-4 text-sm text-white/60">
                      Scheduled for {new Date(r.scheduled_at).toLocaleString()}.
                      Publication runs through the configured release scheduler.
                    </p>
                  )}
                  {r.status === "published" && (
                    <form
                      className="mt-4 flex flex-wrap items-end gap-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const channel = new FormData(e.currentTarget).get(
                          "channel",
                        );
                        void run(async () => {
                          await api(`releases/${r.id}/promote`, "POST", {
                            channel,
                          });
                        });
                      }}
                    >
                      <Field label="Offer this verified package in another channel">
                        <select name="channel" className={input}>
                          {["internal", "alpha", "beta", "stable", "enterprise"]
                            .filter(
                              (c) => !(r.channels ?? [r.channel]).includes(c),
                            )
                            .map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                        </select>
                      </Field>
                      <button
                        className={secondary}
                        disabled={busy || r.channels?.length === 5}
                      >
                        Add channel
                      </button>
                    </form>
                  )}
                  <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-white/65">
                    {r.release_notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                  {r.sha256 && (
                    <p className="mt-3 break-all font-mono text-xs text-white/60">
                      SHA-256 {r.sha256}
                    </p>
                  )}
                  {r.validation_result != null && (
                    <details className="mt-4 text-sm text-white/60">
                      <summary className="cursor-pointer">
                        Validation report
                      </summary>
                      <pre className="mt-3 overflow-auto rounded-xl bg-black/30 p-4 text-xs">
                        {JSON.stringify(r.validation_result, null, 2)}
                      </pre>
                    </details>
                  )}
                </article>
              ))}
              {detail.releases.length === 0 && (
                <p className="py-8 text-center text-white/60">
                  No releases yet. Only real validated packages can be
                  published.
                </p>
              )}
            </>
          )}
        </>
      )}
      {tab === "Analytics" && overview && (
        <div className={panel}>
          <h2 className="text-xl">Recorded distribution events</h2>
          <p className="mt-2 text-sm text-white/50">
            Downloads count initiated responses. Reported installations are
            opt-in client reports. Byte totals describe requested package sizes,
            not measured completed bandwidth.
          </p>
          <div className="mt-6 space-y-3">
            {overview.events.map((e) => (
              <div
                key={e.kind}
                className="flex justify-between border-b border-white/10 pb-3"
              >
                <span>{e.kind.replaceAll("_", " ")}</span>
                <span>{e.count}</span>
              </div>
            ))}
            {overview.events.length === 0 && (
              <p className="text-white/60">No distribution events recorded.</p>
            )}
          </div>
        </div>
      )}
      {tab === "Security" && (
        <>
          <div className={panel}>
            <h2 className="text-xl">API credentials</h2>
            <p className="mt-2 text-sm text-white/50">
              Secrets are shown once. Reader credentials belong only in
              authorized client sessions. Publisher and worker credentials
              belong on trusted servers.
            </p>
            <form
              className="mt-5 grid gap-4 md:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void run(async () => {
                  const result = await api<{ token: string }>("keys", "POST", {
                    name: f.get("name"),
                    scopes: [f.get("scope")],
                    channels: [f.get("channel")],
                    application_id: f.get("application_id") || undefined,
                    days: Number(f.get("days")),
                  });
                  setSecret(result.token);
                  setKeys((await api<{ keys: ApiKey[] }>("keys")).keys);
                });
              }}
            >
              <Field label="Credential name">
                <input className={input} name="name" required />
              </Field>
              <Field label="Scope">
                <select name="scope" className={input}>
                  {["read", "write", "publish", "worker"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Channel">
                <select name="channel" className={input}>
                  {["internal", "alpha", "beta", "stable", "enterprise"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </Field>
              <Field label="Application (optional)">
                <select name="application_id" className={input}>
                  <option value="">Organization-wide</option>
                  {apps.map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Expires in days">
                <input
                  className={input}
                  type="number"
                  name="days"
                  min={1}
                  max={90}
                  defaultValue={30}
                />
              </Field>
              <div className="flex items-end">
                <button className={button} disabled={busy}>
                  Create credential
                </button>
              </div>
            </form>
            {secret && (
              <div
                role="status"
                className="mt-5 rounded-xl border border-amber-300/30 bg-amber-400/10 p-4"
              >
                <p className="text-sm text-amber-200">
                  Copy this secret now, then dismiss.
                </p>
                <code className="mt-2 block break-all text-sm">{secret}</code>
                <button
                  className={`${secondary} mt-3`}
                  onClick={() => setSecret("")}
                >
                  Dismiss secret
                </button>
              </div>
            )}
            <div className="mt-5 space-y-3">
              {keys.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3"
                >
                  <div>
                    <p>{k.name}</p>
                    <p className="text-xs text-white/60">
                      {k.scopes.join(", ")} · expires{" "}
                      {new Date(k.expires_at).toLocaleDateString()}{" "}
                      {k.revoked_at ? "· revoked" : ""}
                    </p>
                  </div>
                  {!k.revoked_at && (
                    <button
                      className={secondary}
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await api(`keys/${k.id}`, "DELETE");
                          setKeys((await api<{ keys: ApiKey[] }>("keys")).keys);
                        })
                      }
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          {overview && (
            <div className={panel}>
              <h2 className="text-lg">Audit trail</h2>
              <Audit rows={overview.audit} />
            </div>
          )}
        </>
      )}
      {tab === "Developer Center" && (
        <div className={`${panel} space-y-5`}>
          <h2 className="text-xl">Integrate once. Release with confidence.</h2>
          <p className="text-white/60">
            Register the actual package identity and trusted signing
            certificate, create a release, upload its signed APK, then run the
            isolated validator. Approval and publication are separate
            operations.
          </p>
          <code
            tabIndex={0}
            aria-label="Example update API request"
            className="block overflow-auto rounded-xl bg-black/40 p-4 text-sm text-sky-200"
          >
            GET
            /api/v1/apps/&#123;slug&#125;/updates?platform=android&amp;versionCode=1&amp;channel=stable&amp;sdkVersion=35&amp;architecture=arm64-v8a
          </code>
          <p className="text-sm text-white/60">
            The Android SDK verifies the signed manifest against pinned keys,
            then checks package identity, version, size, checksum and signing
            certificate before opening the OS installer. Use the separate Play
            variant for Google Play builds.
          </p>
          <a href="/app-hub/openapi.json" className={secondary}>
            OpenAPI specification
          </a>
          <p className="text-sm text-white/60">
            Repository documentation: docs/app-hub/README.md. SDK source:
            packages/cel3-update-sdk. Sample app:
            packages/cel3-update-sdk/sample.
          </p>
        </div>
      )}
      {tab === "Settings" && (
        <div className={`${panel} space-y-4`}>
          <h2 className="text-xl">Infrastructure configuration</h2>
          <p className="text-white/60">
            CEL3 App Hub uses the existing admin authentication and PostgreSQL
            database. Secrets and storage configuration are managed in the
            hosting environment.
          </p>
          <p>
            Private storage:{" "}
            {overview?.storageConfigured ? "configured" : "not configured"}
          </p>
          <p>
            Manifest signing:{" "}
            {overview?.signingConfigured ? "configured" : "not configured"}
          </p>
          <p className="text-sm text-white/50">
            Configure HUB_BLOB_READ_WRITE_TOKEN, HUB_MANIFEST_PRIVATE_KEY,
            HUB_MANIFEST_KEY_ID and HUB_PUBLIC_ORIGIN. A dedicated Android
            validation runner must be running before uploaded releases can pass
            review. See the deployment checklist before enabling live
            distribution.
          </p>
        </div>
      )}
    </div>
  );
}
function Audit({ rows }: { rows: Overview["audit"] }) {
  return (
    <div className="mt-4 divide-y divide-white/10">
      {rows.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap justify-between gap-2 py-3 text-sm"
        >
          <div>
            <p className="text-white/80">{r.action}</p>
            <p className="mt-1 text-xs text-white/60">
              {r.actor} · {r.entity_id}
            </p>
          </div>
          <time className="text-xs text-white/60">
            {new Date(r.created_at).toLocaleString()}
          </time>
        </div>
      ))}
      {rows.length === 0 && (
        <p className="py-6 text-white/60">No activity recorded.</p>
      )}
    </div>
  );
}
