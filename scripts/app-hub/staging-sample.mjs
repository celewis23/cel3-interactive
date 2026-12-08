// Signs only the explicitly identified sample application for private staging tests.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { validateApk } from "./apk-validation.mjs";
const directory = resolve(".app-hub-staging");
const secretPath = join(directory, "secrets.json");
const secrets = JSON.parse(readFileSync(secretPath, "utf8"));
const unsigned = resolve(
  "packages/cel3-update-sdk/sample/build/outputs/apk/direct/release/sample-direct-release-unsigned.apk",
);
if (!existsSync(unsigned))
  throw new Error("Build the non-debuggable SDK sample release first");
process.env.JAVA_HOME = resolve(".android-tools/jdk-17.0.21+9");
process.env.HUB_APKSIGNER_JAR = resolve(
  ".android-tools/sdk/build-tools/35.0.0/lib/apksigner.jar",
);
process.env.HUB_AAPT = resolve(
  ".android-tools/sdk/build-tools/35.0.0/aapt.exe",
);
secrets.sampleSigningPassword ??= randomBytes(24).toString("hex");
writeFileSync(secretPath, JSON.stringify(secrets, null, 2), { mode: 0o600 });
const key = join(directory, "sample-test-only.p12");
const options = {
  env: { ...process.env, HUB_SAMPLE_PASSWORD: secrets.sampleSigningPassword },
  timeout: 120000,
  maxBuffer: 4 * 1024 * 1024,
  windowsHide: true,
};
if (!existsSync(key))
  execFileSync(
    join(process.env.JAVA_HOME, "bin/keytool.exe"),
    [
      "-genkeypair",
      "-keystore",
      key,
      "-alias",
      "cel3-staging-sample",
      "-keyalg",
      "RSA",
      "-keysize",
      "2048",
      "-validity",
      "90",
      "-dname",
      "CN=CEL3 Staging SDK Sample Only",
      "-storepass:env",
      "HUB_SAMPLE_PASSWORD",
      "-keypass:env",
      "HUB_SAMPLE_PASSWORD",
    ],
    options,
  );
const artifactDir = join(directory, "artifacts");
mkdirSync(artifactDir, { recursive: true });
const apk = join(artifactDir, "sample-latest.apk");
execFileSync(
  join(process.env.JAVA_HOME, "bin/java.exe"),
  [
    "-jar",
    process.env.HUB_APKSIGNER_JAR,
    "sign",
    "--ks",
    key,
    "--ks-key-alias",
    "cel3-staging-sample",
    "--ks-pass",
    "env:HUB_SAMPLE_PASSWORD",
    "--key-pass",
    "env:HUB_SAMPLE_PASSWORD",
    "--out",
    apk,
    unsigned,
  ],
  options,
);
const metadata = await validateApk(apk);
if (metadata.packageName !== "com.cel3.updates.sample")
  throw new Error("Only the SDK sample package is permitted");
if (
  secrets.sampleCertificate &&
  secrets.sampleCertificate !== metadata.signingCertificateSha256
)
  throw new Error("Sample signing identity changed");
secrets.sampleCertificate = metadata.signingCertificateSha256;
writeFileSync(secretPath, JSON.stringify(secrets, null, 2), { mode: 0o600 });
const { copyFileSync } = await import("node:fs");
const versioned = join(artifactDir, `sample-${metadata.versionCode}.apk`);
copyFileSync(apk, versioned);
writeFileSync(
  join(artifactDir, `sample-${metadata.versionCode}.json`),
  JSON.stringify({ ...metadata, filename: versioned }, null, 2),
);
console.log(
  JSON.stringify({
    packageName: metadata.packageName,
    versionCode: metadata.versionCode,
    versionName: metadata.versionName,
    signatureVerified: metadata.signatureVerified,
    artifact: `.app-hub-staging/artifacts/sample-${metadata.versionCode}.apk`,
  }),
);
