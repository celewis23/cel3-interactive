// Operator-only staging provisioning. Requires explicit user authorization before execution.
// Persists secrets only in the gitignored local staging directory; never logs provider credentials.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomBytes, randomInt, generateKeyPairSync } from "node:crypto";
import nextEnv from "@next/env";
import { neon } from "@neondatabase/serverless";
import { sqlStatements } from "../lib/sql-migrations.mjs";

nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
const directory = join(process.cwd(), ".app-hub-staging");
mkdirSync(directory, { recursive: true });
const secretPath = join(directory, "secrets.json");
const statePath = join(process.cwd(), "docs/app-hub/staging-state.json");
const state = existsSync(statePath)
  ? JSON.parse(readFileSync(statePath, "utf8"))
  : {
      teamId: "team_TiBsCvg6TESoU95AVqToWZgI",
      projectName: "cel3-app-hub-staging",
      database: "cel3_app_hub_staging",
      databaseRole: "cel3_hub_staging_owner",
    };
if (
  state.projectName !== "cel3-app-hub-staging" ||
  state.database !== "cel3_app_hub_staging" ||
  state.databaseRole !== "cel3_hub_staging_owner" ||
  state.teamId !== "team_TiBsCvg6TESoU95AVqToWZgI"
)
  throw new Error(
    "Staging resource identity does not match the approved environment",
  );
const saveState = () =>
  writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
const secrets = existsSync(secretPath)
  ? JSON.parse(readFileSync(secretPath, "utf8"))
  : {};
if (!secrets.databasePassword) {
  const pair = generateKeyPairSync("ed25519");
  Object.assign(secrets, {
    databasePassword: randomBytes(32).toString("hex"),
    ADMIN_USERNAME: "app-hub-staging",
    ADMIN_PASSWORD: randomBytes(24).toString("base64url"),
    ADMIN_PIN: String(randomInt(100000, 1000000)),
    ADMIN_SESSION_SECRET: randomBytes(48).toString("hex"),
    HUB_MANIFEST_PRIVATE_KEY: pair.privateKey.export({
      type: "pkcs8",
      format: "pem",
    }),
    HUB_MANIFEST_KEY_ID: "cel3-staging-20261207",
    manifestPublicKey: pair.publicKey
      .export({ type: "spki", format: "der" })
      .toString("base64"),
  });
  writeFileSync(secretPath, JSON.stringify(secrets, null, 2), { mode: 0o600 });
}
const saveSecrets = () =>
  writeFileSync(secretPath, JSON.stringify(secrets, null, 2), { mode: 0o600 });
async function vercel(path, method = "GET", body) {
  const response = await fetch(
    `https://api.vercel.com${path}${path.includes("?") ? "&" : "?"}teamId=${state.teamId}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const responseText = await response.text();
  const data = responseText ? JSON.parse(responseText) : {};
  if (!response.ok) {
    const error = new Error(
      `Vercel ${method} ${path.split("?")[0]} failed: ${response.status} ${data.error?.code ?? ""} ${data.error?.message ?? ""}`,
    );
    error.status = response.status;
    throw error;
  }
  return data;
}
async function run() {
  if (!process.env.VERCEL_TOKEN || !process.env.DATABASE_URL)
    throw new Error("Missing configured Vercel or database credentials");
  const root = neon(process.env.DATABASE_URL);
  const [identity] = await root.query(
    "SELECT current_database() AS database,current_user AS role",
  );
  if (
    identity.database === state.database ||
    identity.role === state.databaseRole
  )
    throw new Error(
      "Expected the existing administrative database connection, not a staging login",
    );
  if (!state.databaseCreated) {
    const role = (
      await root.query("SELECT rolname FROM pg_roles WHERE rolname=$1", [
        state.databaseRole,
      ])
    )[0];
    if (!role) {
      await root.query(
        `CREATE ROLE ${state.databaseRole} LOGIN PASSWORD '${secrets.databasePassword}' NOCREATEDB NOCREATEROLE`,
      );
      state.roleCreated = true;
      saveState();
    } else if (!state.roleCreated)
      throw new Error(
        "Staging role already exists without a matching provisioning record; refusing to replace its credentials",
      );
    const database = (
      await root.query("SELECT datname FROM pg_database WHERE datname=$1", [
        state.database,
      ])
    )[0];
    if (!database) {
      const administrativeRole =
        '"' + identity.role.replaceAll('"', '""') + '"';
      await root.query(`GRANT ${state.databaseRole} TO ${administrativeRole}`);
      await root.query(
        `CREATE DATABASE ${state.database} OWNER ${state.databaseRole}`,
      );
      state.databaseCreated = true;
      saveState();
    } else if (!state.databaseCreated)
      throw new Error(
        "Staging database exists without a matching provisioning record",
      );
    await root.query(`REVOKE ALL ON DATABASE ${state.database} FROM PUBLIC`);
  }
  const stageUrl = new URL(process.env.DATABASE_URL);
  stageUrl.username = state.databaseRole;
  stageUrl.password = secrets.databasePassword;
  stageUrl.pathname = `/${state.database}`;
  secrets.DATABASE_URL = stageUrl.href;
  saveSecrets();
  const stage = neon(secrets.DATABASE_URL);
  if (!state.migrated) {
    for (const name of ["015_document_store.sql", "023_app_hub.sql"]) {
      const statements = sqlStatements(
        readFileSync(join(process.cwd(), "db/migrations", name), "utf8"),
      );
      await stage.transaction(
        statements.map((statement) => stage.query(statement)),
      );
      state[name] = true;
      saveState();
    }
    state.migrated = true;
    saveState();
  }
  const verification = await stage.query(
    "SELECT current_database() AS database,current_user AS role,(SELECT count(*) FROM hub_applications) AS applications",
  );
  console.log(JSON.stringify({ stagingDatabase: verification[0] }));
  if (!state.projectId) {
    const existing = await vercel("/v9/projects?limit=100");
    if (existing.projects.some((p) => p.name === state.projectName))
      throw new Error(
        "Staging project name already exists without a provisioning record",
      );
    const project = await vercel("/v11/projects", "POST", {
      name: state.projectName,
      framework: "nextjs",
      publicSource: false,
      installCommand: "npm ci",
      buildCommand: "npm run build",
    });
    state.projectId = project.id;
    saveState();
  }
  const projectIdentity = await vercel(`/v9/projects/${state.projectId}`);
  if (
    projectIdentity.name !== state.projectName ||
    projectIdentity.accountId !== state.teamId ||
    state.projectId === "prj_6zz2N4HC9KQlmvnDDGHpMB7CAjXv"
  )
    throw new Error(
      "Refusing to configure a project outside the approved staging target",
    );
  await vercel(`/v9/projects/${state.projectId}`, "PATCH", {
    nodeVersion: "22.x",
    resourceConfig: {
      buildMachineSelection: "fixed",
      buildMachineType: "standard",
    },
    ssoProtection: null,
  });
  if (!state.blobStoreId) {
    const existing = await vercel("/v1/storage/stores");
    if (existing.stores.some((s) => s.name === "cel3-app-hub-staging-private"))
      throw new Error(
        "Staging store already exists without a provisioning record",
      );
    const response = await vercel("/v1/storage/stores/blob", "POST", {
      name: "cel3-app-hub-staging-private",
      region: "iad1",
      access: "private",
    });
    state.blobStoreId = response.store.id;
    saveState();
  }
  const storeIdentity = await vercel(`/v1/storage/stores/${state.blobStoreId}`);
  if (
    storeIdentity.store?.name !== "cel3-app-hub-staging-private" ||
    storeIdentity.store?.access !== "private"
  )
    throw new Error(
      "Refusing to connect a store outside the approved private staging target",
    );
  if (!state.blobConnected) {
    const current = await vercel(
      `/v10/projects/${state.projectId}/env?decrypt=true`,
    );
    if (
      !current.envs.some((e) =>
        ["HUB_BLOB_READ_WRITE_TOKEN", "HUB_READ_WRITE_TOKEN"].includes(e.key),
      )
    )
      await vercel(
        `/v1/storage/stores/${state.blobStoreId}/connections`,
        "POST",
        {
          envVarEnvironments: ["production", "preview", "development"],
          projectId: state.projectId,
          type: "integration",
          envVarPrefix: "HUB",
        },
      );
    state.blobConnected = true;
    saveState();
  }
  const envs = await vercel(
    `/v10/projects/${state.projectId}/env?decrypt=true`,
  );
  const pulled = await vercel(`/v3/env/pull/${state.projectId}/production`);
  const blobToken =
    pulled.env?.HUB_READ_WRITE_TOKEN ?? pulled.env?.HUB_BLOB_READ_WRITE_TOKEN;
  if (!/^vercel_blob_rw_/.test(blobToken ?? ""))
    throw new Error(
      "The staging store connection did not provide a valid decrypted read/write token",
    );
  secrets.HUB_BLOB_READ_WRITE_TOKEN = blobToken;
  saveSecrets();
  const domains = await vercel(`/v9/projects/${state.projectId}/domains`);
  const domain = domains.domains.find((d) => d.name.endsWith(".vercel.app"));
  if (!domain) throw new Error("Staging project default domain is unavailable");
  secrets.HUB_PUBLIC_ORIGIN = `https://${domain.name}`;
  state.origin = secrets.HUB_PUBLIC_ORIGIN;
  saveSecrets();
  saveState();
  const values = {
    DATABASE_URL: secrets.DATABASE_URL,
    HUB_BLOB_READ_WRITE_TOKEN: secrets.HUB_BLOB_READ_WRITE_TOKEN,
    ADMIN_USERNAME: secrets.ADMIN_USERNAME,
    ADMIN_PASSWORD: secrets.ADMIN_PASSWORD,
    ADMIN_PIN: secrets.ADMIN_PIN,
    ADMIN_SESSION_SECRET: secrets.ADMIN_SESSION_SECRET,
    HUB_MANIFEST_PRIVATE_KEY: secrets.HUB_MANIFEST_PRIVATE_KEY,
    HUB_MANIFEST_KEY_ID: secrets.HUB_MANIFEST_KEY_ID,
    HUB_PUBLIC_ORIGIN: secrets.HUB_PUBLIC_ORIGIN,
    NEXT_PUBLIC_SITE_URL: secrets.HUB_PUBLIC_ORIGIN,
    HUB_STAGING: "true",
  };
  for (const [key, value] of Object.entries(values)) {
    const current = envs.envs.find(
      (e) => e.key === key && e.target?.includes("production"),
    );
    if (current)
      await vercel(
        `/v9/projects/${state.projectId}/env/${current.id}`,
        "PATCH",
        {
          value,
          type: "encrypted",
          target: ["production", "preview", "development"],
        },
      );
    else
      await vercel(`/v10/projects/${state.projectId}/env`, "POST", {
        key,
        value,
        type: "encrypted",
        target: ["production", "preview", "development"],
      });
  }
  writeFileSync(
    join(process.cwd(), "docs/app-hub/staging-manifest-public-key.json"),
    JSON.stringify(
      {
        keyId: secrets.HUB_MANIFEST_KEY_ID,
        x509Base64: secrets.manifestPublicKey,
        environment: "staging",
      },
      null,
      2,
    ) + "\n",
  );
  state.configured = true;
  saveState();
  console.log(
    JSON.stringify({
      projectId: state.projectId,
      blobStoreId: state.blobStoreId,
      origin: state.origin,
      configured: true,
      secrets: "Stored only in gitignored .app-hub-staging/secrets.json",
    }),
  );
}
run().catch((error) => {
  console.error("Staging provisioning stopped:", error.code ?? error.message);
  process.exitCode = 1;
});
