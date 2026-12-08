# CEL3 App Hub

Centralized registry, private Android distribution, release review and signed update discovery, integrated into the existing CEL3 Next.js application.

## Entry points

- Storefront: `/apps` and `/apps/[slug]`.
- Developer Console: `/admin/apps`, using the existing administrator login.
- Client API: `/api/v1/apps/{slug}`, `/updates`, `/releases`; `/api/v1/releases/{releaseId}/download`.
- Administrative API: `/api/app-hub`. [Complete generated OpenAPI specification](../../public/app-hub/openapi.json); served at `/app-hub/openapi.json`.
- Architecture decision and repository assessment: [implementation plan](../cel3-app-hub-implementation-plan.md).
- SDK: [integration and Android testing](../../packages/cel3-update-sdk/README.md).
- Project Bounce: [handoff guide](project-bounce.md).

## Local development and database

Use Node 22+, `npm ci`, and a **disposable** PostgreSQL database. Copy `.env.example` to `.env.local` and configure the existing admin credentials, a random ADMIN_SESSION_SECRET of at least 32 characters, and DATABASE_URL. Do not commit secrets. `npm run dev` serves the existing website and the new module.

The migration is `db/migrations/023_app_hub.sql`. Apply it **once** to an explicitly selected database:

```sh
# DATABASE_URL must be exported by your local secret manager or shell environment.
node scripts/app-hub-migrate.mjs
```

The runner uses one transaction and dollar-quote-aware SQL parsing. It deliberately does not auto-load `.env.local`, auto-provision a database, or migrate at application startup. Reapplication fails instead of replacing existing data. Test with `npm run test:app-hub`; its in-memory PGlite PostgreSQL engine runs the actual migration and SQL constraints without contacting a live database.

Tables: `hub_organizations`, `hub_memberships`, `hub_applications`, `hub_signing_identities`, `hub_releases`, `hub_release_channels`, `hub_artifacts`, `hub_validation_jobs`, `hub_api_keys`, `hub_audit`, `hub_events`, `hub_rate_limits`, `hub_media`. Foreign keys preserve application/release ownership. Android version codes are unique per application/platform. Channel promotion adds an association to the original artifact, without copying binaries.

The migration creates a single CEL3 organization and an internal **draft** Project Bounce listing. It contains no package identity, certificate, version or binary. That listing cannot appear publicly or create a release until its actual package identity is entered.

## Authorization and organization onboarding

The existing owner is the bootstrap organization administrator. Staff need both the existing **App Hub** module permission and explicit `hub_memberships` membership. Organization admins can read/write/publish/manage credentials; developers can read/write; reviewers can read/publish; analysts can read. Membership provisioning is currently an operator database action, not self-service onboarding:

```sql
INSERT INTO hub_memberships(organization_id,staff_id,role)
SELECT id, 'ACTUAL_EXISTING_STAFF_DOCUMENT_ID', 'developer'
FROM hub_organizations WHERE slug='cel3-interactive';
```

Verify the staff document ID and active status in the existing backoffice before assigning access. Revoke membership to remove Hub access immediately. Cookie-authenticated writes require the exact same-origin Origin header. APIs verify HMAC sessions themselves; proxy checks do not grant access. No new authentication service or Sanity CMS is introduced.

API credentials are created in Security. They are stored as SHA-256 hashes, expire after 1–90 days and can be revoked immediately. Use separate credentials for readers, draft uploads, validation and publication. An application-scoped token cannot access organization-wide endpoints. The `credentials` scope is an organization administrator capability and must never be assigned to an ordinary CI publisher. No credentials belong in public release metadata.

For private client apps, an application-specific authenticated backend should issue/refresh restricted reader access. Never embed an organization publisher/worker token in an APK. The initial Hub reader keys are opaque bearer credentials; there is no end-user token-exchange or license service yet. Do not ship a shared long-lived reader key as a substitute for that integration.

## Storage and media

Create a **dedicated private** Vercel Blob store after infrastructure approval. Configure HUB_BLOB_READ_WRITE_TOKEN only in the web service. The browser receives short-lived, exact-path, no-overwrite client upload tokens, never the store credential. APK limit: 512 MiB. Media limit: 10 MB, PNG/JPEG/WebP only, maximum 20 million decoded pixels.

APK upload sequence:

1. Create an Android draft with its real version name/code and channel.
2. `POST /api/app-hub/releases/{id}/upload` with filename and size reserves a unique path.
3. Use `@vercel/blob/client` upload with `/api/app-hub/upload` as the token handler. Multipart upload supports progress, retry and cancellation. The console also offers explicit finalization retry after a completed upload.
4. `POST /api/app-hub/releases/{id}/finalize` rechecks the reserved object and queues validation. Call this after upload; Vercel completion webhooks are deliberately not used as the authorization mechanism.
5. A trusted worker validates the actual stored bytes. No package is downloadable while pending, failed or merely approved.

An interrupted multipart upload can be retried against the reservation. A completed object must not be overwritten. If the wrong binary was uploaded, archive the failed draft and create a release with a new Android version code. No automatic object deletion runs: review stale reservations and abandoned multipart storage before adding an operator cleanup task. Keep all published artifacts and audit history.

Media upload uses analogous application-scoped reservations, direct upload and explicit finalization. Finalization checks the actual raster format/size before assigning the listing URL. Public media still flows through the application visibility check; private listing media requires authorization.

All APK downloads use the authorized streaming endpoint and recheck current release/channel access. Private Blob URLs and read tokens are never returned by client APIs. Responses are private/no-store with nosniff headers. This adapter avoids serverless **upload** body limits; download duration/egress limits still apply. Before large-scale distribution, load-test the largest intended APK over a slow connection and consider a dedicated authorized CDN gateway. No presigned private delivery URL feature is claimed here.

## Isolated package validation

Run the worker on a trusted disposable Linux runner with JDK 17+, Node 22+, Android build tools 35.0.0, `apksigner`, and `aapt`:

```sh
export HUB_APKSIGNER="$ANDROID_HOME/build-tools/35.0.0/apksigner"
export HUB_AAPT="$ANDROID_HOME/build-tools/35.0.0/aapt"
node scripts/app-hub/worker.mjs
```

Provide HUB_PUBLIC_ORIGIN and a worker-only HUB_WORKER_KEY from a secret manager. The worker claims one job with a ten-minute lease and a one-use claim token, streams at most the reserved size into an ephemeral directory, runs the Android tools with timeouts/output limits and calculates SHA-256 over the bytes. It rejects signature warnings, debug certificates, debuggable builds, ambiguous signers, mismatched identities/versions/sizes, unknown ABIs and unregistered certificates. It never executes APK code. The server independently checks the worker report against the registration. The worker is a privileged trust boundary; a compromised worker can attest falsely, so isolate it and restrict its credential/network access. It cannot approve or publish releases.

Windows validation can use HUB_APKSIGNER_JAR plus JAVA_HOME and HUB_AAPT. `scripts/app-hub/local-apk-test.mjs` signs an unsigned sample APK using an ephemeral **test-only** key, validates it and confirms tampering is rejected; it deletes its temporary key and does not upload anything.

`.github/workflows/app-hub-validator.yml` is manual until an approved scheduler is enabled. Each invocation handles one job. Production validation service sizing, polling and isolated container/network policy are deployment responsibilities; the code does not provision or silently start paid runners.

## Review, publication, scheduling and withdrawal

Lifecycle: draft → uploading → validation pending → validating → awaiting approval or failed → approved → published (or scheduled → published). SQL triggers reject skipped states, mutation of approved metadata and replacement of validated artifacts. Version changes require a new draft. Status changes write transactional audit records with the authenticated actor.

Register the real signer, inspect the validation report, approve, and publish. Publication checks manifest signing configuration and validated artifact trust. A published artifact can be offered in another authorized channel using `POST .../promote` with `{ "channel": "stable" }`. Public access is limited to stable releases of public available/beta listings. Internal, alpha, beta and enterprise channels require authorized reader access, even for a public app.

Schedule with `POST .../schedule` and an ISO `scheduled_at`. Invoke `POST /api/app-hub/publish-due` using an organization-scoped publish credential from an approved external scheduler. No scheduler is enabled automatically. Configure it to run every minute/five minutes according to allowed publication delay; retain its secret in the scheduler, never in URL query strings.

Withdrawal requires a reason, preserves historical metadata and stops future update offers and fresh downloads. Bytes already downloaded cannot be recalled. Recover by rebuilding corrected source with a **higher** version code and the same signing identity. Do not promise an automatic Android downgrade or ask users to uninstall for a normal compatible update.

## Signed update manifests and API examples

```sh
curl 'https://YOUR_APPROVED_HOST/api/v1/apps/YOUR_SLUG/updates?platform=android&versionCode=1&channel=stable&sdkVersion=35&architecture=arm64-v8a'
# Restricted channels additionally require: -H "Authorization: Bearer $HUB_READER_KEY"
```

No update: `{ "schemaVersion": 1, "appId": "...", "platform": "android", "updateAvailable": false }`.

An available update includes a display release and `signedManifest: {keyId,payload,signature}`. `payload` is base64 of the **exact** UTF-8 JSON bytes; the Ed25519 signature covers those bytes, not a separately serialized object. Only the verified payload is authoritative for the SDK. It includes application/platform/channel, issued/expires times, version, package identity, APK SHA-256, signer SHA-256, size and authorized download endpoint. Responses expire in 15 minutes. Pin public keys independently in the SDK; do not trust a key supplied by the response.

Generate an Ed25519 key pair in a secure operator environment (not this repository), retain PKCS#8 PEM as HUB_MANIFEST_PRIVATE_KEY in the web host, choose HUB_MANIFEST_KEY_ID, and distribute the public X.509 key with each application. For rotation, ship an SDK key ring accepting current and next public keys **before** switching the server signer. Retain the previous key during the supported app migration window; remove it only after version adoption and revocation policy permit. This manifest key is distinct from Android APK signing keys.

Input limits, standardized JSON error codes, private caching and database rate buckets apply to APIs. Listing endpoints have capped results and offset pagination. Configure a gateway/WAF for sustained anonymous traffic; forwarding headers must come from the trusted host. Do not expose the service directly behind an arbitrary proxy that lets clients forge the trusted forwarding address.

## Release automation

The reusable `app-hub-android-release.yml` workflow builds/tests the caller application, signs with an ephemeral runner-local copy of a protected keystore, verifies with Android tools, extracts actual version metadata and uploads a draft with a **write-only** app credential. Pin `hub-ref` to a reviewed commit. Its inputs must come from trusted workflow configuration, not unreviewed pull requests. The pipeline accepts `HUB_WAIT_FOR_VALIDATION=true` to poll independent validation for up to nine minutes. Otherwise review status in the console.

Use a caller workflow with `workflow_dispatch` and optionally `push.tags: ['v*']`; do not trigger production publication on every source commit. Require approval on GitHub environments `app-hub-release`, `app-hub-validation` and `app-hub-production` as appropriate. Separate signing and publishing credentials. The manual `app-hub-publish.yml` approves/publishes only a reviewed release ID using a publish-only credential. A scheduled publication request must use its own bounded scope.

Cross-repository checkout of private release tooling needs a read-scoped GitHub token or a public versioned tooling package; the default caller GITHUB_TOKEN does not automatically read another private repository. Configure that explicitly before using the reusable workflow from a private application repo. Workflows have been authored, not executed on GitHub.

## Privacy, retention, backup and recovery

Events contain only application ID, release ID, event kind, package size and timestamp. No workout records, health data, email, hardware identifiers or advertising identifiers are accepted/stored. Reporting requires `consent: true`. Download events indicate a response started; package-size sums are **requested bytes**, not measured completed transfer. Install/update reports are client reports, not independently verified device installations. Normal update checking sends only platform/version/channel/SDK/ABI.

Rate buckets store a SHA-256 of a time bucket plus host-supplied address, not the raw address. An operator retention task should remove `hub_rate_limits` older than a day and define event retention before sustained deployment. Example: `DELETE FROM hub_rate_limits WHERE window_start < now()-interval '1 day'`; retain audit/release records according to business policy. Routine retention automation and webhooks are not enabled in this increment.

Use provider-managed PostgreSQL backups/PITR and independently test restore to a new database. Export and back up immutable Blob objects plus database metadata consistently. Back up Android production keystores outside this platform in an encrypted access-controlled vault; test restoration without changing signing identity. Preserve manifest public key history. If compromised, revoke API credentials, disable distribution, withdraw affected releases and investigate the audit trail before re-enabling.

## Application onboarding checklist

- [ ] Identify publisher organization and explicitly authorize active staff.
- [ ] Register real application name, platform, support/privacy documentation and visibility.
- [ ] For Android, inspect actual production APK/source and record package identity and signer fingerprint.
- [ ] Confirm existing installs use the same certificate; document any incompatible debug-to-release migration separately.
- [ ] Add manifest public key pins and choose an authorized channel.
- [ ] Integrate the direct SDK or Play-compatible configuration; never embed administrative credentials.
- [ ] Create a strictly higher version code, run app tests and sign using the established key.
- [ ] Upload, validate independently, inspect the report, approve and publish internally first.
- [ ] Verify discovery, checksum/signature rejection, cancellation, offline behavior and revoked-reader behavior.
- [ ] Test user-confirmed in-place update on a device/emulator, preserving app-specific data and migrations.
- [ ] Enable consent-based telemetry only if desired.
- [ ] Promote the validated artifact to stable only after acceptance; configure public listing deliberately.
- [ ] Verify withdrawal and recovery with a higher corrected version.

## Running implementation checklist

Completed in code: repository assessment; architecture plan; normalized migration; existing auth reuse and organization authorization; application registry; private Project Bounce draft; release lifecycle and immutable artifacts; direct APK/media uploads; durable worker claims; actual Android tool validator; review/approve/publish/withdraw/schedule APIs; channel promotion; signed compatible update discovery; authorized streaming downloads; console; public storefront/navigation; basic recorded analytics; scoped hashed expiring credentials; OpenAPI; Java direct/Play SDK; WorkManager public checks; sample app; protected release/validation workflow definitions.

Executed: 20 Hub web/domain/PostgreSQL API tests, 36 existing authentication/document/audit regression checks, TypeScript and targeted lint, Android direct/Play library builds, direct/Play sample debug builds, a non-debuggable sample release build, one Java pinned-manifest verification test, and a real signed/tampered sample APK validation exercise. See `test-results.md` for the validation record, dependency audit and limitations.

Staging activated after user approval: separate empty database/login, private Blob storage, staging signing secrets, dedicated Vercel deployment and an on-demand local validation runner. Live login, real sample uploads/validation/publication, signed v1→v2 discovery, exact APK download verification and withdrawal passed. See [the staging activation record](staging-activation.md). Approved production activation is recorded in [production activation](production-activation.md): existing-domain deployment, backed-up additive migration, dedicated private storage, separate signing identity and protected main-only validator environment are configured. Hosted restricted-container validation passed in CI. Recurring schedules and the alternative subdomain remain disabled.

Blocked on actual Project Bounce inputs: real package identity, signed APK/certificate, legitimate release and separate-codebase integration. No fake downloadable APK has been published.

Remaining product expansion: self-service publisher membership onboarding, app-specific staff grants beyond organization membership, end-user token exchange, license entitlements, signed CDN URL delivery, notification center integration for release/security alerts, webhook configuration/delivery, advanced per-app analytics UI, persistent automatic download reuse, background private credential integration, full SDK UI/preferences component library, first-install/What's New UX owned by host apps, release editing UI, featured/related catalog curation, unattended retention/cleanup, external workers with hardened sandbox policy, non-Android native platforms and payments. These are not presented as implemented or production-verified.
