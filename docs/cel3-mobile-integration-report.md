# CEL3 owner and client mobile apps

Released December 23, 2026. The owner requested App Hub distribution, updates with an explicit install choice, and persistent Android sign-in. The owner selected the PWA for Apple devices; a native Apple package is outside this release.

## Distribution

| App | Android identity | Version | Listing |
|---|---|---|---|
| Owner Console | `com.cel3.meterwise` | 1.3.0 / code 5 | [Owner Console](https://cel3interactive.com/apps/cel3-console) |
| Client Portal | `com.cel3.portal` | 1.0.0 / code 1 | [Client Portal](https://cel3interactive.com/apps/cel3-client-portal) |

Both Android applications were registered internal/draft first, uploaded through the official pipeline, independently validated, approved, published internally and promoted to the public stable discovery channel. Their catalog status is **beta**, pending physical Android acceptance. PWA listings are public/available at `/apps/cel3-console-pwa` and `/apps/cel3-client-portal-pwa`.

Application UUIDs, release UUIDs, validator reports and hashes are recorded in [registry](cel3-mobile-registry.json), [releases](cel3-mobile-releases.json) and [APK metadata](cel3-mobile-apks.json). Release IDs are `4e9cd09b-5eb3-4b7e-a220-75e009880c19` (owner) and `adee63e5-d0f2-4e29-aa55-08952e450b31` (client). Both independent validation jobs passed.

## Implementation and acceptance

| Deliverable | Implemented / tested | Remaining acceptance |
|---|---|---|
| Registry and certificate | Official existing Hub, separate actual package identities, no duplicate listings; public download hashes checked | None for catalog/API access |
| Signing continuity | Existing permanent certificate `1f4296d58e6b2b04e715bc683b9f628d83c34b2e29ab8c86f07243c530d86367`; owner code 4 → 5 preserves package/key; no signing keys generated or rotated | Actual Android upgrade |
| Manual/launch/background updates | Official SDK, pinned production manifest key, stable channel, manual screen, throttled launch checks, 12-hour WorkManager checks; no automatic downloads | Device background scheduling and process death |
| Update choices and settings | Verified notes, Update now / Not now, notification preference, OS notification channel, duplicate suppression per version | Device notification actions and permission denial |
| Download and installation | Progress, cancel, retry, fresh discovery before install; SDK verifies signed manifest, expiry, package/version, size/hash and exact installed signer; Android confirms installation | Actual installer, low storage, cancellation and replacement |
| Native sign-in | Random device credential encrypted with Android Keystore; server stores only its digest and account credential version; native refresh survives ordinary session expiry with no inactivity deadline | Real device reopen/reboot/upgrade after initial sign-in |
| Sign-out and revocation | Manual sign-out clears native state and revokes the refresh credential; password changes, suspended/deleted client accounts and session-secret changes invalidate refresh | Device interaction; an already-issued short web session has its existing expiry semantics |
| Messages and requests | Authenticated native notification feed reuses existing owner/client authorization; foreground checks every 30 seconds and best-effort 15-minute background checks; Android permission/settings controls | Physical delivery, notification taps, Doze/force-stop; immediate FCM/APNs push is **not configured** |
| Product data | Existing WebView origin, owner package, Meterwise vault/widget and server records retained; updater/device state uses separate preferences; backup disabled to avoid restoring sign-in after uninstall | Actual same-key A→B data/widget acceptance |
| PWA and Apple | Browser install instructions, owner/client manifests and catalog platform choices; user selected PWA for Apple | Real Safari Home Screen installation and push permission |
| Existing downloads | Backoffice APK and bootstrap release JSON now contain the exact validated owner APK; old code 4 can discover code 5 through its existing feed | Real old-client bootstrap installation |

PWAs do not install APK updates and have no native package updater. Catalog copy directs users back to App Hub for releases while truthfully explaining that live website content refreshes from the server. No private authenticated pages were placed in an offline cache to simulate a frozen PWA version.

Persistent sign-in applies to the Android APKs. Browser/PWA session policy is separate: owner web sessions still expire after 24 hours, portal sessions after one year; the magic-link cookie was corrected from seven days to the portal's one-year policy. No passwords or privileged Hub credentials are embedded in either APK. Device credentials are native-only, excluded from backup, and do not contain publisher/worker permissions.

## Source and deployment

Repository base: `d10e43eebf06bdf9d383377da47ab59276825338`, plus the reviewed mobile working changes. The official in-repository Java SDK is linked as `:cel3-updates`; [SDK provenance](cel3-mobile-sdk-provenance.json) records inspected source hashes. Live OpenAPI 1.0.0 exactly matched `public/app-hub/openapi.json`. Trust pin is the existing `cel3-production-2026-12` key in `docs/app-hub/production-manifest-public-key.json`.

Production contained uncommitted improvements beyond Git HEAD, including Hub screenshot galleries and browser device detection. Deployment reused all 3,414 original production source file references and replaced only reviewed mobile files. Those existing Hub components were also restored to maintained repository source. No unrelated pending local changes were published or reverted. Final deployment: `dpl_7m6U4dgeGaWLVMRjuycHQNcC4Jm5`; [deployment evidence](cel3-mobile-deployment.json).

Temporary app-scoped read/write/internal publisher credentials were used only by the official upload pipeline, then revoked. The existing organization worker independently downloaded and validated stored APKs using Android tooling. Owner authorization approved/promoted the verified releases in response to the requested store publication. No recurring validation worker or automatic stable publishing was enabled.

## Verification

- `node scripts/build-cel3-android.mjs`: both signed release APKs, owner Java navigation/update-policy unit tests and both Android lint tasks passed. Lint has warnings, no errors.
- `node --test scripts/mobile-device.test.mjs scripts/admin-password.test.mjs scripts/admin-notifications.test.mjs scripts/admin-notification-feed.test.mjs scripts/app-hub.test.mjs`: 38 tests passed. Final targeted auth/notification rerun: 18 passed.
- `npx tsc --noEmit --incremental false` and scoped ESLint passed. TypeScript excludes backup/client handoff/temporary source trees so archived copies do not enter the application build.
- Actual HTTP enrollment, partial-owner rejection, renewal and logout revocation passed against persistent storage locally and on production. Browser checks at 390 and 1440 pixels confirmed both PWA listings' platform choices, one manifest, and no horizontal overflow: [browser/API evidence](cel3-mobile-browser-checks.json).
- Public owner code 4 → 5 discovery verified against the established production public key; both public APK hashes matched the independently validated local packages; both installed-version queries correctly returned no newer release: [live evidence](cel3-mobile-live-checks.json). The client starts at code 1, so no older compatible client build exists for a live greater-version test.
- The legacy APK download and release feed also matched owner code 5. Production builds completed successfully and aliases were verified on the canonical and app-store domains.
- `adb devices -l`: **no device/emulator connected**. Browser/API/unit/build evidence does not establish actual installation, preserved Android data, or phone notification delivery.

## Owner handoff and future releases

Install the owner APK over the existing app, sign in if prompted, and allow alerts. Do not uninstall to upgrade. Clients install their separate APK and use their existing portal account. iPhone/iPad users open their app in Safari and choose Share → Add to Home Screen.

For the next Android release, keep the established key/package/origin, increase its Gradle version code and name, run `npm run build:cel3-android`, and use the official Hub upload/worker/approval workflow. `scripts/register-cel3-apps.mjs` is idempotent; it requires an existing authorized operator session or organization-scoped publisher credential and does not create keys or publish releases. Future release publication remains an explicit action. APK installation always requires Android's confirmation.
