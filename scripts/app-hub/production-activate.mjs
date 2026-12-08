process.on("uncaughtException", (e) => {
  console.error(e.message);
  process.exit(1);
});
import fs from "node:fs/promises";
import {
  generateKeyPairSync,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHash,
  createPublicKey,
} from "node:crypto";
import nextEnv from "@next/env";
import { neon } from "@neondatabase/serverless";
import { sqlStatements } from "../lib/sql-migrations.mjs";
if (!process.argv.includes("--apply"))
  throw new Error(
    "Production activation requires explicit --apply after reviewing docs/app-hub/production-activation-plan.md",
  );
nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
const projectId = "prj_6zz2N4HC9KQlmvnDDGHpMB7CAjXv",
  teamId = "team_TiBsCvg6TESoU95AVqToWZgI",
  origin = "https://cel3interactive.com",
  storeName = "cel3-app-hub-production-private";
const statePath = "docs/app-hub/production-state.json",
  directory = ".app-hub-production";
await fs.mkdir(directory, { recursive: true });
async function read(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    return fallback;
  }
}
let state = await read(statePath, {
  projectId,
  teamId,
  origin,
  environment: "production",
  approvedAt: "2026-12-08",
  applicationsRemainPrivate: true,
});
if (
  state.projectId !== projectId ||
  state.teamId !== teamId ||
  state.origin !== origin
)
  throw Error("Production target identity mismatch");
const save = () =>
  fs.writeFile(statePath, JSON.stringify(state, null, 2) + "\n");
let secrets = await read(directory + "/secrets.json", {});
if (state.configured) {
  if (!secrets.HUB_MANIFEST_PRIVATE_KEY)
    throw Error(
      "Restore the established production signing secret; activation must never silently rotate it",
    );
  const pin = await read(
    "docs/app-hub/production-manifest-public-key.json",
    {},
  );
  const publicKey = createPublicKey(secrets.HUB_MANIFEST_PRIVATE_KEY)
    .export({ type: "spki", format: "der" })
    .toString("base64");
  if (
    publicKey !== pin.x509Ed25519PublicKeyBase64 ||
    secrets.HUB_MANIFEST_KEY_ID !== pin.keyId
  )
    throw Error(
      "Local production signing identity differs from the established public pin",
    );
}
if (state.backupVerified) {
  await fs.access(directory + "/pre-hub-database.enc");
  await fs.access(directory + "/backup-key.bin");
}
const saveSecrets = () =>
  fs.writeFile(directory + "/secrets.json", JSON.stringify(secrets, null, 2), {
    mode: 0o600,
  });
async function api(path, method = "GET", body) {
  const separator = path.includes("?") ? "&" : "?";
  const r = await fetch(
    "https://api.vercel.com" + path + separator + "teamId=" + teamId,
    {
      method,
      headers: {
        Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(120000),
    },
  );
  const text = await r.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw Error("Unexpected Vercel response");
  }
  if (!r.ok)
    throw Error(
      `Vercel ${method} ${path.split("?")[0]} failed (${r.status}): ${data.error?.code ?? "request rejected"}`,
    );
  return data;
}
const project = await api("/v9/projects/" + projectId);
if (
  project.id !== projectId ||
  project.name !== "cel3-interactive" ||
  project.accountId !== teamId
)
  throw Error("Refusing non-production target");
const pulled = (await api("/v3/env/pull/" + projectId + "/production")).env;
if (!pulled?.ADMIN_SESSION_SECRET || pulled.ADMIN_SESSION_SECRET.length < 32)
  throw Error(
    "Existing production session secret does not meet Hub requirements",
  );
if (!process.env.DATABASE_URL)
  throw Error(
    "Operator production DATABASE_URL is required; sensitive hosted variable cannot be exported",
  );
const db = neon(process.env.DATABASE_URL);
const [identity] = await db.query(
  "SELECT current_database() AS database,current_user AS role",
);
if (
  identity.database !== "cel3_interactive" ||
  identity.role !== "cel3_interactive_owner"
)
  throw Error("Unexpected production database identity");
const names = (
  await db.query(
    "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
  )
).map((r) => r.tablename);
if (names.some((n) => !/^[a-z_]+$/.test(n)))
  throw Error("Unexpected backup table name");
if (!state.backupVerified) {
  const metadataQueries = [
    "SELECT table_name,column_name,ordinal_position,data_type,udt_name,is_nullable,column_default,is_identity,identity_generation FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position",
    "SELECT conrelid::regclass::text AS table_name,conname,contype,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace='public'::regnamespace",
    "SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public'",
    "SELECT p.proname,pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'",
    "SELECT event_object_table,trigger_name,action_statement FROM information_schema.triggers WHERE trigger_schema='public'",
    "SELECT * FROM information_schema.sequences WHERE sequence_schema='public'",
    "SELECT * FROM pg_views WHERE schemaname='public'",
  ];
  const snapshot = await db.transaction(
    [
      ...names.map((n) => db.query(`SELECT to_jsonb(t) AS row FROM "${n}" t`)),
      ...metadataQueries.map((q) => db.query(q)),
    ],
    { isolationLevel: "RepeatableRead", readOnly: true },
  );
  const tables = Object.fromEntries(
    names.map((n, i) => [n, snapshot[i].map((r) => r.row)]),
  );
  const backup = {
    createdAt: new Date().toISOString(),
    database: identity.database,
    tables,
    catalog: snapshot.slice(names.length),
    migrationFiles: await Promise.all(
      (await fs.readdir("db/migrations"))
        .filter((n) => n.endsWith(".sql"))
        .map(async (name) => ({
          name,
          sql: await fs.readFile("db/migrations/" + name, "utf8"),
        })),
    ),
  };
  const plaintext = Buffer.from(JSON.stringify(backup)),
    key = randomBytes(32),
    iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv),
    ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  await fs.writeFile(directory + "/backup-key.bin", key, { mode: 0o600 });
  await fs.writeFile(
    directory + "/pre-hub-database.enc",
    Buffer.concat([iv, cipher.getAuthTag(), ciphertext]),
    { mode: 0o600 },
  );
  const archive = await fs.readFile(directory + "/pre-hub-database.enc");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    await fs.readFile(directory + "/backup-key.bin"),
    archive.subarray(0, 12),
  );
  decipher.setAuthTag(archive.subarray(12, 28));
  const restored = Buffer.concat([
    decipher.update(archive.subarray(28)),
    decipher.final(),
  ]);
  if (!plaintext.equals(restored))
    throw Error("Production backup decryption verification failed");
  state.backupVerified = true;
  state.backupAt = backup.createdAt;
  state.backupTableCount = names.length;
  state.backupRows = Object.values(tables).reduce(
    (sum, r) => sum + r.length,
    0,
  );
  state.backupSha256 = createHash("sha256").update(plaintext).digest("hex");
  state.managedRestoreVerified = false;
  await save();
  console.log(
    JSON.stringify({
      backupVerified: true,
      tables: names.length,
      rows: state.backupRows,
    }),
  );
}
if (!state.migrated) {
  const [exists] = await db.query(
    "SELECT to_regclass('public.hub_applications') IS NOT NULL AS present",
  );
  if (exists.present)
    throw Error("Hub schema exists without matching activation state");
  const statements = sqlStatements(
    await fs.readFile("db/migrations/023_app_hub.sql", "utf8"),
  );
  await db.transaction(statements.map((s) => db.query(s)));
  state.migrated = true;
  await save();
}
if (!secrets.HUB_MANIFEST_PRIVATE_KEY) {
  const pair = generateKeyPairSync("ed25519");
  secrets.HUB_MANIFEST_PRIVATE_KEY = pair.privateKey.export({
    type: "pkcs8",
    format: "pem",
  });
  secrets.manifestPublicKey = pair.publicKey
    .export({ type: "spki", format: "der" })
    .toString("base64");
  secrets.HUB_MANIFEST_KEY_ID = "cel3-production-2026-12";
  await saveSecrets();
}
if (!state.blobStoreId) {
  const stores = await api("/v1/storage/stores");
  if (stores.stores.some((s) => s.name === storeName))
    throw Error("Production store exists without matching activation record");
  const result = await api("/v1/storage/stores/blob", "POST", {
    name: storeName,
    region: "iad1",
    access: "private",
  });
  state.blobStoreId = result.store.id;
  await save();
}
const store = await api("/v1/storage/stores/" + state.blobStoreId);
if (store.store?.name !== storeName || store.store?.access !== "private")
  throw Error("Production storage identity/privacy mismatch");
if (!state.blobConnected) {
  await api(
    "/v1/storage/stores/" + state.blobStoreId + "/connections",
    "POST",
    {
      envVarEnvironments: ["production"],
      projectId,
      type: "integration",
      envVarPrefix: "HUB",
    },
  );
  state.blobConnected = true;
  await save();
}
const environment = (await api("/v3/env/pull/" + projectId + "/production"))
  .env;
const blobToken = environment.HUB_READ_WRITE_TOKEN;
if (!/^vercel_blob_rw_/.test(blobToken ?? ""))
  throw Error("Managed private-store token unavailable");
secrets.HUB_BLOB_READ_WRITE_TOKEN = blobToken;
secrets.HUB_PUBLIC_ORIGIN = origin;
await saveSecrets();
const values = {
  HUB_BLOB_READ_WRITE_TOKEN: blobToken,
  HUB_PUBLIC_ORIGIN: origin,
  HUB_MANIFEST_PRIVATE_KEY: secrets.HUB_MANIFEST_PRIVATE_KEY,
  HUB_MANIFEST_KEY_ID: secrets.HUB_MANIFEST_KEY_ID,
};
const envs = (await api("/v10/projects/" + projectId + "/env")).envs;
for (const [key, value] of Object.entries(values)) {
  const existing = envs.find(
    (e) => e.key === key && e.target.includes("production"),
  );
  if (existing)
    await api("/v9/projects/" + projectId + "/env/" + existing.id, "PATCH", {
      value,
      type: "encrypted",
      target: ["production"],
    });
  else
    await api("/v10/projects/" + projectId + "/env", "POST", {
      key,
      value,
      type: "encrypted",
      target: ["production"],
    });
}
state.configured = true;
state.productionOrigin = origin;
await save();
await fs.writeFile(
  "docs/app-hub/production-manifest-public-key.json",
  JSON.stringify(
    {
      environment: "production",
      origin,
      keyId: secrets.HUB_MANIFEST_KEY_ID,
      x509Ed25519PublicKeyBase64: secrets.manifestPublicKey,
    },
    null,
    2,
  ) + "\n",
);
const apps = await db.query(
  "SELECT slug,visibility,status,package_name FROM hub_applications",
);
if (
  apps.length !== 1 ||
  apps[0].slug !== "project-bounce" ||
  apps[0].visibility !== "internal" ||
  apps[0].status !== "draft" ||
  apps[0].package_name !== null
)
  throw Error("Unexpected production seed state");
console.log(
  JSON.stringify({
    productionConfigured: true,
    projectId,
    privateBlobStore: state.blobStoreId,
    applications: apps,
    productionReleasesPublished: 0,
  }),
);
