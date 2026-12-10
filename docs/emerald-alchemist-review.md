# The Emerald Alchemist

Prepared for Extasis Bouton on December 10, 2026.

Requested address: https://www.cel3interactive.com/mockups/emerald-alchemist

## Implementation

The eight supplied ZIP exports under `public/mockups/emeraldalchemist` are the visual sources. The hosted client folder is `public/mockups/emerald-alchemist/start-here`, with each direction's website, app and admin beneath it. Both supplied founder portraits are optimized as WebP in `start-here/images` and appear in the two website About sections, both client voice reply headers and the Modern Emerald admin profile. Clean URLs use the existing static HTML rewrite pattern. The client is included in the existing gated mockups directory; individual previews remain public and carry noindex headers.

The packaged React export runtimes supply the calendar, chips, app tabs, booking confirmations, record toggles, admin format filters and availability switches. The shared preview adapter adds demo checkout confirmation, Zoom preview, reply controls, client search, account dialogs and navigation. No demo screen calls Stripe or microphone APIs. No actual voice recordings were supplied, so the voice players show demo playback state without recorded audio.

The proposal follows Magdalena's existing server-side Stripe and Sanity pipeline handling, including bounded same-origin request parsing, deterministic purchase identity, explicit agreement, receipt email, verified payment confirmation and idempotent fulfillment. Prices are pinned on the server: $1,200 full or $600 deposit with $600 balance. Checkout creates only a one-time payment; the balance requires a later invoice, and the $50 monthly care plan is arranged separately at launch. The existing Stripe webhook handles this proposal alongside Magdalena's. Question submissions create the existing pipeline contact and activity records.

## Verification

Local Chromium: each route returns 200, mounts without runtime errors and has no horizontal page overflow at all four widths below. Wide admin and proposal tables scroll inside their own containers.

| Route suffix after `/mockups/emerald-alchemist` | 1440 | 768 | 390 | 375 |
| --- | --- | --- | --- | --- |
| Start Here | PASS | PASS | PASS | PASS |
| `/a/website` | PASS | PASS | PASS | PASS |
| `/a/app` | PASS | PASS | PASS | PASS |
| `/a/admin` | PASS | PASS | PASS | PASS |
| `/b/website` | PASS | PASS | PASS | PASS |
| `/b/app` | PASS | PASS | PASS | PASS |
| `/b/admin` | PASS | PASS | PASS | PASS |
| `/proposal` | PASS | PASS | PASS | PASS |

Interaction checks pass for both website bookings, format/date/time controls, B's January week navigation, both app booking confirmations and recording toggles, admin availability switches, format filtering and client search, and full/split proposal and question submissions. Browser form checks intercept network writes; no real charge or sample question was submitted.

`npm run test:mockups:emerald` covers server-pinned full/split pricing, tampered amounts, consent/contact validation, paid-session verification, deterministic fulfillment, question pipeline writes and local asset references. Existing directory-access regression tests also pass.

To rerun the browser suite, start Next.js and run `node scripts/emerald-browser.cjs http://localhost:3005`. Set `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_CHROMIUM` if the browser tooling is installed outside this repository.

Production deployment `dpl_5gYubZgWnkr8rX46fX8hCz5ZuUD5` built commit `4c680e0` successfully, including TypeScript and all 244 static pages. The full browser matrix and all 12 interaction checks then passed on the live domain. Invalid requests to all three deployed proposal endpoints return 400, and the mockups directory remains protected.

Live: https://www.cel3interactive.com/mockups/emerald-alchemist (the site's existing redirect leads to the apex domain).

Deployment: https://cel3-interactive-mxv5ez463-cls-projects-d55444a4.vercel.app/mockups/emerald-alchemist

Release branch: `mockups/emerald-alchemist`, based on current production commit `4ac002b` to preserve newer App Hub changes. It is pushed separately from the original working branch. The original uncommitted files were left in place. Production was deployed directly from this release branch; it has not been merged into `main`.

