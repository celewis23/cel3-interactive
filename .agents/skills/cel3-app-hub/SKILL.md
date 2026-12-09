---
name: cel3-app-hub
description: Integrate or audit applications with CEL3 App Hub for registration, secure software updates, release notifications, signing, and automated distribution. Use when connecting an application to CEL3 App Hub or configuring its release workflow.
metadata:
  version: 1.1.0
---

# CEL3 App Hub

Use the existing Hub as the release authority and its official SDK. Do not create another registry or unsigned update protocol.

Inspect repository instructions, framework/platforms, package/bundle/version, existing signer, data/backup/migrations, notifications, update behavior and CI. Do not assume Java, Android or Project Bounce. Find the authorized CEL3 Interactive checkout or GitHub source, then read [architecture](references/architecture.md) and [API contract](references/api-contract.md). Compare deployed `/app-hub/openapi.json` and current SDK/routes before relying on bundled examples; record source revision and discrepancies.

Use `scripts/discover-app.mjs <repository>` for a read-only initial inventory, then inspect the files it identifies. Its evidence is a starting point, not proof that other platforms or data stores are absent.

Read [registration](references/application-registration.md); find and reuse the existing listing with real package/certificate metadata. Keep first integration internal/beta. Proceed with actions authorized by the current request; otherwise obtain authorization before production registry mutation. Invocation alone does not authorize production publication or signing-key changes. Prepare an actual validated release for review before requesting production publication approval.

Route by actual platform: [Android](references/android-integration.md) for Java/Kotlin and native hosts of Capacitor, React Native, Flutter or MAUI; [iOS](references/ios-integration.md); [desktop](references/desktop-integration.md); [web/PWA](references/web-pwa-integration.md). Do not claim a framework-specific binding or unsupported platform endpoint exists.

Implement available functionality rather than stopping at a plan. Keep product data independent of updater state. Add manual/throttled launch/background checks, verified release notes, software-update settings/dashboard entry, preferences, progress/cancel/retry and supported user-confirmed installation where available. Use existing product design and preserve active/unsaved work. Authentication, offline, verification and missing-infrastructure states must be truthful. Do not invent notes, security urgency or confirmed installation from an installer launch.

Read [signing](references/signing-requirements.md) before selecting keys, [data preservation](references/data-preservation.md) before startup/storage changes, and [notifications](references/push-notifications.md) for announcements. A debug key cannot satisfy the current validator. Changing signing identity requires authorization and an explicit backup/reinstall/restore transition; incompatible signers cannot update in place. Private background discovery needs reader refresh, not privileged secrets in the APK.

For installed/update status on catalog pages, read [device detection](references/device-detection.md). Keep unknown browser results truthful and require an association-bearing native release before claiming detection works.

Follow [release workflow](references/release-workflow.md) using official upload/validation tools and separate reader/publisher/approver/worker credentials. Never publish stable on every commit. Inspect prior drafts before retrying duplicate versions. Recover withdrawn releases with greater version codes.

Run [testing](references/testing-checklist.md), distinguish browser/unit/API evidence from actual device installation/data preservation, and finish independent work when external acceptance is blocked. Generate `docs/app-hub-integration-report.md` using [template](assets/integration-report.md), with implemented/tested/blocked checklist, source/API/SDK/channel/signer, commands/results/release IDs and first-release instructions. Never put secrets or product records in reports.

Maintain master in CEL3 Interactive `.agents/skills/cel3-app-hub`. Run `scripts/sync-skill.ps1` for user-level discovery. See [versioning](references/versioning.md). Refresh references on contract changes, bump version, validate with skill-creator quick_validate.py and `scripts/validate-package.ps1`, then sync. Keep automatic discovery enabled.

