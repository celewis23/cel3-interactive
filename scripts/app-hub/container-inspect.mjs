import { validateApk } from "./apk-validation.mjs";
console.log(JSON.stringify(await validateApk("/input/artifact.apk")));
