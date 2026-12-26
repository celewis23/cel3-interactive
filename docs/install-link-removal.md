# Remove in-app install links — December 25, 2026

Removed the shared install banner from both the owner console and client portal layouts and deleted its unused component. The “Install Owner Console” and “Install Client Portal” links no longer render inside the apps. This server-side change covers existing Android and Windows hosts, ordinary browsers and Apple/PWA views after a fresh page load; it does not depend on native user-agent detection. Browser/PWA manifests and the installation/download options in App Hub remain available.

Published updates through the existing App Hub reserve/upload/finalize, independent worker validation, approval/publication and stable-channel promotion workflow:

| Application | Version | Code | Release ID |
| --- | --- | --- | --- |
| Android Owner Console | 1.3.2 | 7 | `d6170650-8df0-413c-b913-b59bcedb62ea` |
| Android Client Portal | 1.0.1 | 2 | `e23e6123-316a-488a-9c2f-7c1df2a1d470` |
| Windows Owner Console | 1.0.1 | 2 | `c3bd23cb-8ee8-4402-afce-2afd6ff0a947` |
| Windows Client Portal | 1.0.1 | 2 | `b013e292-6233-4551-9770-762316b3b689` |

Package IDs, Windows UpgradeCodes, Android signing certificates, the pinned Hub publisher key and application profile locations are unchanged. Windows packages retain the previously disclosed unsigned-beta Authenticode status. No installed app was forcibly closed, updated or uninstalled for this change, and no sign-in/profile data was cleared. Mac native distribution remains deferred; Apple devices use the updated PWA/web content.

Both signed Android release builds, Android unit tests and release lint completed successfully (139 Gradle tasks; existing warnings retained). Both native Windows EXEs/MSI packages rebuilt with the greater version/code. The native manifest/storage tests passed with a version-independent future-release fixture. TypeScript and scoped ESLint passed, and all 30 App Hub, native-device/session and owner download-gate tests passed.

Independent stored-artifact validation passed for all four releases: jobs `09d19c28-31bf-4107-b72c-45c732b5961b`, `6294d9ba-731e-4cbd-94ac-7393895f4a06`, `89f9d405-6ead-408b-9c78-d13834653e13`, and `1a673ae8-7671-40df-9644-c6bc95501ad8`. The Android certificate remains `1f4296d58e6b2b04e715bc683b9f628d83c34b2e29ab8c86f07243c530d86367`. Temporary app-scoped upload credentials were revoked; private material was not embedded in the packages or reports.

Live browser checks confirmed that neither install link renders in owner/client layouts under Windows, Android WebView and iPhone/PWA user agents, while App Hub installation choices remain visible. No private client records or user-entered credentials were accessed by these checks. A currently open app may need a page refresh to replace its already-rendered layout. Installed apps can use their normal Software updates control for the package update.

See [browser checks](install-link-removal-browser-checks.json), [package metadata](install-link-removal-artifacts.json), [stored validation and publication](install-link-removal-releases.json), and [live update/download verification](install-link-removal-live-checks.json). Native physical-device upgrade/sign-in acceptance is separate from these build, API and browser checks.
