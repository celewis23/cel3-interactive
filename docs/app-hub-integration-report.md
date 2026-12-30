# App Hub integration reports

December 30, 2026: [Centered client portal navigation and refreshed Android/Windows owner/client App Hub releases](centered-portal-navigation.md). All four stable releases independently validated; responsive light/dark layout, signed update/download checks, and native regressions passed.

December 25, 2026: [Windows automatic reopening after future updates and persistent native notification deduplication](update-behavior.md), published for both owner/client Windows and Android apps.

December 25, 2026: [Removed redundant install links from all owner/client app views and published updated Android and Windows packages](install-link-removal.md).

December 24, 2026: [Native Windows Owner Console and Client Portal, MSI installers, signed in-app updates and verification evidence](cel3-windows-integration-report.md). Both listings are public beta; Mac native distribution is deferred.

December 23, 2026 follow-up: [owner download access, client screenshot gallery, and shared navigation contrast](app-store-refinements.md).

December 23, 2026: [CEL3 Owner Console and Client Portal release, persistent Android sign-in, updates and PWA distribution](cel3-mobile-integration-report.md). Includes live registry/release/deployment evidence and explicit device/push limitations.

## Project Bounce public App Hub integration report

Date: December 8, 2026 (America/New_York). Native Java/WebView Android application at `D:/repos/project-bounce-android-v3`, package `com.projectbounce.app`, Android SDK 26 minimum / target 35. Existing application UUID `fd1d5a60-373f-4754-bafd-432039120428`, slug `project-bounce`. Source/API/SDK were inspected against CEL3 Interactive revision `202de7f6c7417c8095554895bb3f54125c951a3b`; deployed OpenAPI 1.0.0 exactly matched `public/app-hub/openapi.json`. Official source SDK is the imported `cel3-update-sdk` Gradle library; no alternate registry/update protocol was added.

The owner explicitly requested the public catalog and public APK download. Existing application is public/available; current public stable release is 4.1.1/code 8, `7e6f82f0-974f-4fd2-a66a-24dac766ce29`. It is also available in internal. Original code 7 remains historical. Public links: [catalog](https://apps.cel3interactive.com/), [Project Bounce](https://apps.cel3interactive.com/apps/project-bounce). Canonical origin/API remains `https://cel3interactive.com/api/v1`.

| Deliverable | Implemented/tested | Evidence or remaining acceptance |
|---|---|---|
| Existing registration, real package and certificate | Live verified; reused without duplicates | Public/available; actual icon and screenshot deliver anonymously |
| Public stable build | Built/signed/independently validated/published | Code 8 explicitly compiles `HUB_CHANNEL=stable`, production origin/pin, same RSA4096 certificate |
| Public catalog, search, category/platform filters and alias | API/HTML and Chrome tested | Current 4.1.1 download link present at desktop and phone widths |
| Settings/dashboard/manual and periodic checks | Existing implementation; build and browser regression checked | Public stable checks require no reader credential; Android scheduling/permissions need device acceptance |
| Verified notes/download/update discovery | Public API tested | Production signature/pin, tamper rejection, no-newer/SDK filters and private-channel denial |
| Download/verification/installer | Exact public/local bytes/hash and independent APK tools verified | Actual Android installer/cancel/retry/storage fault paths remain device acceptance |
| Notifications | Existing periodic/local notification implementation retained | Remote push is not operational; no device delivery claim |
| Signing and release pipeline | Existing key retained; official upload and trusted worker used | No new key; hosted protected release automation remains separate |
| Data and migrations | Storage/origin/schema unchanged; 23 browser regressions pass | Actual same-key A→B records/reminders and older debug transition remain unverified |
| Actual Android installation | Not tested | `adb devices -l`: no connected device/emulator |

APK size: 4,780,764 bytes. SHA-256: `8d8b25ed2de491de1c62945da9b13506e2ff582c0448969c0fe324faba763a0f`. Signing certificate SHA-256: `c81212ddb074d7737c21ec27e207be83662e2fa62467bb286f0e3e3a25115a00`. The existing production Ed25519 manifest identity is unchanged. Previous debug certificates cannot update in place to the permanent signer: export and verify a backup before an explicitly authorized reinstall/restore. No app data was deleted or migrated by this work.

Commands and results:

- `node .agents/skills/cel3-app-hub/scripts/discover-app.mjs D:/repos/project-bounce-android-v3`: native Android inventory confirmed; actual source inspected afterward.
- Existing `scripts/build-android.ps1 -Environment production -Channel stable -VersionName 4.1.1 -VersionCode 8 -Sign`: release build, Android lint (0 errors, 10 localization warnings), SDK unit-test task, package/version and permanent signature checks passed. Signing material was loaded only through the existing protected owner loader; password environment values were cleared afterward.
- Official `scripts/app-hub/pipeline.mjs`: draft upload finalized; trusted `scripts/app-hub/worker.mjs` downloaded and independently validated stored bytes. Validation job `212d4a1a-efaf-430f-b891-ae6d87cd5e49` passed.
- Existing owner login/PIN and App Hub API approved/published/promoted the validated release after the explicit public-distribution instruction. No publish credential was embedded in the APK.
- Bounce `node tests/browser.cjs`: all 23 scenarios passed, including historical backup restore, reload/IndexedDB/offline behavior and responsive layouts. `node tests/update-ui.cjs`: escaping, settings, timer/recovery guards and safe native navigation passed.
- `node scripts/app-hub/project-bounce-catalog-check.mjs`, with optional `BOUNCE_LOCAL_APK` and `BOUNCE_REPORT_PATH`: all checks passed; [structured evidence](app-hub/project-bounce-catalog-results.json). Public download compared byte-for-byte by SHA-256 with the signed local artifact.
- Headless Chrome at 1440×1000 and 390×844: public catalog card navigation, actual images, code 8 download target, no horizontal overflow, zero page errors. Browser checks do not establish Android installation or device notification delivery.
- `npm run test:app-hub`: all 20 schema/API/security/distribution tests passed. Scoped ESLint, script syntax and diff-whitespace checks passed.

Future releases: retain package/certificate, use a greater numeric version code, explicitly build the production stable update configuration for public distribution, upload a draft via official tooling, independently validate, review and approve publication. Do not publish stable automatically on ordinary commits. Missing approved application support/privacy URLs, off-machine encrypted signing backup, protected hosted CI and real-device installation/data-preservation acceptance remain outstanding; none was fabricated or declared complete.
