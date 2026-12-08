# Project Bounce integration handoff

State: **draft / not integrated**. No Project Bounce codebase or signed APK was supplied in this repository. The existing `android/` project is the CEL3 backoffice/Meterwise app and must not be treated as Bounce.

Registered draft slug after migration: `project-bounce`. Name: Project Bounce. Subtitle: Performance Lab. Category: Health & Fitness. Publisher: CEL3 Interactive. Visibility: internal. There is no package identity or trusted certificate registered by the seed.

Verified production API origin: `https://cel3interactive.com/api/v1`. Production Project Bounce is internal/draft, with no package identity, certificate or release. The alternative `https://apps.cel3interactive.com/api/v1` would require separate domain setup and approval; no DNS change was made.

Verified staging API: `https://cel3-app-hub-staging.vercel.app/api/v1`. Its internal Project Bounce listing remains a draft without a package identity or APK. The successful live distribution test used the explicitly identified SDK sample, not Bounce. Staging pins are in `staging-manifest-public-key.json`; production pins are in `production-manifest-public-key.json`. Never substitute the staging key for the production pin. The connected GitHub repository search also returned no Bounce repository; the actual separate project inputs remain required.

Before giving the integration agent a production configuration, supply:

1. An actual existing signed Project Bounce APK or Android source with package identity and established signing configuration. Keep private keys/passwords out of this repo/chat.
2. `apksigner verify --verbose --print-certs ProjectBounce.apk` output for its public certificate, plus `aapt dump badging ProjectBounce.apk` for package/version/min SDK/ABIs.
3. Confirmation whether existing installs are debug signed or production signed. An unrelated release key cannot update a debug-signed install in place. If incompatible, the separate app team must design an explicit user-authorized export/import migration; never silently delete app data.
4. The approved Hub API origin, manifest signing public key ring/key ID and private distribution authentication mechanism.

Then enter the real identity and certificate in `/admin/apps`, create a legitimate internal release with a higher versionCode, upload/validate it and record its release ID. Use the `direct` SDK flavor for approved direct APK distribution, `internal` channel initially, and a reader credential supplied by Bounce's authenticated backend. Never put publisher/worker credentials inside Bounce.

Follow [SDK integration](../../packages/cel3-update-sdk/README.md). Build/test/sign in the separate Bounce repository, call the reusable draft release workflow, inspect independent validation, and publish only with authorized approval. The Hub does not need or accept workout, recovery or health records.

Acceptance remains pending: install prior legitimately signed version, create local test records, discover/download/verify the higher version, confirm the Android installer, launch the updated app and verify its records and local migrations. Capture actual versions/certificates, device/OS and results. No in-place Bounce installation or preservation test has been performed here.
