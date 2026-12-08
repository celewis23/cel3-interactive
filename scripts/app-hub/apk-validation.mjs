import { createHash } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

export function parseApkMetadata(badging, certificates) {
  const pkg = badging.match(
    /^package: name='([^']+)' versionCode='(\d+)' versionName='([^']*)'/m,
  );
  const sdk = badging.match(/^sdkVersion:'(\d+)'/m);
  const signers = [
    ...certificates.matchAll(
      /^Signer #\d+ certificate SHA-256 digest:\s*([a-fA-F0-9:]+)\s*$/gm,
    ),
  ];
  if (!pkg || !sdk || signers.length !== 1)
    throw new Error(
      "APK metadata must contain one unambiguous package and signer",
    );
  if (/DOES NOT VERIFY|WARNING:/i.test(certificates))
    throw new Error("APK signature verification produced warnings");
  if (/Android Debug|CN=Android Debug/i.test(certificates))
    throw new Error("Debug signing certificate is not allowed");
  const native = badging.match(/^native-code:\s*(.*)$/m)?.[1] ?? "";
  return {
    packageName: pkg[1],
    versionCode: Number(pkg[2]),
    versionName: pkg[3],
    minimumSdkVersion: Number(sdk[1]),
    architectures: [...native.matchAll(/'([^']+)'/g)].map((m) => m[1]),
    signingCertificateSha256: signers[0][1].replaceAll(":", "").toLowerCase(),
    debuggable: /^application-debuggable(?:\s|$)/m.test(badging),
    signatureVerified: true,
  };
}
export async function validateApk(filename) {
  const sizeBytes = statSync(filename).size;
  if (sizeBytes < 1 || sizeBytes > 536870912)
    throw new Error("APK size is outside supported limits");
  const options = {
    encoding: "utf8",
    timeout: 120000,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true,
    // APK parsers never inherit web/worker credentials or the operator's environment.
    env: Object.fromEntries(
      ["PATH", "SystemRoot", "TEMP", "TMP", "JAVA_HOME", "HOME"]
        .filter((name) => process.env[name])
        .map((name) => [name, process.env[name]]),
    ),
  };
  // Tool paths are trusted operator configuration, never request fields. No shell and no execution of APK code.
  const signerArgs = ["verify", "--verbose", "--print-certs", filename];
  const certificates = process.env.HUB_APKSIGNER_JAR
    ? execFileSync(
        process.env.JAVA_HOME
          ? join(
              process.env.JAVA_HOME,
              "bin",
              process.platform === "win32" ? "java.exe" : "java",
            )
          : "java",
        ["-jar", process.env.HUB_APKSIGNER_JAR, ...signerArgs],
        options,
      )
    : execFileSync(
        process.env.HUB_APKSIGNER || "apksigner",
        signerArgs,
        options,
      );
  const badging = execFileSync(
    process.env.HUB_AAPT || "aapt",
    ["dump", "badging", filename],
    options,
  );
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filename)) hash.update(chunk);
  return {
    ...parseApkMetadata(badging, certificates),
    sha256: hash.digest("hex"),
    sizeBytes,
  };
}
