# Windows update reopening and durable native alerts — December 25, 2026

Windows owner/client version **1.0.2 / code 3** adds a separate update-helper process. It runs from a copy under the app's update cache, waits for the original process to exit, refreshes pinned-key release discovery, verifies the cached MSI, waits for Windows Installer to complete and then starts the installed app under the original user context. It does not sign out, clear cookies, delete a device credential or change the app-data directory. The normal native credential restoration handles saved login on reopening. Cancellation/rollback also attempts to reopen the previous app; reboot-required and failed installations are reported separately from success.

**Transition:** an older updater cannot acquire this behavior while it is still executing. Installing this release from 1.0.1 or earlier can require one manual reopen. Subsequent updates started inside 1.0.2 or newer use the helper. Android continues using the Android system installer; automatic desktop reopening is a Windows feature.

Message/request delivery now persists a credential-scoped notification history across ordinary restarts and compatible upgrades. New device enrollment establishes a timestamp baseline, and migration from the old notification implementation quietly seeds existing history. Old unread items are not newly announced merely because the app was installed, restarted or updated. Items remain in delivery history when they leave the current feed, and bounded-history pruning advances a timestamp floor to prevent old items from resurfacing as new. Notification records and unread/read state in the product are untouched. Windows stores hashed IDs and a hashed credential scope, without message bodies, titles or a raw device token; Android stores event IDs/timestamps and a hashed scope in private preferences.

The Android immediate/periodic workers coordinate delivery under one lock, persisting their claim before posting. Android software-update prompts and background notifications share a persisted version claim. Windows software-update banners also persist their announced version, including versions reviewed manually in Software updates. The same release does not repeatedly announce itself after a restart or after choosing Not now; users can still open Software updates explicitly. Android cancels an obsolete update notification when that version has already been installed.

| Listing | Version / code | Published release |
| --- | --- | --- |
| Android owner | 1.3.3 / 8 | `ddc74e10-715c-4260-b370-d3275a682828` |
| Android client | 1.0.2 / 3 | `a4aa88af-6645-40a4-9beb-c07b4c254248` |
| Windows owner | 1.0.2 / 3 | `29f70764-0f1c-4a47-9420-e5aa3afaf37e` |
| Windows client | 1.0.2 / 3 | `2ad2b5a4-eede-44ab-9854-848898001fc5` |

The packages used the existing Hub upload/finalize/independent-validation/approval/publication/stable-promotion process. Application IDs, Android certificate, Windows UpgradeCodes, pinned publisher key and existing profiles are retained. Windows retains its previously disclosed unsigned-beta Authenticode status. Temporary app-scoped publisher credentials were revoked. No real user's active console was closed or upgraded as part of testing.

Verification:

- Native C# regression tests passed: first-sync suppression, genuinely new items, replay suppression after reconstructing history/restarting, disappearing and resurfacing feed items, credential scope separation, bounded-history suppression, and once-per-version update announcements.
- Deterministic updater tests passed: restart occurs after installer completion, successful/cancelled/failed/reboot-required results trigger the restart path, failed verification prevents installer invocation, and the encrypted saved credential remains byte-for-byte unchanged.
- Shared Android policy tests passed for initial baseline, feed disappearance/reappearance, reload from persisted history, read/undated items and bounded-history pruning. Both signed Android builds, unit tests and release lint passed (139 Gradle tasks; existing warnings retained).
- Both Windows Release EXEs/MSIs built and passed independent read-only MSI/PE validation. Hidden startup checks with isolated workspace profiles loaded the live owner and client login pages. No private account data was accessed by these checks.
- Stored-artifact worker validation passed: jobs `9b76a31f-7c2d-439c-ad5a-4a50fb9fcf2d`, `664dad38-9590-4793-b6a3-61cdb6b7c5f5`, `9cd063b2-949c-4381-86c2-db21b70fc867`, and `a44b0eca-5b07-4f99-a86d-a1b59c95856b`.
- Live prior-version discovery offered all four new releases; pinned publisher signatures and streamed download checksums were verified, current-version checks offered no duplicate update, and anonymous owner downloads remained gated.

This is build, policy/workflow, startup, API and artifact evidence. It is not a claim that an actual signed-in user has completed a future-version automatic-restart cycle or that OS notification delivery was measured on a physical Android device. Windows notification settings and Android background restrictions still apply. Browser/PWA content and the previous install-link removal are preserved; Mac native distribution remains deferred.

Structured evidence: [artifacts](update-behavior-artifacts.json), [publication/worker results](update-behavior-releases.json), [live discovery/download checks](update-behavior-live-checks.json), [native checks](update-behavior-native-checks.json).
