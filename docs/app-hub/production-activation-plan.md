# Production activation plan

Approved and executed on 2026-12-08, including separately approved GitHub worker-secret/protection setup. See [the activation record](production-activation.md). This plan remains the reviewed scope; it does not authorize future application publication or recurring workers.

Prepared against the existing production project and database on 2026-12-08. This is the concrete infrastructure plan required by the original request's sensitive/billable-operation approval clause.

- Target: existing Vercel project `cel3-interactive` (`prj_6zz2N4HC9KQlmvnDDGHpMB7CAjXv`) and existing PostgreSQL database `cel3_interactive`.
- Origin: `https://cel3interactive.com`; use `/apps`, `/admin/apps`, `/api/v1` and `/api/app-hub`. No custom-domain or DNS change.
- Migration: take and verify a private database backup, then apply additive `023_app_hub.sql` transactionally. The inspected production database currently has no Hub schema. Preserve existing business tables and records.
- Storage: create a dedicated **private** Vercel Blob store named `cel3-app-hub-production-private` in `iad1`, bound only to this project's production environment. Storage/egress can incur usage charges; no plan upgrade is proposed.
- Signing: generate a separate production Ed25519 identity, back up its private key securely, and publish only the corresponding public SDK pin. Never reuse the staging key, test keystore, APKs or credentials.
- Configuration: add only `HUB_BLOB_READ_WRITE_TOKEN`, `HUB_PUBLIC_ORIGIN`, `HUB_MANIFEST_PRIVATE_KEY` and `HUB_MANIFEST_KEY_ID`. Preserve existing login, PIN, session secret and production integration credentials. Check the existing session secret meets the Hub requirement before activation.
- Validator: configure the protected `app-hub-validation` GitHub environment with the production origin and an organization-scoped worker-only credential. Use the disposable parser workflow. Do not enable an unattended poller or recurring worker automatically.
- Rollout: deploy the reviewed Git commit on the existing production project. Keep Project Bounce internal/draft with no invented identity or APK. Publish no sample/test application or Android production release.
- Verification: test storefront empty state, current backoffice login/PIN, owner authorization, private listing denial, storage privacy and manifest public pin. Retain the previous Vercel deployment for rollback; retain Hub schema, objects and release history on rollback.

A normal push to `main` may start the project's existing web auto-deployment. Web code deployment alone does not provision the Hub database, Blob store, signing identity or validator environment. Until activation, the public catalog fails to its unavailable/empty state and Hub APIs cannot distribute packages.

Acceptance still requiring external evidence: successful hosted container execution, provider-managed backup restoration, large-artifact function capacity, and Project Bounce source/signing identity. Device installation testing stays deferred at the user's request. The bounded staging tests are recorded separately and do not establish these results.
