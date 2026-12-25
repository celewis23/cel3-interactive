# Version/install record

See [validation results](validation-results.md) for actual package, discovery and synchronization checks.

Skill1.0.0; API1.0.0/client v1; source SDK without published version. Last verification2026-12-08, observed HEAD202de7f6c7417c8095554895bb3f54125c951a3b plus working tree. Recheck deployed contract/current source each use.

Master: CEL3 Interactive `.agents/skills/cel3-app-hub`. Current Codex skill catalog/skill-creator supports user `$CODEX_HOME/skills`, fallback `~/.codex/skills`; repository `.agents/skills` also discovers skills. Run scripts/sync-skill.ps1 to copy this named skill only, -DestinationRoot for isolated test. It refuses another skill identity and never deletes unrelated skills. Reload Codex if current session has not refreshed discovery.

For changes update focused refs/templates and metadata version, note compatibility/date/changelog, run quick_validate.py and validate-package.ps1, test actual integration behavior then sync. Initial changelog: official Android source SDK workflow, verified API/auth/worker boundaries, data/signing/notification safeguards, installation helper/report template.

1.1.0 (2026-12-09): Android/browser association, per-listing manifests, conservative versionName-to-versionCode resolution, unknown fallbacks and browser/device acceptance checks. API contract unchanged.

1.2.0 (2026-12-24): First-party Windows x64 C# hosts/MSI installers, Windows worker claims and read-only package validation, signed update schema 2 with OS compatibility and explicit unsigned/Authenticode status. Android schema 1 remains compatible. Mac is deferred. Native device acceptance remains a separate test.
