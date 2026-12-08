# App Hub security boundaries

This document describes implemented controls and remaining acceptance work. It is not a production security certification.

## Privileged identity

Hub APIs verify the existing signed full admin session and require a configured strong session secret. Cookie mutations enforce same-origin requests. Staff require an active existing staff document, an App Hub module permission and an explicit organization membership. The owner can bootstrap the seeded CEL3 organization. Changing organization headers cannot grant membership. API credentials are opaque random tokens stored only as hashes; organization/application/action/channel restrictions and expiration/revocation are checked server-side on each request.

The web host, database operators, APK validator and signing pipeline are separate privileged trust boundaries. Production database credentials can change data directly and must be kept out of browsers, SDKs and build jobs that do not need them. A worker credential can submit an attestation and therefore requires an isolated trusted runner; it cannot publish. A publisher write credential uploads drafts but cannot approve. A production approver credential must live behind a protected approval environment.

## Uploaded content

Client-side names, MIME types, release notes, provided versions and extension checks do not establish trust. The server reserves unique immutable paths and bounded exact sizes. Upload tokens expire and prohibit overwrite. APKs remain private until a separately authenticated worker verifies the actual bytes with Android tooling and hashes them. The server checks the independent report against the registered package/version/certificate, then a release manager reviews and approves. Published/validated artifacts and approved release metadata are protected by database triggers.

Raster listing media follows a separate 10 MB / 20-megapixel limit and real PNG/JPEG/WebP format inspection before attachment. SVG/HTML uploads are not allowed. Public listing media does not make private package storage public.

## Update authenticity and delivery

Ed25519 manifest signatures cover exact serialized bytes, including application, channel, time bounds, version, download endpoint and package hash/signer. SDK keys are pinned independently and support an overlap key ring for rotation. Download requests recheck release visibility/channel/withdrawal and never expose Blob credentials or private storage URLs. SDK downloads reject cross-origin redirects and verify size/hash/package/version/signing identity before invoking Android's installer. The OS remains responsible for the actual user-confirmed installation and its full package verification.

Version 1 requires exact Android signing continuity; signing-lineage rotation is not implemented. Unsigned no-update responses can indicate availability only; they cannot authorize installation. The app is responsible for its own data migrations and consent preferences.

## Data and audit

Lifecycle/database changes write transactional audit records. API key changes, signer registration, upload token issuance and channel promotion have explicit audit events. Public telemetry stores app/release IDs, bounded event kinds, timestamp and requested package size, without application records or device identifiers. Consent is required for reported install/update events. Reports and downloads are not independent proof of installation. Anonymous rate buckets store a hash of a short-lived host-supplied address/time bucket. Define retention before sustained traffic.

## Remaining validation before production

Live private-storage authorization and large-download function limits, runner isolation/egress policy, concurrent cross-process claim stress, private client credential refresh after process death, dependency risk review, backup/restore, browser accessibility checks and real-device installation/data-preservation testing remain deployment acceptance tasks. The automated PostgreSQL tests execute real constraints locally but use test-only storage and worker reports for API lifecycle scenarios. A separate local test exercises real Android signature tools with an ephemeral test signing key.

Review the full deployment checklist and remaining feature list before enabling production distribution. Do not silently add private signing keys, relax failed validation, expose private artifacts as public URLs or bypass installer protections to make a demonstration appear successful.

The final remediation updated Next.js/ESLint, sharp, Anthropic SDK, Tiptap and affected transitive dependencies. SheetJS uses its publisher's maintained 0.20.3 tarball with lockfile integrity, following [official installation instructions](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/). A fresh npm audit reports zero findings. Blob remains pinned to 2.4.0. Full TypeScript checking, 71 selected regression tests and a SheetJS workbook round-trip passed.

The hosted validation workflow builds a reviewed-commit-tagged parser image before exposing its worker credential to the broker. APK parsing uses a disposable container with no network/capabilities, a non-root user, read-only root/input, bounded memory/CPU/processes and bounded temporary storage. The parser receives no worker, database or publisher credentials. The local fallback also strips ambient credentials from Android tool subprocesses. Hosted execution with a real signed sample passed in [GitHub CI run 48000325211](https://github.com/celewis23/cel3-interactive/actions/runs/48000325211). The protected production environment permits only main and requires celewis23's review. Its 30-day worker credential cannot publish; no recurring worker is enabled.

The approved production pre-migration backup captured all 34 existing public tables, schema metadata and migration sources in an encrypted archive. Decryption integrity and an actual restore of all 25,104 rows into a separate local PostgreSQL engine passed, including foreign keys and identity sequences. Production signing secrets and backup/decryption material are excluded by `.app-hub-production/`. Keep a secure off-machine copy and separate the decryption key from archive copies. This is a logical recovery rehearsal, not a provider-managed restore test.

The staging recovery rehearsal consistently snapshots 14 tables, encrypts the data, actual private APK objects and manifest identity with AES-256-GCM, then reloads the decrypted archive into a separate local PostgreSQL engine. It checks rows, foreign keys, identity sequences, artifact hashes and signing continuity. This does not establish provider-managed restore or separate-compute isolation. Keep the decryption key separately from off-machine archive copies; neither belongs in Git.
