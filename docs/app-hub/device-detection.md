# App Hub device detection — 2026-12-09

Project Bounce 4.1.2 / versionCode 9 adds Android asset statements for https://apps.cel3interactive.com, https://cel3interactive.com and https://www.cel3interactive.com. Package com.projectbounce.app and permanent certificate c81212ddb074d7737c21ec27e207be83662e2fa62467bb286f0e3e3a25115a00 are unchanged. No product storage or migration code changed.

Hub listings use a per-application manifest and a client-side installed-related-app check. An unambiguous known older version shows Update available; current versions show Up to date. Unknown/unsupported/error/missing versions retain Download APK with instructions to check Software Updates inside the app. Server mapping excludes version names reused across distinct codes in any channel or status and exposes only public release names. Browser status is advisory, not signature verification.

Validation: Android assembleRelease, lintRelease, official SDK direct unit tests, APK v2/v3 signature verification and compiled manifest metadata passed. Independent Hub validation job 5ecf4cfc-394f-4336-9df5-b926216f05be passed for stable candidate 7704aef4-bffa-4c44-b30e-f4b548c1302b. APK SHA-256: 51361ea7fb411bbc9c6df7cab30478f1d417223fadf107e40b1329560b69e0ff.

Local Chrome/Playwright checks with mocked browser API passed unsupported, empty, rejected, current, unknown historic version, missing version, unknown version and wrong package states, plus exactly one per-app manifest declaring the real package. Numeric resolver checks passed older/current/newer/missing/unknown/ambiguous states. Browser mocks do not establish real Android detection. Actual Chrome Android detection, installation and data preservation need device acceptance after installing this association-bearing release once.

Skill 1.1.0 adds references/device-detection.md, validated with package validation and skill-creator quick_validate.py. Master, Android repository and user-installed skill copies synchronized.

Official browser setup and limitations: https://developer.chrome.com/docs/capabilities/get-installed-related-apps .
