# cel3-update-sdk

Standalone Android Java library, minSdk 26 / compileSdk 35, JDK 17. No Project Bounce-specific code. Library artifacts are `directRelease` and `playRelease`; the sample is an explicitly identified test application.

Build with the repository Gradle wrapper:

```sh
bash android/gradlew -p packages/cel3-update-sdk :library:assembleDirectRelease :library:assemblePlayRelease :library:testDirectReleaseUnitTest :sample:assembleDirectDebug :sample:assemblePlayDebug
```

When copying the library into another build, add it to settings.gradle and select `direct` or `play` through a matching `distribution` flavor or `missingDimensionStrategy 'distribution', 'direct'`. Preserve its transitive WorkManager, AndroidX Core and Bouncy Castle dependencies; a bare AAR does not bundle those jars. Prefer publishing a versioned Maven artifact with its dependency metadata for production adoption.

## Integrating a directly distributed app

```java
Map<String,String> pins = new HashMap<>();
pins.put("YOUR_APPROVED_KEY_ID", "BASE64_X509_ED25519_PUBLIC_KEY");
UpdateConfig config = new UpdateConfig(
    "https://YOUR_APPROVED_HUB_HOST", "YOUR_REGISTERED_SLUG", "stable", pins,
    null // public stable; private clients provide a refreshed, reader-only credential callback
);
Cel3Updater updater = new Cel3Updater(context, config);
// Run check/download/verify off the UI thread, e.g. in your existing Executor.
UpdateRelease release = updater.check(); // null means no compatible newer version
if (release != null) {
    File apk = updater.download(release, (downloaded, total) -> { /* update UI on main thread */ });
    // On main thread, after showing release notes and explicit user action:
    updater.install(activity, apk, release);
}
```

Call `check()` on application launch when the user's update preference permits, and from the manual check button. Configure check intervals/remind-later/consent in the host app; the SDK does not require health or application records. `cancelDownload()` cancels after the next network read (read timeout 30 seconds). Retry by checking again and redownloading; partially downloaded files are removed. Failed/offline requests throw exceptions so the host can show retry/later without blocking normal app use.

The SDK verifies pinned Ed25519 metadata before trusting release fields, scope/channel/time/compatibility, then exact download size, SHA-256, package identity, version and signer. It refuses cross-origin redirects and credentials on other hosts. The manifest's unverified sibling `release` display object is never the SDK's authority. v1 requires the **exact** installed signing certificate; signing lineage rotation is intentionally fail-closed until a dedicated migration is implemented and device-tested.

The direct flavor includes REQUEST_INSTALL_PACKAGES and a narrowly scoped FileProvider. `install()` opens Android's user-confirmed installer. If permission is missing it opens per-app installation Settings; offer Install again on return. No root, silent installation or protection bypass. The app remains installed; its own migrations preserve its local data. `recordLaunch()` detects a higher installed version locally once after a previous launch has been recorded. Use that signal to fetch/display What's New and optionally send a consented update report yourself.

`UpdateWorker.schedule(context,config,12,true,true)` schedules public checks every 12 hours, with unmetered-network auto downloads and optional local notifications. Request POST_NOTIFICATIONS through the host's normal consent UI on Android 13+. The worker never installs packages. It opens the app for review. `UpdateWorker.cancel(context)` stops periodic work. Use `wifiOnlyDownload=false` for check/notify only. Unmetered is the OS scheduling constraint; enforce any stricter Wi-Fi policy in the host if needed.

Private background checks must use a host Worker that can refresh an end-user reader credential after process death. The public worker refuses configurations containing a credential callback, instead of persisting an access secret. FCM announcements, if added, must only prompt a fresh signed update check; they are not package authorization.

## Google Play configuration

Select the `play` artifact. It has no install-packages permission/FileProvider and refuses direct APK download/install calls. Integrate Google Play-supported update APIs in the Play host app instead. This flavor separation is a technical boundary, not a claim of Google Play policy approval. Do not ship the direct self-update experience in a Play-distributed application.

## Sample and actual installation acceptance

The sample package is `com.cel3.updates.sample`; it is not Project Bounce and is never seeded as a production listing. Enter an actual test Hub origin/registered slug and pinned public key in its screen. Debug APKs are for local UI/compilation only and are rejected by the Hub validator.

For a legitimate update experiment, create a test-only release keystore outside source control. Build two non-debuggable sample versions using increasing `-PsampleVersionCode` values and matching version names. Sign **both** with that same test key and register its actual public fingerprint on a private test application. Register the actual sample package identity. The sample screen accepts a channel and optional temporary reader token for private releases. The token stays in memory, is excluded from saved view state and autofill, and must be entered again after the activity is recreated. Use an app/channel-scoped reader token; never enter an admin or worker credential. Private background checks still require host integration.

1. Install signed v1 using adb/device installer and save text with Save local test data.
2. Upload signed v2 to the test Hub, independently validate, approve and publish.
3. In v1, check updates; inspect notes/size, download, verify and confirm the OS installer.
4. Launch v2 and verify saved text remains. Also test cancellation/retry, offline checks, wrong signer, corrupt package, revoked access and withdrawn release.
5. Record device/API level, signer, both actual versions, API responses and observed data preservation.

This device procedure is **not yet executed**. The current automated Java test proves pinned-manifest verification and tamper rejection; compilation does not prove Android installation or app-data preservation. APK signature parsing/validation tests use separate trusted Android tooling, not an Android installer.
