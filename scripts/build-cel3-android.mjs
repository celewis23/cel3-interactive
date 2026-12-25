import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tools = path.join(root, '.android-tools');
const jdk = existsSync(tools) && readdirSync(tools).find(name => name.startsWith('jdk-'));
const javaHome = process.env.JAVA_HOME || (jdk && path.join(tools, jdk));
if (!existsSync(path.join(root, 'android/signing.properties'))) throw Error('Restore the established signing.properties and release key; this build never creates or rotates a key.');
const env = { ...process.env, ...(javaHome ? { JAVA_HOME: javaHome } : {}),
  ANDROID_HOME: process.env.ANDROID_HOME || path.join(tools, 'sdk'), GRADLE_USER_HOME: process.env.GRADLE_USER_HOME || path.join(tools, 'gradle-cache') };
const bundled = path.join(tools, 'gradle-8.9/bin', process.platform === 'win32' ? 'gradle.bat' : 'gradle');
const gradle = existsSync(bundled) ? bundled : path.join(root, 'android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
const result = spawnSync(gradle, ['--no-daemon', ':app:assembleRelease', ':client:assembleRelease', ':app:testReleaseUnitTest', ':app:lintRelease', ':client:lintRelease'], {
  cwd: path.join(root, 'android'), env, stdio: 'inherit', shell: process.platform === 'win32', windowsHide: true,
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);
console.log('Signed APKs: android/app/build/outputs/apk/release/app-release.apk and android/client/build/outputs/apk/release/client-release.apk. Upload through the official Hub pipeline; validation and approval are required.');
