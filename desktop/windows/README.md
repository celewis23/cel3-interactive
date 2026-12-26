# CEL3 Windows apps

Native C#/.NET 10 WinForms hosts using Microsoft Edge WebView2. Open either `Console/Cel3.OwnerConsole.csproj` or `Portal/Cel3.ClientPortal.csproj` in a Visual Studio version that supports the installed .NET SDK, or build with the CLI. Mac native packaging is deferred.

```powershell
./desktop/windows/build.ps1 -Version 1.0.2 -VersionCode 3
```

The build creates self-contained x64 EXEs and genuine per-user MSI installers under `output/console` and `output/portal`. The MSI builder uses Windows Installer APIs and MakeCAB; no installer extension or paid packaging tool is required. Microsoft Edge WebView2 Runtime must be installed on the target computer. Initial installers have no Authenticode certificate and are labeled unsigned beta in App Hub.

App IDs and MSI UpgradeCodes are permanent. Future releases must increase both the three-part MSI product version and integer Hub version code. Do not regenerate an UpgradeCode or replace an existing immutable release. The owner download code exists only in server configuration; it is never compiled into either EXE.

Profiles live separately in `%LocalAppData%\CEL3Interactive\com.cel3.console.windows` and `com.cel3.portal.windows`. The device token is protected with Windows DPAPI; account passwords are not stored by the native host. The shared native device endpoint restores expired web sessions. Explicit sign-out revokes the device token; password changes, account suspension and server revocation can also require sign-in. Updates retain the profile. Actual uninstall invokes fixed-identity cleanup; major upgrade removal skips cleanup. Keep the installed app when updating.

From 1.0.2/code 3, updates started inside this version or later use a temporary copy of the native host as an update helper. It waits for the original process to close, obtains fresh pinned-key discovery, verifies the cached MSI, waits for Windows Installer to exit, and reopens the installed app in the original user context. Cancellation/rollback also attempts to reopen the previous app. Saved sign-in is neither deleted nor replaced. Installing this fix from an older updater can still require one manual reopen; the older running binary cannot acquire the new restart behavior until it has been updated. A Windows-required restart is reported separately from successful completion.

Message/request alert history is persistent and credential-scoped. Initial synchronization/migration establishes a silent baseline, later arrivals are announced once, and IDs are retained when a notification leaves the current feed. Pruned history advances its timestamp floor so old items cannot become new again. No titles or message bodies are stored in the Windows ledger. Software update banners are announced once per newer version, across app restarts; manual Software updates remains available.

Closing the window leaves the app in the notification area. Enable **Desktop alerts** to poll messages/requests every 30 seconds while it runs; **Quit** stops checks. Windows notification settings/Focus Assist may suppress banners. Update checks run periodically while signed in, and **Software updates** is always available. Clicking an update banner opens release review. Users can download, cancel, retry, choose **Not now**, or confirm installation after saving their work.

Windows schema 2 is separate from Android schema 1. The client verifies the pinned Hub Ed25519 signature, app/package/channel/version, expiry, OS/architecture compatibility and the downloaded MSI size/SHA-256. When a release has a Windows publisher certificate it additionally verifies Authenticode. It rechecks publication before launching `msiexec`; launching the installer does not prove successful installation. No publisher/worker/admin credential is embedded in the applications.

Publish an internal draft with the official pipeline using `HUB_PLATFORM=windows`, `HUB_MSI_PATH`, app-scoped `HUB_PUBLISHER_KEY`, `HUB_APPLICATION_ID` and the existing Hub origin/channel/release-note variables. A separate trusted Windows worker uses `HUB_VALIDATOR_PLATFORM=windows` and a worker-only credential. Its read-only MSI parser validates tables, extracts the embedded cabinet without executing installer actions and inspects the actual EXE. Review the result before explicit approval/publication/promotion. Ordinary commits do not publish releases.

```powershell
dotnet run --project desktop/windows/Tests/Cel3.Desktop.Tests.csproj -c Release
node --test scripts/app-hub.test.mjs scripts/mobile-device.test.mjs scripts/owner-download.test.mjs
node scripts/app-hub/windows-validation.mjs <installer.msi>
```

See `docs/cel3-windows-integration-report.md` for release IDs, verified checks and remaining interactive device acceptance. Administrative MSI extraction and login-page startup do not establish real account sign-in, notification delivery, or full install/upgrade/uninstall data preservation.
