import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

/** Only the trusted broker has a worker credential; untrusted APK bytes go to a disposable parser. */
export function validateApkInContainer(filename, image) {
  if (!/^cel3-apk-validator:[a-f0-9]{40}$/.test(image))
    throw new Error("Use the validator image built from the reviewed commit");
  const output = execFileSync(
    "docker",
    [
      "run",
      "--rm",
      "--network=none",
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--pids-limit=64",
      "--memory=512m",
      "--cpus=1",
      "--user=65532:65532",
      "--tmpfs=/tmp:rw,noexec,nosuid,size=64m",
      "--mount",
      `type=bind,source=${resolve(filename)},target=/input/artifact.apk,readonly`,
      image,
    ],
    {
      encoding: "utf8",
      timeout: 270000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
      env: Object.fromEntries(
        ["PATH", "SystemRoot", "HOME", "DOCKER_HOST", "DOCKER_CONTEXT"]
          .filter((name) => process.env[name])
          .map((name) => [name, process.env[name]]),
      ),
    },
  );
  return JSON.parse(output);
}
