import { neon } from "@neondatabase/serverless";
import { sql } from "@/lib/postgres";
export { sql };
export type HubApp = {
  id: string;
  organization_id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  publisher: string;
  category: string;
  platform: "android" | "web" | "windows";
  visibility: string;
  status: string;
  package_name: string | null;
  launch_url: string | null;
  support_url: string | null;
  privacy_url: string | null;
  documentation_url: string | null;
  icon_url: string | null;
  video_url: string | null;
  features: string[];
  screenshots: string[];
  created_at: string;
  updated_at: string;
};
export type HubRelease = {
  id: string;
  application_id: string;
  platform: string;
  version_name: string;
  version_code: number;
  channel: string;
  status: string;
  release_notes: string[];
  minimum_sdk: number;
  minimum_windows_build?: number | null;
  minimum_app_version: number;
  architectures: string[];
  required: boolean;
  published_at: string;
  created_at: string;
  scheduled_at: string | null;
};
export type Artifact = {
  id: string;
  release_id: string;
  pathname: string;
  filename: string;
  size_bytes: number;
  sha256: string;
  signing_sha256: string;
  package_name: string;
  storage_url: string;
  validated: boolean;
  validation_metadata?: Record<string, unknown>;
};
export async function transaction<T>(
  actor: string,
  statements: { query: string; params?: unknown[] }[],
): Promise<T[][]> {
  if (!process.env.DATABASE_URL) throw new Error("Missing DATABASE_URL");
  const db = neon(process.env.DATABASE_URL);
  const result = await db.transaction([
    db.query("SELECT set_config('hub.actor',$1,true)", [actor]),
    ...statements.map((s) => db.query(s.query, s.params ?? [])),
  ]);
  return result.slice(1) as T[][];
}
export async function findApp(identifier: string) {
  return (
    await sql.query<HubApp>(
      "SELECT * FROM hub_applications WHERE id::text=$1 OR slug=$1",
      [identifier],
    )
  )[0];
}
