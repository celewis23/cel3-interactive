// On-demand staging runner. Uses only the worker credential; does not inherit web/database/admin secrets.
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawn } from "node:child_process";
const root = process.cwd();
const secrets = JSON.parse(
  readFileSync(resolve(".app-hub-staging/secrets.json"), "utf8"),
);
if (!secrets.HUB_WORKER_KEY || !secrets.HUB_PUBLIC_ORIGIN)
  throw new Error("Configure the staging worker key first");
const windows = process.platform === "win32";
const javaHome =
  process.env.HUB_WORKER_JAVA_HOME ?? resolve(".android-tools/jdk-17.0.21+9");
const tools =
  process.env.HUB_WORKER_BUILD_TOOLS ??
  resolve(".android-tools/sdk/build-tools/35.0.0");
if (
  !existsSync(join(tools, "lib/apksigner.jar")) ||
  !existsSync(join(tools, windows ? "aapt.exe" : "aapt"))
)
  throw new Error("Configure trusted Android build tools");
const env = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  TEMP: process.env.TEMP,
  TMP: process.env.TMP,
  JAVA_HOME: javaHome,
  HUB_PUBLIC_ORIGIN: secrets.HUB_PUBLIC_ORIGIN,
  HUB_WORKER_KEY: secrets.HUB_WORKER_KEY,
  HUB_APKSIGNER_JAR: join(tools, "lib/apksigner.jar"),
  HUB_AAPT: join(tools, windows ? "aapt.exe" : "aapt"),
};
const child = spawn(process.execPath, [resolve("scripts/app-hub/worker.mjs")], {
  cwd: root,
  env,
  stdio: "inherit",
  windowsHide: true,
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
