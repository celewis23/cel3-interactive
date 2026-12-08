# CEL3 App Hub implementation plan

Assessment date: 2026-12-07. This is the implementation baseline; see `docs/app-hub/README.md` for the running checklist and executed checks.

## Existing architecture

- Next.js 16 App Router, React 19, TypeScript, Tailwind 4, Framer Motion and lucide-react. Public pages and `/admin` share the existing application.
- `lib/postgres.ts` uses Neon PostgreSQL over HTTP. Numbered SQL migrations live in `db/migrations`. Existing business documents, staff, roles and client records are stored in PostgreSQL `app_documents`; the `sanityServer` name is a compatibility alias to that store, not a new CMS.
- Admin authentication uses HMAC signed cookies, full/partial sessions and the existing PIN flow. Staff module permissions are checked server-side by `requirePermission`. Proxy cookie structure checks alone are insufficient authorization.
- Existing portal identities and customers have different purposes from publisher organizations; do not silently equate a customer with a publisher or grant portal users release access.
- Vercel configuration includes existing cron jobs. GitHub currently has an email notification workflow. Existing Android source is the CEL3 backoffice/Meterwise application, not Project Bounce.
- Existing assets use authenticated Google Drive storage. Small legacy client downloads use database-backed archives. Neither is suitable as the new APK distribution backend.
- Public navigation is `lib/siteLinks.ts`; admin navigation is `app/admin/AdminShell.tsx`. Preserve existing visual conventions and workflows.
- Existing configuration includes DATABASE_URL, ADMIN_SESSION_SECRET, admin credentials/PIN, Google integration configuration and Stripe. Do not copy secret values into documentation or new templates.

## Decision

Implement a module in this Next.js application: `/apps`, `/apps/[slug]`, `/admin/apps`, `/api/v1`, `/api/app-hub`. Reuse the existing administrator identity, PostgreSQL driver, layout and permission editor. Add normalized `hub_*` relational tables, separate from the document store. Do not introduce an ORM or authentication provider solely for this module.

Separate the Android validation process from web execution. Use a trusted worker/CI runner with Android build tools, strict execution timeouts and no execution of uploaded code. The web service queues jobs; the worker claims a job and validates a private immutable object using apksigner and aapt metadata. Publication is a separate authorized database transition, never a worker side effect. Prefer an ephemeral isolated runner, read-only tooling and constrained egress.

Use a dedicated private Vercel Blob store for quarantined and published APKs. Authenticated clients upload directly to storage using narrowly scoped temporary tokens. Every initialization gets a unique pathname; no overwrite capability. Completion resolves only the reserved object. A worker calculates the actual SHA-256 and independently extracts identity/version/signers/min SDK/ABIs. All downloads pass current authorization and withdrawal checks; never emit a private object URL. Streaming through the authorized download endpoint is the initial private-delivery adapter; CDN signed delivery can replace it without changing release contracts.

Start with one seeded CEL3 publisher. Staff require both existing module permission and explicit organization membership. The existing owner is the bootstrap administrator. Future tenant management must create explicit memberships; unknown organizations fail closed. API keys are hashed, scoped to organization/application, expiring and revocable. Mobile clients must never receive publisher or worker credentials.

Release artifacts are immutable after validation/publication. SQL triggers enforce protected fields and lifecycle gates. Audit records are written transactionally with business changes. Require package identity and trusted certificate registration before Android drafts can be validated. Prevent duplicate Android version codes per app/platform; channel promotion reuses artifact storage. Private channels require scoped reader credentials. Published metadata is signed with Ed25519 and an explicit key ID; clients pin trusted public keys independently of HTTPS responses.

## Increments and dependencies

1. Foundation: normalized migration, authorization, registry and Project Bounce private draft; release lifecycle, durable jobs, private upload adapter; signed update and authorized download APIs; behavioral tests.
2. Console: application and release editing, upload progress/cancellation, review/publish/withdraw, real aggregates, audit history, credentials and developer instructions.
3. SDK: standalone Java Android library, direct/Play flavors, authenticated checks, pinned manifest signatures, package verification, user-mediated installer, background worker and sample. Requires Android SDK/JDK to compile and an emulator/device to validate installation.
4. First real release: blocked until Project Bounce source or an actual signed APK and trusted signing identity are provided. Do not invent identifiers, certificates, versions or assets. Do not edit that separate codebase.
5. Storefront: only explicitly public listings; responsive search, platform/category filters, detail pages, real release history and install instructions. Empty catalog is valid.
6. Automation: reusable approval-gated release workflow, worker validation, onboarding and recovery documentation. Scheduling uses persisted due times and an explicit scheduler, not browser timers.

## Infrastructure and approval boundaries

No production migration, account provisioning, billable worker/storage creation, DNS or deployment is authorized by this plan. Prepare code and exact setup instructions first. Required: existing Neon database migration, dedicated private Blob store/token, Ed25519 manifest signing key plus public key ring, worker-scoped API credential, Android SDK runner, and configured public API origin. `apps.cel3interactive.com` can initially point to the same Vercel project after explicit domain approval; paths work on the existing host without DNS changes.

Initial footprint: existing web deployment/database plus one private object store and intermittent validation runner. Actual cost depends on APK size, retention, downloads and runner minutes. Budget storage as sum of retained immutable binaries; bandwidth as package size × downloads. Do not quote invented prices. Add lifecycle cleanup for abandoned uploads and telemetry retention before sustained production traffic.

## Risks and acceptance

- Existing admin auth permits a development fallback secret. Hub privileged operations must require a configured strong ADMIN_SESSION_SECRET and fully verified sessions.
- Database migrations need a dollar-quote-aware runner and transaction boundaries. Test on a disposable database before production; preserve historical artifacts and audit data during rollback.
- A same package name with an unrelated certificate cannot update an installed app. Register real identities; rotations need explicit lineage support and device testing. Never advise uninstall during a normal compatible update.
- Vercel request duration and bandwidth limits constrain streaming downloads; large-scale delivery may need a dedicated signed-URL gateway. Validation always runs outside serverless request handlers.
- APK parsing is hostile input processing. Restrict resource usage, reject ambiguous multi-signer/debug artifacts, and verify tool output independently. Worker credentials cannot publish releases.
- API availability, authorization and package trust are independent. Test revoked/expired credentials, tenant isolation, private channels, withdrawn releases, incompatible devices, invalid signatures/checksums and concurrent transitions.
- An APK request is a download attempt, not an installation. Telemetry is optional, bounded and excludes application data.
- Report only executed tests. Real-device in-place updates and preservation of data remain unverified until explicitly tested.
