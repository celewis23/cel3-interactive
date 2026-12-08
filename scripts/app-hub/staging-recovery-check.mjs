process.on("uncaughtException", (e) => {
  console.error(e.message);
  process.exit(1);
});
import fs from "node:fs/promises";
import {
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { PGlite } from "@electric-sql/pglite";
import { get } from "@vercel/blob";
const secrets = JSON.parse(
  await fs.readFile(".app-hub-staging/secrets.json", "utf8"),
);
if (new URL(secrets.DATABASE_URL).pathname !== "/cel3_app_hub_staging")
  throw Error("Staging database only");
const sql = neon(secrets.DATABASE_URL);
const names = (
  await sql.query(
    "SELECT tablename FROM pg_tables WHERE schemaname='public' AND (tablename LIKE 'hub_%' OR tablename='app_documents') ORDER BY tablename",
  )
).map((x) => x.tablename);
if (names.some((n) => !/^hub_[a-z_]+$|^app_documents$/.test(n)))
  throw Error("Unexpected table");
const result = await sql.transaction(
  names.map((n) => sql.query(`SELECT to_jsonb(t) AS row FROM "${n}" t`)),
  { isolationLevel: "RepeatableRead", readOnly: true },
);
const tables = Object.fromEntries(
  names.map((n, i) => [n, result[i].map((x) => x.row)]),
);
const blobs = [];
for (const artifact of tables.hub_artifacts.filter((a) => a.pathname)) {
  const r = await get(artifact.pathname, {
    access: "private",
    token: secrets.HUB_BLOB_READ_WRITE_TOKEN,
  });
  if (!r?.stream) throw Error("Missing backup object");
  let chunks = [];
  for await (const chunk of r.stream) chunks.push(Buffer.from(chunk));
  const data = Buffer.concat(chunks);
  const sha256 = createHash("sha256").update(data).digest("hex");
  if (artifact.sha256 && sha256 !== artifact.sha256)
    throw Error("Object checksum mismatch");
  blobs.push({
    pathname: artifact.pathname,
    sha256,
    data: data.toString("base64"),
  });
}
const backup = {
  createdAt: new Date().toISOString(),
  environment: "staging",
  tables,
  blobs,
  manifestKey: {
    id: secrets.HUB_MANIFEST_KEY_ID,
    privateKey: secrets.HUB_MANIFEST_PRIVATE_KEY,
    publicKey: secrets.manifestPublicKey,
  },
};
await fs.mkdir(".app-hub-staging/backups", { recursive: true });
const key = randomBytes(32),
  iv = randomBytes(12),
  cipher = createCipheriv("aes-256-gcm", key, iv);
const payload = Buffer.concat([
  cipher.update(JSON.stringify(backup)),
  cipher.final(),
]);
await fs.writeFile(".app-hub-staging/backups/rehearsal-key.bin", key, {
  mode: 0o600,
});
await fs.writeFile(
  ".app-hub-staging/backups/staging.enc",
  Buffer.concat([iv, cipher.getAuthTag(), payload]),
  { mode: 0o600 },
);
const saved = await fs.readFile(".app-hub-staging/backups/staging.enc"),
  decipher = createDecipheriv(
    "aes-256-gcm",
    await fs.readFile(".app-hub-staging/backups/rehearsal-key.bin"),
    saved.subarray(0, 12),
  );
decipher.setAuthTag(saved.subarray(12, 28));
const recovered = JSON.parse(
  Buffer.concat([decipher.update(saved.subarray(28)), decipher.final()]),
);
const restored = new PGlite();
try {
  await restored.exec(
    await fs.readFile("db/migrations/015_document_store.sql", "utf8"),
  );
  await restored.exec(
    await fs.readFile("db/migrations/023_app_hub.sql", "utf8"),
  );
  await restored.exec("SET session_replication_role='replica'");
  await restored.exec(
    `TRUNCATE ${names.map((n) => '"' + n + '"').join(",")} CASCADE`,
  );
  for (const [name, rows] of Object.entries(recovered.tables))
    if (rows.length)
      await restored.query(
        `INSERT INTO "${name}" OVERRIDING SYSTEM VALUE SELECT * FROM jsonb_populate_recordset(NULL::"${name}", $1::jsonb)`,
        [JSON.stringify(rows)],
      );
  await restored.exec("SET session_replication_role='origin'");
  // Rebuild foreign keys so PostgreSQL checks the recovered rows, and resume identity sequences.
  const foreignKeys = (
    await restored.query(
      "SELECT conname, conrelid::regclass::text AS table_name, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace",
    )
  ).rows;
  const quote = (name) => '"' + name.replaceAll('"', '""') + '"';
  for (const constraint of foreignKeys) {
    await restored.exec(
      `ALTER TABLE ${quote(constraint.table_name)} DROP CONSTRAINT ${quote(constraint.conname)}`,
    );
    await restored.exec(
      `ALTER TABLE ${quote(constraint.table_name)} ADD CONSTRAINT ${quote(constraint.conname)} ${constraint.definition}`,
    );
  }
  for (const name of ["hub_audit", "hub_events"])
    await restored.exec(
      `SELECT setval(pg_get_serial_sequence('${name}','id'), COALESCE((SELECT MAX(id) FROM ${name}),0)+1, false)`,
    );
  const counts = {};
  for (const name of names) {
    const rows = (
      await restored.query(`SELECT to_jsonb(t) AS row FROM "${name}" t`)
    ).rows.map((x) => x.row);
    const canonical = (a) =>
      JSON.stringify(a.map((r) => JSON.stringify(r)).sort());
    if (canonical(rows) !== canonical(recovered.tables[name]))
      throw Error("Restored rows differ: " + name);
    counts[name] = rows.length;
  }
  for (const blob of recovered.blobs)
    if (
      createHash("sha256")
        .update(Buffer.from(blob.data, "base64"))
        .digest("hex") !== blob.sha256
    )
      throw Error("Recovered object mismatch");
  if (recovered.manifestKey.privateKey !== secrets.HUB_MANIFEST_PRIVATE_KEY)
    throw Error("Signing identity changed");
  const report = {
    checkedAt: new Date().toISOString(),
    environment: "staging",
    source: "live consistent PostgreSQL snapshot and private artifact objects",
    restoreTarget:
      "separate local PGlite PostgreSQL engine; no live rows overwritten",
    encryption:
      "AES-256-GCM; key kept outside archive in ignored local directory",
    tableCounts: counts,
    artifactObjectsVerified: recovered.blobs.length,
    signingIdentityPreserved: true,
    managedDatabaseRestoreVerified: false,
  };
  await fs.writeFile(
    "docs/app-hub/staging-recovery-results.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await restored.close();
}
