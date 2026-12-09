# Acceptance checklist

Separate implemented, locally tested, API-tested, device-tested and blocked. Record commands/results/device/API evidence.

- Registry: no duplicate; real package/cert; internal/beta first; reader/channel denials.
- Discovery: empty/no newer, greater numeric code, SDK/ABI incompatibility, offline, invalid/tampered/expired manifest/pin, revoked reader, withdrawn release.
- Download: progress/cancel/retry/network loss/Wi-Fi/storage/expired auth; size/hash/package/version/cert mismatch; no arbitrary URL install.
- Installer: denied/granted permission, cancellation, signer match, fresh authorization, actual version replacement and cleanup; intent launch is not success.
- Notifications: consent/quiet hours/duplicates/later/deep link/process death, unchanged product reminders/timers; push only if operational.
- Data: real prior schema/import, backup/media round-trip, invalid migration preservation, retained records/weights/recovery/settings and offline availability.
- Actual A→B: install authorized same-key A; create identifiable records; upload/validate/publish B in authorized test environment; discover/notify/download/verify/user-install; verify version/records/reminders/What's New. Without a device/emulator mark acceptance blocked.
- Skill portability: audit another real stack without Android assumptions, validate frontmatter/references and installer isolation. Never publish production merely to test the skill.
