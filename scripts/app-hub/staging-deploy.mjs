import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve, relative, join } from "node:path";
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
const statePath = resolve("docs/app-hub/staging-state.json");
const state = JSON.parse(readFileSync(statePath, "utf8"));
if (
  !state.configured ||
  state.projectName !== "cel3-app-hub-staging" ||
  state.projectId === "prj_6zz2N4HC9KQlmvnDDGHpMB7CAjXv"
)
  throw new Error("An isolated, configured staging project is required");
const identityResponse = await fetch(
  `https://api.vercel.com/v9/projects/${state.projectId}?teamId=${state.teamId}`,
  { headers: { Authorization: `Bearer ${process.env.VERCEL_TOKEN}` } },
);
const identity = await identityResponse.json();
if (
  !identityResponse.ok ||
  identity.name !== "cel3-app-hub-staging" ||
  identity.accountId !== state.teamId
)
  throw new Error("Refusing deployment outside the approved staging project");
const source = resolve(".app-hub-staging/source");
const files = [];
function visit(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) visit(path);
    else
      files.push({
        file: relative(source, path).replaceAll("\\", "/"),
        data: readFileSync(path, "utf8"),
        encoding: "utf-8",
      });
  }
}
visit(source);
if (files.some((f) => /secrets|\.env|\.p12$|\.jks$/.test(f.file)))
  throw new Error("Forbidden secret file in staging package");
const response = await fetch(
  `https://api.vercel.com/v13/deployments?teamId=${state.teamId}`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: state.projectName,
      project: state.projectId,
      target: "production",
      files,
      projectSettings: {
        framework: "nextjs",
        nodeVersion: "22.x",
        installCommand: "npm ci",
        buildCommand: "npm run build",
      },
      meta: { purpose: "isolated-app-hub-staging" },
    }),
  },
);
const result = await response.json();
if (!response.ok)
  throw new Error(
    `Staging deployment request failed (${response.status}): ${result.error?.message ?? result.error?.code ?? "unknown"}`,
  );
state.deploymentId = result.id;
state.deploymentUrl = `https://${result.url}`;
state.deploymentStatus = result.readyState ?? result.status;
writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
console.log(
  JSON.stringify({
    deploymentId: state.deploymentId,
    url: state.deploymentUrl,
    status: state.deploymentStatus,
    fileCount: files.length,
  }),
);
