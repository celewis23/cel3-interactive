# Architecture and source

Verified 2026-12-08. Production origin https://cel3interactive.com; catalog alias https://apps.cel3interactive.com rewrites root to /apps. Console /admin/apps. Staging https://cel3-app-hub-staging.vercel.app. SDK takes origin without /api/v1. API1.0.0; SDK is a source module without an established Maven version. Source HEAD observed 202de7f6c7417c8095554895bb3f54125c951a3b; working tree can be newer. Verify deployment and committed tooling before CI pinning.

Next.js host, PostgreSQL hub_* tables, private Vercel Blob, authorized streaming downloads, Ed25519 manifests and independent Android tool validation. Approved artifacts are immutable. Source of truth: docs/app-hub/README.md and activation/deployment records; public/app-hub/openapi.json; lib/app-hub/admin-api.ts, public-api.ts, auth.ts, core.mjs; packages/cel3-update-sdk/README.md; scripts/app-hub/pipeline.mjs, publish.mjs, worker.mjs, apk-validation.mjs; .github/workflows/app-hub-*.yml. Locate renamed files. Do not copy private activation directories into applications/skills.

Unimplemented: end-user credential exchange, private reader refresh after process death, operational remote push/webhooks, persistent/resumable client download reuse, non-Android native SDKs. Web listings exist; iOS/desktop registry platform enums do not.
