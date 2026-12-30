# CEL3 software, intelligence, and automation repositioning

Status: implementation plan for local review. Strategic website work must not be deployed to production before owner review and approval. The separately authorized portal-navigation/App Hub release is tracked independently.

## Existing system audit

- Next.js 16.5.1 App Router, React 19, TypeScript, Tailwind 4, Framer Motion, Geist typography, reusable Container/Section components, and existing responsive dark/light navigation styles.
- Public marketing routes compose `Hero`, lead-generation sections, capability sections, work previews, process, and the existing `#fit` lead form. The current hero starts with “Your website is only the front door,” and the footer starts with websites. Both keep the company anchored to website work despite existing custom applications and operations features.
- Capability pages already exist for operations platforms, web applications, dashboards, interactive experiences, AI systems, and service-business portals. Preserve indexed URLs with permanent aliases when replacing overlapping pages; retain specialist portal content.
- `lib/workCatalog.ts`, `lib/workCaseStudies.ts`, `lib/workFallbacks.ts`, public project assets, and CMS work queries supply existing project evidence. Keep CMS content and slugs. Label internal products, client work, and concepts; do not convert documented capabilities into unsupported outcome metrics or production claims.
- Compatibility modules named `sanityServer`/`sanityWriteClient` use the PostgreSQL document store. Public work content can be read through existing queries; no production schema or content migrations are needed for this project.
- Build Your Platform uses a feature catalog, typed contact input, server validation, existing package recommendations, proposal PDF generation, pipeline contact synchronization, and email delivery. Retain the endpoint and old request compatibility. Add project classification and structured requirements without changing pricing or requiring a new payment.
- Discovery assessment, booking, Stripe checkout/webhooks, Gmail/Resend, and existing inquiry workflows are already integrated. Preserve their contracts, fee amounts, booking paths, and success URLs. Development tests must mock external delivery, payments, and customer writes.
- Analytics uses existing GA4 plus a first-party collector, skips authenticated routes, and supports the `c3_ignore` preference. New conversion events must honor that setting and privacy signals and use an explicit non-sensitive parameter allowlist.
- Existing navigation/footer use a shared link catalog. Keep App Hub, the builder, assessment, work, and existing client URLs reachable. Existing SEO uses the www canonical origin; preserve that established canonical host while adding complete route metadata and sitemap coverage.
- Native owner/client hosts and authenticated portals are a separate product surface. The strategic repositioning must not alter their authentication, notes, native updates, or private data.
- Existing unrelated worktree changes in billing, bookings, configuration, and mockups are outside this implementation and must not be overwritten or included in its commits.

## Implementation phases

1. Establish a typed practice-area catalog and shared positioning. Evolve homepage copy and sequence, retain brand components, add an accessible capabilities navigation, and preserve free inquiry/discovery paths. Build an interactive connected-business architecture diagram with reduced-motion support.
2. Implement five distinct capability pages with relevant problems, capability groups, use cases, integrations, outcomes, delivery approach, project links, and unique SEO. Make Business Intelligence the flagship. Add permanent aliases from the four overlapping historical service routes.
3. Add industry solutions and truthful solution-type/classification metadata around existing work. Reuse verified images and retain all case-study URLs and CMS descriptions. Do not fabricate clients, certifications, testimonials, or performance numbers.
4. Build `/intelligence-lab` with six self-contained synthetic-data demonstrations: executive, restaurant, retail/e-commerce, service business, marketing, and manufacturing/operations. Share data aggregation, KPI/chart/table/filter primitives, date selection, search/sort, drill-down, metric definitions, reset, and isolated simulated actions. Financial totals and ratios must derive from the same filtered records.
5. Add the twelve requested project types to the existing platform builder. Collect context-specific requirements with progressive disclosure and a reviewable summary. Preserve old submissions and proposal/payment contracts; validate new fields on the server and never send confidential requirements to analytics.
6. Complete canonical/OG/social metadata, structured data, sitemap/internal links, consent-aware conversion instrumentation, accessible keyboard/mobile flows, reduced-motion handling, responsive screenshots, type/lint/build checks, and appropriate payment/intake/booking regression tests.

## Route map

New: `/business-intelligence`, `/ai-intelligent-automation`, `/custom-software-development`, `/web-interactive-experiences`, `/industries`, industry detail pages, `/intelligence-lab`, and demo detail routes where appropriate.

Enhanced: `/`, `/business-consoles-operations-platforms`, `/work`, `/work/[slug]`, `/build-your-platform`, shared navigation/footer, root metadata, and `/sitemap.xml`.

Permanent aliases: `/custom-data-dashboards` → `/business-intelligence`; `/custom-web-applications` → `/custom-software-development`; `/ai-enhanced-systems` → `/ai-intelligent-automation`; `/interactive-digital-experiences` → `/web-interactive-experiences`.

Unchanged contracts: `/assessment`, assessment payment/success, booking and inquiry endpoints, client/admin authentication, existing project URLs, App Hub release APIs, and billing settings.

## Verification and review deliverables

- Deterministic synthetic-data reconciliation and empty/invalid-range tests; filter/search/sort/drill-down/reset and keyboard interaction browser checks.
- Intake validation and backward compatibility tests with stubbed contacts/PDF/email/payment dependencies; preserve pricing tests.
- Unique route metadata, canonical/redirect/sitemap coverage, privacy-safe event payload tests, and no-real-customer-data checks.
- Desktop/tablet/mobile screenshots of homepage, capabilities, industries/work, Intelligence Lab, and the adapted builder; verify reduced motion and no horizontal overflow.
- Maintainable content/demo/intake documentation, completed-file and route inventory, QA results, limitations, and deployment/rollback instructions.
- Produce a concrete local review build. Production deployment, production database changes, billing changes, and live configuration changes require the owner's later approval for this strategic work.

## Review checkpoint — December 30, 2026

This branch is a work-in-progress checkpoint requested by the owner, not a production-ready release. It includes the homepage and capability content, industry routes, synthetic Intelligence Lab dashboards, shared marketing components, navigation, and project evidence data.

Outstanding: project builder adaptation, portfolio integration, root layout/style integration, sitemap and analytics integration, numerical regression tests, build verification, and responsive/accessibility browser acceptance. Existing pricing and submission contracts have not been changed. Production deployment remains subject to owner review and approval.

## Production promotion — December 30, 2026

The owner subsequently approved the reviewed website checkpoint for production. It was deployed and verified as recorded in `strategic-production-release.md`. This supersedes the prior deployment hold for the reviewed checkpoint only; remaining implementation work listed above is still pending.
