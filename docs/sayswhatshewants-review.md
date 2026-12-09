# SaysWhatSheWants pitch mockup

All routes below passed Chromium checks at **390, 768 and 1440 pixels**. The automated sweep checks image loads, local link destinations, JavaScript errors, robots metadata, page overflow and the required state transitions. Screenshots and the machine-readable report are generated under `artifacts/sayswhatshewants/` (ignored by Git).

| Route | Status |
| --- | --- |
| `/mockups/sayswhatshewants` | Passed — Start Here, proposal and both concepts |
| `/mockups/sayswhatshewants/a` | Passed — Gold Hour home |
| `/mockups/sayswhatshewants/a/services` | Passed — service links and native FAQ disclosure |
| `/mockups/sayswhatshewants/a/about` | Passed |
| `/mockups/sayswhatshewants/a/book` | Passed — selections, summary, booked state, reset |
| `/mockups/sayswhatshewants/a/workshops` | Passed — request and thank-you; no submission or storage |
| `/mockups/sayswhatshewants/a/app` | Passed — Home, Book, Booked, Video, Messages, Forms, Billing, Profile |
| `/mockups/sayswhatshewants/a/app/overview` | Passed — three-phone board |
| `/mockups/sayswhatshewants/a/admin` | Passed — all seven sections and dashboard shortcuts |
| `/mockups/sayswhatshewants/b` | Passed — Say It Plain home |
| `/mockups/sayswhatshewants/b/services` | Passed — service links and native FAQ disclosure |
| `/mockups/sayswhatshewants/b/about` | Passed |
| `/mockups/sayswhatshewants/b/book` | Passed — selections, summary, booked state, reset |
| `/mockups/sayswhatshewants/b/workshops` | Passed — request and thank-you; no submission or storage |
| `/mockups/sayswhatshewants/b/app` | Passed — Home, Book, Booked, Video, Messages, Forms, Billing, Profile |
| `/mockups/sayswhatshewants/b/app/overview` | Passed — three-phone board |
| `/mockups/sayswhatshewants/b/admin` | Passed — all seven sections and dashboard shortcuts |
| `/mockups/sayswhatshewants/proposal` | Passed — all six prices, terms gating, arrow keys, empty checkout links |

Admin sections support `?view=dashboard`, `calendar`, `clients`, `messages`, `email`, `billing` and `forms`, including reload and browser back/forward. State elsewhere lasts only for the current page visit. The mockup makes no submission or persistence requests.

## Payment links

Paste the six Stripe Payment Links into **`public/mockups/sayswhatshewants/payments.js`**:

| Entry | Package | Deposit | Full payment | Monthly plan |
| --- | --- | --- | --- | --- |
| `full.deposit` / `full.total` | Say It All | $850 | $1,700 | $150 |
| `main.deposit` / `main.total` | Say It Online | $600 | $1,200 | $100 |
| `side.deposit` / `side.total` | Say It on the Go | $400 | $800 | $100 |

All links are empty initially. The pay control is disabled until terms are checked. Empty links display “Checkout link coming from C.L. Text him to lock in your choice.” and never navigate. Payment Links must be configured separately with the intended Stripe products and billing behavior; changing the display does not configure Stripe.

## Design fidelity and implementation

The supplied layouts, text, colors, sample records and typography are retained. All fonts are self-hosted with their supplied licenses; four mapped portraits are optimized JPEGs, no wider than 1600 pixels. The proposal retains its own supplied `char.jpg` portrait; social previews use `char-hero.jpg`.

Intentional departures from fixed artboards:

- The three-phone overview boards wrap on narrower screens instead of overflowing.
- The app prototypes are centered in a 390×844 frame on desktop and fill the viewport on phones. A desktop back-to-overview link is added.
- Website menus remain accessible on phones. The source hid Option A’s navigation on several subpages.
- The admin sidebar becomes a wrapping menu, session rows wrap, and wide tables/calendar scroll within their containers on phones.
- The proposal has a back-to-overview link, checkout gating and a separate payment configuration. Its empty-checkout message appears on the pay control as requested.

Pixel-for-pixel identity across every state is not asserted: source artboards have fixed board dimensions, while the delivered pages meet the requested responsive layouts. Chromium screenshot review and functional checks were performed; physical iOS/Android device checks were not performed.

The implementation follows Hoops’ static hub and clean Next.js rewrite conventions. The proposal is served as standalone HTML because its provided source already uses ordinary HTML/CSS/JavaScript and requires no backend. No API, contract storage, or live checkout integration from the Hoops proposal was copied.

## Rebuilding and verification

Sources are extracted individually into `.tmp/sayswhatshewants-sources/`; see `docs/sayswhatshewants-source-inventory.md`. The build-time converter removes template loops/conditions and compiles bindings into ordinary DOM creation and explicit state functions. No `.dc.html`, template syntax, React export bundle or DCLogic runtime ships. Input ZIPs are deliberately excluded from this change.

Recompile with `node scripts/build-sayswhatshewants.mjs`. Fonts already copied are reused; remove the relevant generated font folder if replacing a font export.

Browser verification: install Playwright in your tooling environment, start the app, then run `node scripts/sayswhatshewants-browser.mjs http://localhost:3000`. Set `PLAYWRIGHT_MODULE` to a Playwright module URL if it is installed outside this project. This task used an existing local Playwright installation without changing project dependencies.

The mockups directory remains behind its existing access gate and now includes a Char Curry card. All 18 pages have `noindex, nofollow`; Start Here and proposal include Open Graph and Twitter metadata.

The PR is intended for review without merging. The production URL becomes available when this branch is deployed through the existing deployment process; a local passing route does not establish that production is deployed.
