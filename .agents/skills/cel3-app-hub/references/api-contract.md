# API1.0.0/client v1

Fetch deployed /app-hub/openapi.json over verified TLS and compare current source. Anonymous 401 proves a private gate, not an authenticated discovery flow.

Client GET paths: /api/v1/apps/{slug}, /api/v1/apps/{slug}/updates, /api/v1/apps/{slug}/releases, /api/v1/releases/{id}/download, /api/v1/apps/{slug}/media/{id}. Discovery parameters: platform=android, integer versionCode, channel, sdkVersion, architecture. Optional POST events/install and events/update under app path are distribution reporting only.

Discovery has updateAvailable; false can mean no compatible published release. If true trust only signedManifest keyId/payload/signature verified by independent pin. Payload schemaVersion1, appId slug/platform, issuedAt/expiresAt, release. Release includes id/versionName/versionCode/packageName/channel/minimumSdkVersion/architectures/required/releaseNotes, artifact sizeBytes/sha256/signingCertificateSha256/downloadUrl. Maximum envelope lifetime900sec. Required does not establish security category. Use official verification.

Admin prefix /api/app-hub: GET/POST apps; GET/PATCH apps/{id}; POST apps/{id}/signers {sha256}; POST apps/{id}/releases {version_name,version_code,channel,release_notes}; POST releases/{id}/upload {filename,size_bytes}; POST upload official token handler; POST releases/{id}/finalize; GET releases/{id}/validation; POST releases/{id}/approve, publish, withdraw, promote; POST keys and DELETE keys/{id}. Worker-only claim/download/result uses leased one-use claims. Read actual schema for media, withdrawal reason, scheduling and registration.

Existing owner/staff cookie writes require same-origin Origin. Bearer credentials are separate read/write/publish/worker/credentials scopes, 1–90day expiry/revocable. Publisher preflight needs read+write; validation polling uses write. Private reader must be app/channel scoped. Channels internal/alpha/beta/stable/enterprise; only stable/public available-or-beta is anonymous. Internal always requires reader authority.

Current worker authenticate call has no application ID: application-scoped worker credentials are rejected. Use existing authorized isolated organization worker; do not claim per-app worker isolation or issue a falsely scoped key. It cannot publish.
