# Changelog

## Staging acceptance and hardening — 2026-12-08

- Activated isolated staging and verified real sample upload, validation, publication, signed discovery, download and withdrawal.
- Fixed staging theme and low-contrast audit text discovered by desktop/mobile Chrome checks.
- Remediated the dependency audit to zero findings, including maintained SheetJS, sharp, Anthropic SDK and aligned Tiptap packages. Full TypeScript checking and 71 selected regression tests passed.
- Added encrypted staging recovery rehearsal and bounded concurrent/slow-reader download checks.
- Added disposable non-root, network-disabled, read-only APK parsing and a CI exercise. Hosted execution remains subject to successful CI and protected environment configuration.
- Device installation remains deferred at the user's request; Project Bounce source/signing identity and production activation remain separate acceptance requirements.

## Initial implementation — 2026-12-07

- Added integrated App Hub registry, console/storefront, relational migration, scoped authorization and audit history.
- Added private direct uploads, isolated APK validation jobs, publication/withdrawal, channel promotion and signed update discovery.
- Added Android direct/Play SDK variants, sample, release workflow definitions, OpenAPI and onboarding/security/deployment documentation.
- Production activation, real Project Bounce integration and device installation testing remain pending.
