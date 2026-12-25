# CEL3 Windows integration — December 24, 2026

Both Windows x64 native apps are published as public **beta** listings in CEL3 App Hub. MSI installers contain self-contained C#/.NET EXEs, require Microsoft Edge WebView2 Runtime, and support Windows 10 build 19041 or newer. Mac native downloads are explicitly deferred; Apple devices continue using the PWA.

| Application | Listing | Registry ID | Release |
| --- | --- | --- | --- |
| Owner console | https://cel3interactive.com/apps/cel3-console-windows | `e4156ecd-eb69-4a16-ba60-87d128e426b7` | `e8be7e14-d84c-4225-b622-f9e25a557bc5` |
| Client portal | https://cel3interactive.com/apps/cel3-client-portal-windows | `6af28d2a-fa2f-44d8-82eb-4b3c20ae34a5` | `64096357-3838-47af-af03-aaa8e4f7fb18` |

Each app is version **1.0.0 / code 1**, published in internal/stable channels with beta listing status. Windows publication used the normal reserve/upload/finalize → separate trusted worker → review/approve/publish/promote workflow. Temporary app-scoped publisher keys were revoked after uploading. The worker received only its worker credential; MSI parser subprocesses received a sanitized environment without Hub, database or owner credentials. No recurring release worker was enabled.

The initial Windows production deployment was `dpl_6Wihve98ZLRRE4KzcyrgZqtKiU78` (`cel3-interactive-2itlvnisg-cls-projects-d55444a4.vercel.app`), followed by final source/contract deployment `dpl_4QS5RTKWjeRFuGDUY3XrxriEo2Dp` (`cel3-interactive-drs9yp5ab-cls-projects-d55444a4.vercel.app`), now serving the canonical site and apps alias. Source preserved the complete preceding production deployment `dpl_BRg4BWYvJ4zg5vK8wy15oga6YsfU` and overlaid 22 reviewed Hub/UI/API files. The existing working tree contains other user work and was not replaced or committed wholesale. Repository HEAD remains `d10e43eebf06bdf9d383377da47ab59276825338`, with reviewed uncommitted integration changes.

Migration `024_app_hub_windows.sql` was applied transactionally after schema/guard metadata backup. It added Windows platform/OS/validation fields and extended the publication guard. All eight pre-existing releases retained exactly the same IDs, application IDs, platform, version codes and statuses. Android still requires a trusted validated APK signer and uses its existing schema 1 update contract. No product/account records were migrated or deleted.

Windows discovery uses signed schema 2 on the existing versioned update route. The C# client pins key ID `cel3-production-2026-12` and its existing Ed25519 public key; it checks signature, exact application/package/channel/version, expiry, compatibility, MSI size and SHA-256. It supports progress, cancel/retry, release review, **Not now**, explicit save-work/install confirmation and a fresh availability check before launching Windows Installer. Launching an installer is not reported as successful installation. Future Windows versions must increase both the three-part MSI product version and Hub integer code, retain the stable UpgradeCode and keep the app installed during updates.

The initial MSI packages are **unsigned by Authenticode**, explicitly identified as unsigned in the validator, signed Hub manifest and catalog. No Windows certificate was invented or registered. Windows can display an unknown-publisher warning. Hub manifest authentication is distinct from an OS publisher certificate; future signed packages must pass actual Authenticode validation and any registered certificate policy. Android certificates and the Hub publisher key were not rotated.

Owner downloads reuse the server-only access code configuration and expiring HttpOnly gate; both the Windows download handler and raw owner release URL enforce it. The code is absent from source and native packages. Signed-in owner native device credentials authorize update downloads without asking for the download code on every update.

The apps have separate stable LocalAppData/WebView2 profiles and DPAPI-encrypted native device tokens. Native session restoration has no ordinary idle expiry. Explicit sign-out revokes local device sign-in; server revocation, password changes and account suspension can still require authentication. MSI upgrade removal skips uninstall cleanup; actual uninstall invokes cleanup for the fixed application identity. No account password or administrative publishing credential is stored in the EXE. The native host disables remote host objects and web messages and limits embedded navigation to the canonical HTTPS origin.

Desktop alerts are opt-in from **Desktop alerts**, poll messages/requests every 30 seconds while running and continue when the window closes to the notification area. **Quit** stops checks. Windows notification settings can suppress banners. Update discovery also runs periodically while signed in and can be invoked manually from **Software updates**. Remote push infrastructure was not added or claimed.

The Windows client listing reuses all three actual client-portal previews with synthetic sample data. Catalog download labels, Windows filters, platform install guidance, owner code-gate platform forwarding and native upload controls are implemented. Existing PWA guidance and light/dark navigation colors remain intact.

## Verification

- Both Release EXEs and MSI packages built with .NET SDK 10.0.403 and genuine cached NuGet packages. The WebView2 package's unused WPF reference was removed from the WinForms hosts rather than suppressing its assembly conflict.
- Read-only Windows validation checked MSI identity/version/architecture/upgrade and uninstall policy, expected installation targets, cabinet payload and actual embedded PE metadata. Both extracted EXE checksums exactly match their final source build output. See [artifact metadata](cel3-windows-artifacts.json).
- Separate trusted workers downloaded and validated the stored packages: jobs `cc1c5638-c1fd-45f0-b517-aacf2a4e4344` and `bbb290af-1096-4d3b-a332-81501ba915ac`. Stored MSI and payload checksums match the local validator results. See [release evidence](cel3-windows-releases.json).
- Windows Installer administrative extraction (`msiexec /a`, workspace-only targets, no installed product) returned **0** for both packages. Initial sandbox-only attempts could not access the Windows Installer system cache; the bounded extraction checks passed outside that restriction. These checks do not equal a normal installed-product lifecycle test.
- Hidden native startup with isolated workspace profiles loaded the live owner `/admin/login` and client `/portal/auth/login` pages successfully. Neither run enrolled a device, accessed private account records or changed the user's actual app profile.
- Native C# tests passed for DPAPI credential persistence and removal, canonical origin/path isolation, Ed25519 verification, tampered/wrong-app/non-increasing/expired manifest rejection and installer checksum rejection.
- `node --test scripts/app-hub.test.mjs scripts/mobile-device.test.mjs scripts/owner-download.test.mjs`: **30 tests passed**, including the complete Windows draft/upload/platform claim/validation/approval/publication/schema2 discovery/compatibility/download lifecycle and retained Android security tests. Native/session tests verify sign-out, revocation, account binding and ordinary session renewal without plaintext token persistence on the server.
- TypeScript and scoped ESLint passed. Vercel's production build reached READY.
- Live downloads were streamed and verified byte-for-byte by SHA-256. Owner anonymous/raw access returned 403, wrong code was rejected, the correct code enabled the Windows MSI and preserved the selected platform. Both current-version discovery responses returned schema 2 with no newer update. See [live checks](cel3-windows-live-checks.json).
- Browser checks passed at 390 and 1440 pixels for both Windows listings: correct downloads, unsigned-beta guidance, client gallery enlargement, theme switching, no horizontal overflow and zero page errors. See [browser evidence](cel3-windows-browser-checks.json).
- All **18** main-site/Hub navigation theme and color-contrast states passed again against production. See [theme checks](navigation-theme-checks.json).
- Skill master updated to 1.2.0; routed-resource validation, isolated synchronization and official skill-creator validation passed. PyYAML was prepared only in ignored local tooling.

## Device acceptance still required

A real signed-in user must confirm message/request delivery and Windows banner behavior. Normal MSI install → future-version in-place upgrade → uninstall/reinstall and preservation of a real signed-in profile have not been exercised. The independent parser, administrative extraction, DPAPI tests and native login-page startup establish narrower evidence. No actual account password or live client record was used for acceptance. The catalog remains beta, and no end-to-end installation/data-preservation or remote push claim is made.

Build and release instructions are in [the Windows README](../desktop/windows/README.md). Structured app registration is in [the registry record](cel3-windows-registry.json).

Final deployment reached READY and both public listings and the Windows application/update contract were confirmed again. See [deployment record](cel3-windows-deployment.json) and [native evidence](cel3-windows-native-checks.json).
