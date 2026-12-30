# Approved website release — December 30, 2026

The owner approved production promotion after reviewing the navigation changes. The reviewed website branch and hover navigation are live at https://www.cel3interactive.com (existing canonical-host redirects remain in place).

- Deployment: `dpl_9b93N5ZfhjVPvzKtC77HBSG4NVxH`.
- Previous production / rollback target: `dpl_5fcPVPNkpy6At3pn8rwzo3b9sFqS`.
- Reviewed source: `425ac08` on `codex/software-intelligence-repositioning`, plus the release integration and regression tests in this commit.
- Source assembly preserved the exact current production manifest and overlaid the approved website files. Unrelated local billing, bookings, configuration, and mockup edits were excluded. No database migration, production data edit, billing change, or environment configuration change was made.
- Release integration imports the shared marketing stylesheet and preserves main-site navigation destinations when the header is displayed on the App Hub domain.

The production candidate was built with automatic custom-domain assignment disabled. Compilation, TypeScript, and page generation passed. Existing project automation verification access was reused without altering security settings. Production promotion occurred only after candidate browser checks passed.

Validation:

- Targeted ESLint and Git whitespace checks passed.
- Seven synthetic-data regression tests passed: deterministic records, filtered totals, profit reconciliation, grouping, date ranges, empty states, zero denominators, and CSV row counts for all six demos.
- Twenty-seven staged browser checks passed: homepage widths 390/768/1024/1440, hover submenu traversal and keyboard controls, five capability pages, industry and portfolio routes, existing builder/assessment/App Hub pages, six interactive demos, and four permanent aliases. Zero browser page errors.
- Post-promotion checks confirmed the correct deployment serves production, desktop/mobile navigation works, the executive demo loads, App Hub navigation leads to the main site, Hub contract remains 1.1.0, owner Android metadata remains version code 9, and anonymous protected owner downloads return 403 after canonical redirects. Zero browser page errors.
- Browser tests suppressed analytics and write requests; no real inquiries, payments, emails, or customer records were created.

See `strategic-release-browser-checks.json` and `strategic-release-live-checks.json` for the recorded results. Run `node --test scripts/strategic-intelligence.test.mjs` for data regressions.

This releases the reviewed website checkpoint. The broader brief's remaining project-builder adaptation, portfolio filtering/integration, expanded SEO/sitemap work, and complete accessibility acceptance are still outstanding; they are not represented as completed by this promotion. Native installation/upgrade acceptance was not repeated because native artifacts were not changed.

Rollback: promote the previous production deployment through the existing Vercel project (`prj_6zz2N4HC9KQlmvnDDGHpMB7CAjXv`) and verify both website and App Hub domains. No data rollback is required for this release.
