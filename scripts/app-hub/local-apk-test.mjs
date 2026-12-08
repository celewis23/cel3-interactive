// Local-only real-tool validation test. Generates an ephemeral TEST signing key and never uploads an APK.
import assert from "node:assert/strict";
import { mkdtemp, rm, copyFile, open } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { validateApk } from "./apk-validation.mjs";
const unsigned = process.argv[2];
if (!unsigned || !process.env.JAVA_HOME || !process.env.HUB_APKSIGNER_JAR)
  throw new Error(
    "Provide unsigned APK path, JAVA_HOME, HUB_APKSIGNER_JAR and HUB_AAPT",
  );
const directory = await mkdtemp(join(tmpdir(), "cel3-apk-validation-test-"));
const suffix = process.platform === "win32" ? ".exe" : "";
const env = {
  ...process.env,
  HUB_TEST_KEY_PASSWORD: randomBytes(24).toString("hex"),
};
const options = {
  env,
  timeout: 120000,
  maxBuffer: 4 * 1024 * 1024,
  windowsHide: true,
};
try {
  const keystore = join(directory, "test-only.p12"),
    apk = join(directory, "test-only.apk");
  execFileSync(
    join(process.env.JAVA_HOME, "bin", `keytool${suffix}`),
    [
      "-genkeypair",
      "-keystore",
      keystore,
      "-alias",
      "cel3-test-only",
      "-keyalg",
      "RSA",
      "-keysize",
      "2048",
      "-validity",
      "2",
      "-dname",
      "CN=CEL3 Ephemeral Test Only",
      "-storepass:env",
      "HUB_TEST_KEY_PASSWORD",
      "-keypass:env",
      "HUB_TEST_KEY_PASSWORD",
    ],
    options,
  );
  execFileSync(
    join(process.env.JAVA_HOME, "bin", `java${suffix}`),
    [
      "-jar",
      process.env.HUB_APKSIGNER_JAR,
      "sign",
      "--ks",
      keystore,
      "--ks-key-alias",
      "cel3-test-only",
      "--ks-pass",
      "env:HUB_TEST_KEY_PASSWORD",
      "--key-pass",
      "env:HUB_TEST_KEY_PASSWORD",
      "--out",
      apk,
      resolve(unsigned),
    ],
    options,
  );
  const result = await validateApk(apk);
  assert.equal(result.packageName, "com.cel3.updates.sample");
  assert.equal(result.debuggable, false);
  assert.equal(result.signatureVerified, true);
  const tampered = join(directory, "tampered.apk");
  await copyFile(apk, tampered);
  const file = await open(tampered, "r+");
  try {
    await file.write(Buffer.from("tampered"), 0, 8, 64);
  } finally {
    await file.close();
  }
  await assert.rejects(validateApk(tampered));
  console.log(
    "PASS: real signed sample APK accepted; tampered APK rejected. No upload, installation or production signing occurred.",
  );
} finally {
  await rm(directory, { recursive: true, force: true });
}
