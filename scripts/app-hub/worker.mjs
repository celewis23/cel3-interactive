import { mkdtemp, rm, open, chmod } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateApk } from "./apk-validation.mjs";
import { validateApkInContainer } from "./isolated-validation.mjs";
import { validateWindows } from "./windows-validation.mjs";
const windows = process.env.HUB_VALIDATOR_PLATFORM === 'windows';
const origin = process.env.HUB_PUBLIC_ORIGIN;
const key = process.env.HUB_WORKER_KEY;
if (!origin || !key)
  throw new Error("Set HUB_PUBLIC_ORIGIN and a worker-scoped HUB_WORKER_KEY");
if (
  new URL(origin).protocol !== "https:" &&
  new URL(origin).hostname !== "localhost"
)
  throw new Error("Worker requires HTTPS outside localhost");
async function request(path, method = "POST", data = {}, claim) {
  const res = await fetch(new URL(`/api/app-hub/worker/${path}`, origin), {
    method,
    redirect: "error",
    signal: AbortSignal.timeout(300000),
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(claim ? { "X-Hub-Claim": claim } : {}),
    },
    body: method === "GET" ? undefined : JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Worker request failed (${res.status})`);
  return res;
}
const { job } = await (await request("claim", "POST", { platforms: [windows ? 'windows' : 'android'] })).json();
if (!job) {
  console.log("No validation jobs pending.");
  process.exit(0);
}
const directory = await mkdtemp(join(tmpdir(), "cel3-apk-"));
try {
  let report;
  try {
    const response = await request(
      `${job.id}/download`,
      "GET",
      null,
      job.claimToken,
    );
    if (!response.body) throw new Error("Empty artifact stream");
    const file = await open(join(directory, windows ? "artifact.msi" : "artifact.apk"), "wx");
    let size = 0;
    try {
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > Number(job.sizeBytes) || size > 536870912)
          throw new Error("APK exceeds reserved size");
        await file.writeFile(chunk);
      }
    } finally {
      await file.close();
    }
    if (size !== Number(job.sizeBytes)) throw new Error("APK size mismatch");
    const filename = join(directory, windows ? "artifact.msi" : "artifact.apk");
    await chmod(filename, 0o644);
    report = windows ? await validateWindows(filename) : process.env.HUB_VALIDATOR_IMAGE
      ? validateApkInContainer(filename, process.env.HUB_VALIDATOR_IMAGE)
      : await validateApk(filename);
  } catch {
    report = {
      signatureVerified: false,
      error:
        "Package validation failed. Inspect trusted worker tooling and package metadata.",
    };
  }
  const result = await (
    await request(`${job.id}/result`, "POST", report, job.claimToken)
  ).json();
  console.log(
    `Validation ${result.passed ? "passed" : "failed"} for job ${job.id}.`,
  );
  if (!result.passed) process.exitCode = 1;
} finally {
  await rm(directory, { recursive: true, force: true });
}
