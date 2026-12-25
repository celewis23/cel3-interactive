import Link from "next/link";
import { cookies } from "next/headers";
import OwnerDownloadForm from "@/components/apps/OwnerDownloadForm";
import { OWNER_DOWNLOAD_COOKIE, verifyOwnerDownloadGrant } from "@/lib/app-hub/owner-download";
export const dynamic = "force-dynamic";
export const metadata = { title: "Owner Console download", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ platform?: string }> }) {
  const platform = (await searchParams).platform === "windows" ? "windows" : "android";
  const cookieStore = await cookies();
  return <main className="mx-auto max-w-xl px-6 py-10">
    <Link href="/apps/cel3-console" className="hub-accent text-sm">← Owner Console</Link>
    <section className="hub-card mt-6 rounded-3xl p-8">
      <h1 className="text-3xl font-semibold">Owner Console download</h1>
      <p className="hub-muted mt-4">Enter your access code to download the owner app. You will still need your owner account to sign in.</p>
      <OwnerDownloadForm platform={platform} unlocked={verifyOwnerDownloadGrant(cookieStore.get(OWNER_DOWNLOAD_COOKIE)?.value)} />
    </section>
  </main>;
}
