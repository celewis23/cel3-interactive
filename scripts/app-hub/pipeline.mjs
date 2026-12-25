import { validateApk } from "./apk-validation.mjs";
import { validateWindows } from "./windows-validation.mjs";
const metadata = process.env.HUB_PLATFORM === 'windows' ? await validateWindows(process.env.HUB_MSI_PATH) : await validateApk(process.env.HUB_APK_PATH);
process.env.HUB_VERSION_NAME = metadata.versionName;
process.env.HUB_VERSION_CODE = String(metadata.versionCode);
await import("./publish.mjs");
