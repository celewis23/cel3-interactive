# Staging activation record

Activated after explicit user approval of the staging database migration, private storage and validation setup.

## Live environment

- Storefront: https://cel3-app-hub-staging.vercel.app/apps
- Developer Console: https://cel3-app-hub-staging.vercel.app/admin/apps
- API base: https://cel3-app-hub-staging.vercel.app/api/v1
- OpenAPI: https://cel3-app-hub-staging.vercel.app/app-hub/openapi.json
- Vercel project: `cel3-app-hub-staging`. Exact resource IDs and verified deployment ID are recorded in `staging-state.json`.
- Database: `cel3_app_hub_staging`, owned by dedicated login `cel3_hub_staging_owner`. This is logical database/credential isolation on the existing Neon endpoint/compute, not a separate Neon branch or server. No production business rows were copied. Migrations 015 (empty document infrastructure) and 023 (Hub schema/internal Bounce draft) were applied only to the new database.
- Blob store: `cel3-app-hub-staging-private`, access **private**, region iad1.
- Validation: configured on-demand local runner with a worker-only staging credential and trusted Android build tools. It is not an unattended hosted worker or hardened container service. The executed runs processed only locally built, known SDK sample packages. Harden/host the runner before accepting arbitrary third-party packages or production workloads.

The staging project uses Vercel's production deployment target solely to assign the stable **staging** alias. The existing CEL3 production project/deployment/domain was not updated. Staging uses standard build compute, its own admin password/PIN/session secret, its own manifest key pair and existing application authentication. Vercel SSO protection is disabled only on the dedicated staging project so SDK/API requests can authenticate through the Hub. The private listing and download APIs still require valid scoped access.

## Access and secrets

Open the gitignored local file `.app-hub-staging/admin-access.json` for the staging username, password and PIN. It contains no production credentials. Complete staging service secrets are in `.app-hub-staging/secrets.json`; the test-only sample keystore is `.app-hub-staging/sample-test-only.p12`. These paths were verified as ignored by Git. Do not upload or commit this directory.

The staging web host has encrypted copies of the required runtime configuration. The Blob token was retrieved through Vercel's decrypted environment-pull API; encrypted listing values are not valid runtime credentials. Public manifest pins are in `staging-manifest-public-key.json` and are safe to share with a staging integration agent.

## Executed live verification

Real network requests, live database constraints and private Blob storage were used. See `staging-live-results.json` for exact sample release IDs and checksums.

- Storefront returned 200 and noindex headers.
- Unauthenticated Developer Console request redirected to the existing login page.
- Owner login, PIN and full-session verification passed through the existing authentication endpoints.
- The staged database role cannot read production `app_documents` and does not inherit the production owner role.
- Project Bounce stayed internal/draft with no registered package or APK; anonymous metadata access returned 401.
- Unrelated Stripe and billing-cron endpoints returned 404; production business routes, cron jobs and credentials were omitted from the curated staging package.
- Built actual non-debuggable `com.cel3.updates.sample` APKs with version codes **1** and **2**, version names **1.0.0** and **1.1.0**, signed using the same staging-only test identity.
- Uploaded both real APKs directly to private Blob storage, queued jobs, independently inspected their stored bytes using Android tooling and approved/published them on the **internal** channel.
- A reader scoped to the sample/internal channel discovered version 2 from installed version 1.
- Verified the live Ed25519 signed manifest against the separately pinned public key.
- Downloaded the authorized version 2 APK and verified its exact size (**4,694,393 bytes**) and SHA-256 against the independently inspected sample.
- Anonymous direct Blob access returned **403**.
- Withdrew version 1; a fresh authorized download then returned **404**. Version 2 remains published internally for further testing.

These are test application releases, not Project Bounce or production software releases. APKs are available locally under `.app-hub-staging/artifacts/` for device testing. No Android package installation or data-preservation result is claimed.

## Repeatable operator commands

```sh
# Recreate the curated package from the actual shared module/authentication sources:
node scripts/app-hub/staging-source.mjs
# Deploy only to the identity-checked staging project:
node scripts/app-hub/staging-deploy.mjs
# Process one queued staging validation job with a restricted child-process environment:
node scripts/app-hub/staging-worker.mjs
# Recheck the existing live signed-update/download/withdrawal results:
node scripts/app-hub/staging-live-test.mjs verify
# Rehearse encrypted recovery into a separate local PostgreSQL engine:
node scripts/app-hub/staging-recovery-check.mjs
# Verify bounded concurrency and a delayed reader using the actual sample:
node scripts/app-hub/staging-delivery-check.mjs
# Optional browser QA tools remain outside application dependencies:
npm install --prefix .app-hub-staging/qa playwright @axe-core/playwright --ignore-scripts --no-audit --no-fund
node scripts/app-hub/staging-browser-check.mjs
```

`staging-provision.mjs` is the operator provisioning utility. It refuses mismatched staging resource identities and stores secrets only in the ignored directory. Keep that directory securely backed up while this environment is in use. Do not rerun sample uploads against immutable completed paths; create a new actual build/version for a different binary.

## Remaining acceptance

Latest continuation: all dependency audit findings were remediated (`npm audit`: zero). Full TypeScript checking, targeted lint and 71 selected regression tests passed. An actual encrypted staging snapshot restored all 14 tables into a separate local PostgreSQL engine; both private APK objects and manifest identity survived recovery. Three concurrent real sample downloads, including a delayed reader, passed checksums. See `staging-recovery-results.json` and `staging-delivery-results.json`. Earlier audit counts below are historical.

Real Chrome desktop/mobile checks identified and corrected the staging layout's white background and low-contrast audit metadata. The containerized hosted validator implementation now isolates the parser from broker credentials, network and writable host paths; Docker is unavailable locally, so hosted execution remains a separate acceptance step. Android installation testing was explicitly deferred by the user.

Continuation checks: live signed discovery, authorized APK checksum/size verification and withdrawn-release blocking passed again. The Android sample now accepts a private release channel and a temporary reader token, with token view-state saving and autofill disabled. Direct and Play debug sample builds and the direct manifest-verification unit test passed. Previously published sample versions 1 and 2 remain immutable; build higher version codes to use the updated sample screen. `adb devices -l` found no connected device, and the installed SDK has no emulator/system image. Actual installation and data preservation remain unverified.

The compatible ESLint transitive dependency `cross-spawn` was updated in the lockfile from 7.0.6 to 7.1.2. A fresh npm audit reports **27 findings: 0 critical, 19 high, 8 moderate**. The earlier 28-finding count below describes the initial staging deployment; this lockfile update has not been deployed to staging.

Real Android installation, app-data preservation, notification/background behavior, browser accessibility/visual checks, hardened hosted validation, separate-compute load isolation and production deployment remain pending. Project Bounce still requires its actual source/APK and signing identity from the separate project.

Next.js and its ESLint configuration were updated to **16.5.1** for the staging deployment. The updated module passed 56 existing/Hub checks, Vercel's optimized build/type check, and live API/storage tests. npm no longer reports a Next.js advisory; other repository dependencies still report 28 advisories (1 critical, 19 high, 8 moderate) and require review before production activation. No blanket forced dependency upgrade was applied.

Final browser rerun passed: Chrome at 1440×1000 and 390×844, storefront light/dark plus authenticated populated overview, with zero WCAG 2 A/AA / 2.1 AA axe violations, no horizontal page overflow and no page exceptions. This is automated page coverage, not a full accessibility certification; see staging-browser-results.json.

Expanded browser acceptance also passed all 20 checks: storefront dark/light plus all eight console tabs at 1440 and 390 pixels, including the registry form and real sample release details. The scrollable Developer Center example is keyboard focusable. No horizontal page overflow, page exceptions or tested WCAG axe violations were observed. See staging-browser-results.json and scripts/app-hub/staging-browser-check.mjs.
