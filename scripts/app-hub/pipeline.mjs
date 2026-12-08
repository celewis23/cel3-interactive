import { validateApk } from "./apk-validation.mjs";
const metadata = await validateApk(process.env.HUB_APK_PATH);
process.env.HUB_VERSION_NAME = metadata.versionName;
process.env.HUB_VERSION_CODE = String(metadata.versionCode);
await import("./publish.mjs");
