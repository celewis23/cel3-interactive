# Executed checks

## Latest acceptance — 2026-12-08

- [Hosted CI run 48000325211](https://github.com/celewis23/cel3-interactive/actions/runs/48000325211): clean npm install, Hub tests, full TypeScript check, Android Direct/Play builds, Java unit test and real signed-sample parsing in the restricted container passed. Initial runner setup/runtime failures were corrected and are not reported as successful runs.
- Approved production pre-migration snapshot: **34 tables / 25,104 rows** restored into a separate local PostgreSQL engine with exact row checks, foreign-key revalidation and identity-sequence reset. See `production-recovery-results.json`.
- Approved production private storage: actual write/authenticated read passed; anonymous access returned 403; the verification object was removed. Production signing key/pin verification passed.
- Production existing owner login/PIN and Hub overview passed; registry contains only internal/draft Bounce, anonymous metadata access returned 401 and detail access returned 404. Worker authentication passed with an empty queue; worker registry access returned 403.
- Final live production browser checks passed all 32 console tab/theme/viewport combinations and storefront dark/light checks at desktop/mobile widths. No tested WCAG axe violations remained inside App Hub after the scoped light-theme corrections. See `production-live-results.json`.
- Production activation refusal paths passed in a credential-free local fixture: explicit `--apply` is required, and a missing established signing key is not regenerated. No production operations were performed by these refusal tests.

- `npm audit`: zero findings following focused dependency remediation.
- Full TypeScript check and targeted App Hub ESLint: passed.
- Selected Hub/auth/document/activity/audit/email/attachment regression run: **71 tests passed**.
- Updated SheetJS 0.20.3 workbook write/read round-trip: passed.
- Real Android tool validation with a fresh test-only signer: legitimate sample accepted and tampered APK rejected after subprocess credential stripping.
- Live recovery rehearsal: all 14 staging tables restored into a separate local PostgreSQL engine with row/foreign-key checks and reset identity sequences; both private APK objects and manifest signing identity verified. See `staging-recovery-results.json`.
- Three concurrent live authorized sample downloads, one with a delayed reader: exact hashes and sizes passed. This qualifies the actual 4.7 MB sample, not the 512 MB upload limit. See `staging-delivery-results.json`.
- Real Chrome desktop/mobile browser checks exercised storefront light/dark and authenticated console. Fixed staging theme and low-contrast audit text found by axe. Final rerun results are recorded in staging activation.

Historical counts and limitations below describe the earlier stages. Hosted container execution, provider-managed recovery, largest-artifact capacity and device installation are not inferred from these results. Device tests were explicitly deferred by the user.

Implementation date: 2026-12-07 (America/New_York).

## Passed

- `node --test scripts/app-hub.test.mjs`: **20 passed, 0 failed**. Uses real in-memory PostgreSQL through PGlite and the actual migration, SQL constraints and API implementations. Vercel storage and worker APK reports are explicitly test doubles in these lifecycle tests. Includes real raster parsing, auth/CSRF, active membership/tenant gates, duplicate prevention, publication gates, expiring/revoked access, immutable artifacts, signature tampering, channel/Android compatibility, failed/expired worker jobs, scheduling, withdrawal, audit and request/rate limits.
- Combined regression command: `node --test scripts/app-hub.test.mjs scripts/admin-password.test.mjs scripts/document-store.test.mjs scripts/activity-log.test.mjs scripts/audit-retention.test.mjs`: **55 passed, 0 failed** at the point App Hub contained 19 checks; the additional media check subsequently passed in the dedicated 20-check run. Existing auth/document/audit regression coverage contributed 36 checks.
- `npx tsc --noEmit --incremental false`: passed, including the final check after the Blob SDK compatibility change and console scheduling/promotion controls.
- Targeted ESLint for new Hub routes, pages, services, console and scripts: passed without warnings.
- Android Gradle: direct and Play release library AAR builds; direct and Play sample debug APK builds; **one Java manifest-verifier unit test passed**. Built using existing local JDK 17, Android SDK 35 and Gradle 8.9. Also built a non-debuggable unsigned direct sample release APK for tooling validation.
- Real Android tooling: generated an ephemeral test-only signing key, signed the non-debuggable sample release, successfully verified/inspected it, and confirmed a tampered copy fails APK signature verification. `scripts/app-hub/local-apk-test.mjs` deleted its temporary key/files. **No APK was uploaded or installed.**
- OpenAPI generator executed successfully, documenting 30 API paths.
- `git diff --check`: passed during implementation.
- Dependency audit: pinned `@vercel/blob` to 2.4.0 after the initially selected 2.9.0 introduced an affected OIDC dependency chain. Server/client API import smoke checks and the TypeScript/API tests pass with 2.4.0. No audit advisory is reported for either new direct dependency (`@vercel/blob`, `@electric-sql/pglite`). The repository still reports **33 existing dependency advisories: 2 critical, 21 high, 9 moderate, 1 low**, including Next.js. These remain a production activation blocker and need a focused upgrade/regression pass; no blanket `npm audit fix --force` was run.

An initial sample compile exposed a transitive WorkManager API dependency and was corrected before the successful Android builds. An additional parallel build attempt hit host memory limits; subsequent builds ran with one worker and a bounded heap. These failures are not counted as passing checks.

## Known existing check failure

`node scripts/instrument-activity.mjs --check` reports missing generic activity coverage on ten existing Meterwise, Riverside Rally and Stripe routes. It reports no new Hub routes missing coverage. Hub lifecycle/security activity has its own transactional audit ledger; its temporary upload-token protocol is explicitly excluded from generic logging to avoid capturing credential responses. Unrelated routes were not modified.

## Not executed / not claimed

Update after staging approval: the live staging database, private Blob store, dedicated Vercel deployment and on-demand worker were activated. Real sample APK validation, publication, signed update discovery, authorized download and withdrawal passed. See [staging activation](staging-activation.md) and `staging-live-results.json`. Next.js/ESLint configuration are now 16.5.1; the updated combined test run passed **56 checks**, and the Vercel build/type check passed. A subsequent compatible `cross-spawn` lockfile update removed the critical finding; the current dependency audit has **27 findings (0 critical, 19 high, 8 moderate)**, with no Next.js finding. Earlier counts are historical.

Continuation: live manifest/download/withdrawal verification passed again. The sample's private-channel/temporary-reader-token support compiled in both Direct and Play debug variants; the direct manifest-verification Java unit test passed. No connected Android device or installed emulator was available, so installation acceptance remains pending.

The local npm update stalled during dependency replacement. Its retired packages were restored without deleting the partial copies; the `cross-spawn` 7.1.2 registry archive was verified against the lockfile SHA-512 before local installation. The subsequent App Hub run passed all **20 tests**. A test attempt during the interrupted replacement failed because `next/server` was temporarily missing; that result is not counted as a passing run.

- Production database migration/deployment, custom DNS changes, unattended/hardened hosted worker operation or GitHub workflow execution.
- Browser/mobile visual or accessibility testing; this session has no browser-control tool.
- Actual Android install/update, installer permission behavior on a device, app-data migration/preservation, notification scheduling on real hardware or signing-key lineage migration.
- Project Bounce build, identity/certificate inspection or integration; its separate codebase/APK was not available.
- Production-load/slow-download tests, concurrency stress across distributed workers, dependency remediation or disaster-recovery restore exercises.

Compilation and test fixtures do not establish device installation or production readiness. See `deployment.md` for the required next acceptance steps.
