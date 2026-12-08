# Production activation — 2026-12-08

Activated after explicit production approval, followed by separate approval for the GitHub worker credential and repository deployment controls.

- Public catalog: https://cel3interactive.com/apps
- Backoffice: https://cel3interactive.com/admin/apps, using the existing login/PIN.
- API origin: https://cel3interactive.com/api/v1
- Existing Vercel project and PostgreSQL database reused. No DNS change or plan upgrade.
- Additive migration 023 applied after an encrypted, verified snapshot of all 34 existing public tables. All 25,104 captured rows restored into a separate local PostgreSQL engine with exact row checks, foreign-key revalidation and identity reset. See production-recovery-results.json. No live database was overwritten during the restore rehearsal.
- Dedicated private store: cel3-app-hub-production-private. Authenticated write/read passed; anonymous access returned 403. The uniquely named probe object was removed.
- Separate production Ed25519 identity generated and configured only on the production web environment. Public SDK pins: production-manifest-public-key.json. No staging key or test keystore was reused.
- Existing owner login/PIN, configured overview, private registry, anonymous listing denial and worker-only authorization verified. The worker cannot read the registry; no validation jobs or releases exist in production.
- GitHub environment app-hub-validation is restricted to main and requires celewis23's review. Its 30-day worker-only secret is encrypted at GitHub. No unattended worker or recurring schedule was enabled. Renew/revoke the credential before its expiry; application-specific publisher/approver credentials should be issued only when an actual application is onboarded.
- Hosted web/Android/unit/container checks passed: https://github.com/celewis23/cel3-interactive/actions/runs/48000325211. The real signed test APK used only CI's ephemeral signer; it was not uploaded or published in production.

Project Bounce is the only production listing and remains internal/draft, without a package identity, certificate or APK. No sample application or Android production release was published. Actual Bounce source/signing inputs remain required in its separate project. Android device testing stays deferred as requested.

Private backup, decryption key and new signing/worker credentials are stored locally under the Git-ignored .app-hub-production directory and in their approved hosting secret stores. Make a secure off-machine backup and keep its decryption key separately. Do not share or commit that directory. The logical recovery rehearsal does not establish provider-managed disaster recovery.

The production browser pass exposed contrast problems in the backoffice light theme; scoped App Hub CSS corrects them, including the API example background. Final live checks passed all 32 console tab/theme/viewport combinations, plus storefront dark/light checks at desktop/mobile widths, with zero tested WCAG axe violations inside App Hub. See production-live-results.json. Staging's 20 browser checks also passed. Automated scans are not a full accessibility certification.

The activation utility requires explicit --apply and refuses to regenerate an established signing identity when its local secret is missing or differs from the published pin. Its refusal paths were tested in an isolated fixture with no production credentials or network operations. Securely restore existing signing material before any future configuration repair; do not silently rotate SDK trust pins.

Remaining external acceptance: actual Bounce integration inputs, intentionally deferred device installation/data preservation, provider-managed recovery rehearsal and capacity qualification for the largest intended APK. The live bounded sample test covers three concurrent 4.7 MB downloads with a delayed reader, not the 512 MB upload ceiling. Keep the first real release internal until its own actual package, signer, validation and intended-size delivery checks pass.
