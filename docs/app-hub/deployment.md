# Deployment and activation

Staging and production were activated after explicit approval. See [staging verification](staging-activation.md) and [production activation](production-activation.md). The checklist below records the rollout requirements.

On December 8, 2026, the owner requested subdomain setup. `apps.cel3interactive.com` was attached to the existing production Vercel project using its existing Vercel nameservers and automatic DNS/TLS. Its root rewrites to `/apps`; catalog links and the admin console retain their existing paths. The canonical signed-download/API origin remains `https://cel3interactive.com`, preserving existing SDK configuration and signing identity.

## Approval required

Choose staging first and approve these concrete changes:

1. Apply `023_app_hub.sql` to a selected backed-up PostgreSQL database, after checking its existing migration state. For an isolated staging deployment, apply the existing document-store migrations as well so current staff authentication/roles work.
2. Provision/link a **private** Vercel Blob store for that environment. Storage and package egress can incur provider charges. Keep staging packages and credentials separate from production.
3. Register a new staging-only Ed25519 manifest signing secret/key ID and the approved HTTPS origin. A production key needs a separate reviewed generation/backup process.
4. Configure an isolated validation runner and protected CI environments. Runner invocations can incur compute charges. Start with manual validation; authorize a recurring queue poller separately.
5. Deploy the reviewed application changes to the selected Vercel environment. `/apps` and `/api/v1` remain available on the existing host; the approved `apps.cel3interactive.com` alias also opens the catalog.

Infrastructure costs depend on retained APK sizes, traffic, worker minutes and hosting plan. No purchase or plan upgrade is included in the code change.

## Host configuration

- Existing DATABASE_URL and strong ADMIN_SESSION_SECRET (32+ random characters), existing login/PIN configuration.
- HUB_BLOB_READ_WRITE_TOKEN from the dedicated private store.
- HUB_PUBLIC_ORIGIN: exact approved HTTPS origin, without path or trailing slash.
- HUB_MANIFEST_PRIVATE_KEY: Ed25519 PKCS#8 PEM, with actual newlines or escaped `\n`.
- HUB_MANIFEST_KEY_ID: stable identifier that matches SDK public-key pins.

Only the validation runner receives HUB_WORKER_KEY and Android tooling paths. Only application build/release CI receives app-scoped HUB_PUBLISHER_KEY and its established APK signing secrets. Only the protected production publication environment receives HUB_APPROVER_KEY. Public SDK keys are public X.509 Ed25519 keys, not any of these secret credentials.

## Staging verification

- Log in using the existing backoffice owner; verify App Hub opens and the seeded Bounce listing remains internal/draft with no APK.
- Assign one test staff membership and App Hub permission. Check viewer/developer/reviewer denial cases before granting broader roles.
- Register an explicitly test-only sample application with its real sample identity and actual test certificate.
- Build/sign two non-debuggable sample versions with the same test key. Upload using the console; verify progress/cancellation and finalization recovery.
- Run the worker, inspect real validation results, approve/publish internally, then test scoped reader access.
- Verify signed manifests, wrong signer/checksum rejection, withdrawn releases and revoked credentials.
- On a device/emulator, perform the user-confirmed update and verify saved sample data. Record actual observations; passing local compilation is insufficient.
- Verify the public storefront only after deliberate test listing visibility changes. Test mobile layout, keyboard navigation, empty state and light/dark mode in a real browser.
- Load-test authorized streaming of the largest intended APK on a slow connection. If function limits are exceeded, deploy an approved authorized delivery gateway before production.

## Production rollout and rollback

Require separate production approval after staging acceptance. Back up the database, Blob objects, manifest-key history and established APK signing credentials. Apply the migration once and deploy; initially keep all applications private. Publish real application releases only after actual identity/signing review and successful validation. Promote stable and publish the storefront listing independently.

For a web rollout problem, revert the web deployment while retaining all `hub_*` tables and immutable objects. Do not drop the schema or delete release history. For a package problem, withdraw the release and rebuild corrected code with a higher Android version code. Revoke compromised API credentials immediately. Data restore must be rehearsed against a separate database and preserve signing identity continuity.

Before sustained use, configure a trusted scheduler for `publish-due`, rate/event retention and abandoned-upload review. None are enabled automatically. Licensing, payments, end-user credential exchange, private CDN signed URLs and hardened multi-tenant self-service onboarding remain separate acceptance milestones.

## Primary implementation references

- [Vercel direct client uploads](https://vercel.com/docs/vercel-blob/client-upload).
- [Vercel private Blob storage](https://vercel.com/docs/vercel-blob/private-storage).
- [Android apksigner verification and key rotation](https://developer.android.com/tools/apksigner).
- [Android per-app install-source settings](https://developer.android.com/reference/android/provider/Settings#ACTION_MANAGE_UNKNOWN_APP_SOURCES).
