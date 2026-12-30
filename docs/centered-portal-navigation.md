# Centered client navigation and App Hub refresh

The client portal header now reserves balanced space for the CEL3 brand and account controls, centering its navigation on wider displays. Links remain on one line. Narrower headers and mobile navigation scroll inside their own containers, keeping the first and last links accessible without widening the page. Light/dark styling and the account menu remain available.

Published stable App Hub releases:

| App | Version | Code | Release ID |
| --- | --- | --- | --- |
| Android owner console | 1.3.4 | 9 | `c72157ab-455c-491e-9abc-080a187a3ecb` |
| Android client portal | 1.0.3 | 4 | `e55ac6d1-a365-48cd-8b32-4f17ad18569b` |
| Windows owner console | 1.0.3 | 4 | `c6466fab-0cf1-495b-84b0-a067f3340bc2` |
| Windows client portal | 1.0.3 | 4 | `0483500f-c3f2-4470-9a0f-f6cded62c1d5` |

These are maintenance package refreshes. Portal/backoffice content continues to load from the shared website. Existing package IDs, Android signing certificate, Windows UpgradeCodes, publisher trust pin, profile paths, sign-in restoration, notification history, and update-restart behavior are retained. Windows packages retain the previously disclosed unsigned-beta Authenticode status. Apple devices continue to use PWA; no native Mac/iOS package was added. PWA updates remain manual through the existing App Hub/open-and-refresh flow.

The initial production deployment was from main revision `4b3c3683ae5b756ff1bbf74ee43841058d11fe56`, whose Hub contract was 1.0.0 and lacked previously published Windows/native-session support. The navigation deployment preserved 231 production-side additions and restored the current, previously verified Hub source from the complete deployment snapshot. The resulting contract is 1.1.0. No production database migrations, signing identity changes, billing changes, or customer-data changes were required.

Verification:

- Android signed builds, unit tests, and release lint passed: 139 Gradle tasks, 49 executed and 90 up-to-date. The offline dependency cache avoided external resolution failures.
- Both Windows EXEs/MSIs built with the existing cached dependencies. Native regression tests passed in a fresh isolated profile: protected credential persistence/sign-out, trusted origin checks, signature/scope/version/expiry checks, checksum rejection, alert baseline/replay suppression, account separation, once-per-release alerts, restart ordering, cancellation/failure recovery, and unchanged encrypted sign-in.
- Local APK/MSI inspection verified each actual version, package ID, hash, certificate/unsigned status, Windows payload, and UpgradeCode. The official upload pipeline used temporary scoped publisher credentials, revoked after use. Independent stored-artifact validation passed before approval/publication/stable promotion.
- Thirty Hub/session/download security tests passed.
- Browser layout checks passed at 390, 768, 1024, 1280, 1440, and 1920 pixels in dark and light themes. All eleven links remain on one row and reachable, account menu keyboard controls work, and there is no horizontal page overflow. At 1440 and 1920 pixels, the navigation center is within one pixel of the viewport center. The harness uses the real PortalShell with unrelated floating/native widgets stubbed; it does not establish device installation.
- Live older-version discovery offers all four releases. The pinned publisher signatures and streamed artifact sizes/SHA-256 match the local builds. Current-version discovery offers no duplicate update; owner downloads remain code-gated; public listing pages show the new versions.

Limitations: no physical Android installation or signed-in Windows upgrade was performed, and actual OS notification delivery is not claimed. No installed user profile was opened, cleared, or upgraded during testing. A reused native test profile initially produced a file access error; the full suite passed in a new isolated test output/profile directory.

Evidence: `centered-navigation-artifacts.json`, `centered-navigation-releases.json`, and `centered-navigation-live-checks.json`. The separate strategic repositioning brief is not part of this production release and remains subject to owner review and approval.
