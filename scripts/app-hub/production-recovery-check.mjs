process.on("uncaughtException", (e) => {
  console.error(e.message);
  process.exit(1);
});
import fs from "node:fs/promises";
import { createDecipheriv } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
const bytes = await fs.readFile(".app-hub-production/pre-hub-database.enc"),
  key = await fs.readFile(".app-hub-production/backup-key.bin");
const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
cipher.setAuthTag(bytes.subarray(12, 28));
const backup = JSON.parse(
  Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]),
);
if (backup.database !== "cel3_interactive")
  throw Error("Unexpected backup database");
const names = Object.keys(backup.tables);
if (names.some((n) => !/^[a-z_]+$/.test(n)))
  throw Error("Unexpected table name");
const local = new PGlite();
try {
  for (const migration of backup.migrationFiles
    .filter((m) => m.name < "023_app_hub.sql")
    .sort((a, b) => a.name.localeCompare(b.name)))
    await local.exec(migration.sql);
  await local.exec("SET session_replication_role='replica'");
  await local.exec(
    `TRUNCATE ${names.map((n) => '"' + n + '"').join(",")} CASCADE`,
  );
  for (const [name, rows] of Object.entries(backup.tables)) {
    for (let i = 0; i < rows.length; i += 250)
      await local.query(
        `INSERT INTO "${name}" OVERRIDING SYSTEM VALUE SELECT * FROM jsonb_populate_recordset(NULL::"${name}",$1::jsonb)`,
        [JSON.stringify(rows.slice(i, i + 250))],
      );
  }
  await local.exec("SET session_replication_role='origin'");
  const fk = (
    await local.query(
      "SELECT conname,conrelid::regclass::text AS table_name,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace",
    )
  ).rows;
  const quote = (n) => '"' + n.replaceAll('"', '""') + '"';
  for (const c of fk) {
    await local.exec(
      `ALTER TABLE ${quote(c.table_name)} DROP CONSTRAINT ${quote(c.conname)}`,
    );
    await local.exec(
      `ALTER TABLE ${quote(c.table_name)} ADD CONSTRAINT ${quote(c.conname)} ${c.definition}`,
    );
  }
  const identities = (
    await local.query(
      "SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND (is_identity='YES' OR column_default LIKE 'nextval%')",
    )
  ).rows;
  for (const c of identities)
    await local.exec(
      `SELECT setval(pg_get_serial_sequence('${c.table_name}','${c.column_name}'), COALESCE((SELECT MAX(${quote(c.column_name)}) FROM ${quote(c.table_name)}),0)+1,false)`,
    );
  let rowCount = 0;
  for (const name of names) {
    const rows = (
      await local.query(`SELECT to_jsonb(t) AS row FROM "${name}" t`)
    ).rows.map((r) => r.row);
    const canonical = (rows) =>
      JSON.stringify(rows.map((r) => JSON.stringify(r)).sort());
    if (canonical(rows) !== canonical(backup.tables[name]))
      throw Error("Recovered rows differ for " + name);
    rowCount += rows.length;
  }
  const report = {
    checkedAt: new Date().toISOString(),
    source: "Verified encrypted pre-Hub production snapshot",
    restoreTarget:
      "Separate local PGlite PostgreSQL engine; no live database changes",
    tablesVerified: names.length,
    rowsVerified: rowCount,
    foreignKeysRevalidated: true,
    identitySequencesReset: true,
    managedProviderRestoreVerified: false,
  };
  await fs.writeFile(
    "docs/app-hub/production-recovery-results.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await local.close();
}
