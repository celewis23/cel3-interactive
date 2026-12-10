# Michael Millions — Doing Just Fine

Client pitch mockup, following the existing static export + Next.js rewrite pattern used by Hoops, SaysWhatSheWants, Magdalena’s Botanica and Emerald Alchemist.

## Routes checked in Chromium

| Route | 1440 | 768 | 390 |
| --- | --- | --- | --- |
| `/mockups/michaelmillions` | Pass | Pass | Pass |
| `/mockups/michaelmillions/a/website` | Pass | Pass | Pass |
| `/mockups/michaelmillions/b/website` | Pass | Pass | Pass |
| `/mockups/michaelmillions/proposal` | Pass | Pass | Pass |

No horizontal overflow, broken images, design runtime errors or page errors in this matrix. `?view=mobile` opens the same responsive website in a 390px iframe on desktop. All album data is shared through the JSDoc-typed `start-here/data.js`; supplied listening URLs were preserved when the project name changed.

## Interactive checks

Both directions: full album has 12 tracks; track and platform selection; platform retained across parts; YouTube falls back to YouTube Music for full album; tee size; cart count; RSVP; email signup success; demo checkout dialog. Merch and signup are demo state only.

Proposal: full and split submissions intercepted in Chromium; question submission intercepted; verified deposit confirmation checked with a mocked paid session; four server payment validation tests pass. No real payment was made and no production lead was submitted during QA.

## Payment integration

The server creates a one-time Stripe Checkout session using CEL3’s existing Stripe client, request validation, activity logging, Sanity booking persistence and idempotency pattern. Full = 120000 cents ($1,200). Split = 60000 cents ($600) now, with 60000 cents recorded as an invoiced balance. No recurring price, subscription, automatic balance charge, or saved payment for a future charge. Direction and plan are metadata. The existing Stripe webhook dispatches to an idempotent fulfillment handler that creates a won pipeline contact and records the paid amount and balance. Monthly care is described at $35/month from launch and arranged separately.

Question submissions use the existing validated request and pipeline contact/activity pattern. Payment confirmation requires a paid session with the correct project, exact amount, USD currency and payment mode.

## Re-run

- `node --test scripts/michaelmillions-proposal.test.mjs`
- `PLAYWRIGHT_MODULE` and optional `PLAYWRIGHT_CHROMIUM` configure the existing external Playwright installation for `scripts/michaelmillions-browser.cjs` and `scripts/michaelmillions-interactions.cjs`.
- `MOCKUP_BASE` selects the preview origin (default `http://localhost:3005`).

Vercel authentication completed. The release is staged from the currently deployed commit d3667442c188215de3b9fbbfbc6cded5953ed25a plus this mockup, so unrelated workspace changes are excluded. Live payment/webhook delivery has not been exercised.

TypeScript typecheck and targeted ESLint pass. The existing admin bookings page needed its searchParams type narrowed to the promise required by installed Next.js. Repository-wide ESLint reports 111 existing errors and 48 warnings outside this mockup. The default Turbopack production build remained in compilation and was stopped; The Webpack fallback fails on the existing node:crypto client import through lib/documents/store.mjs → lib/sanityServer.ts → lib/admin/permissions.ts → components/admin/staff/RoleEditor.tsx. Production uses the default Turbopack build.

## Production build

Vercel production build passed using Next.js 16.5.1 Turbopack: compilation 5.5s, TypeScript 26.5s, 244 static pages generated. Deployment `dpl_EJNKgXuCFuKax4fre5ynsX5SWZNr`, URL `https://cel3-interactive-t9tne7p48-cls-projects-d55444a4.vercel.app`. Built from the previous production source plus only the mockup integration. Existing mockup directory and choice-handler tests plus payment tests: 20/20 pass.

## Release verification and promotion

The built Vercel release passed all 12 route/width checks with no overflow, broken images or page errors. Both designs passed playlist/platform/fallback, size/cart, RSVP, signup and demo checkout checks. Full/split proposal and question submissions were intercepted, and the verified deposit confirmation passed with a mocked paid session. No real payment or production lead was created.

User explicitly approved production promotion. Deployment dpl_EJNKgXuCFuKax4fre5ynsX5SWZNr was promoted successfully to https://www.cel3interactive.com. All 12 route/width checks and the interaction checks passed again on the public live domain. The homepage and existing Emerald Alchemist mockup still return HTTP 200. The Michael Millions routes retain the noindex header. Proposal submissions remained intercepted during QA; no real charge or lead was created.

## EP correction — December 10, 2026

The current site promotes three distinct EPs, not a single album or a renamed Find Your Way. Both directions now offer Side A EP, Side B EP and Keep Dealing EP tabs, each numbered 01–04. The unrelated Full album tab and Find Your Way links were removed. Hero and release-card buttons open the correct EP, including the whole Keep Dealing playlist rather than its title track.

Track titles and ordering were verified directly on YouTube Music, with Apple Music and Tidal corroboration. Spotify album titles were verified through Spotify oEmbed; all three Apple Music, Tidal and EVEN release pages were checked. EVEN’s published Keep Dealing URL really contains `michael-millons`; retain that working slug.

Canonical YouTube Music sources:
- Side A: https://music.youtube.com/playlist?list=OLAK5uy_nQy4gVq7Yp-SZxzD9S2ToR1yp0_9DtOkI
- Side B: https://music.youtube.com/playlist?list=OLAK5uy_l82TSNxaZzA09f1Rn11vLdDQK87EjLnSc
- Keep Dealing: https://music.youtube.com/playlist?list=OLAK5uy_kGpgaS3T6WGblv5l5VngYPNiuiDvBwntY

Side A: The Revelation; ...Of a Wise Man; Belongs To The World; Whateva's Better.
Side B: These Days; Climbing Out Of A Diamond; Stormy Monday Blues; Untitled #7.
Keep Dealing: Devils Pie II; Keep Dealing; Don't Get Shot; Untitled #8.

All 12 route/width checks passed after the correction. Both designs passed track selection, all three YouTube Music targets, platform retention, cart, size, RSVP, signup and demo checkout checks. Proposal UI regressions passed with payment and question requests intercepted. Seven focused release/payment tests and changed-file ESLint passed. Pricing and payment behavior are unchanged.

## Responsive refinement — December 10, 2026

Both directions now use viewport-height phone heroes, smaller mobile display type, full-width primary actions and a collapsible accessible artist menu. The preview navigation has compact phone labels while retaining full accessible direction names. Mobile menus close after choosing a section and on Escape, returning keyboard focus to the menu button.

Large desktop listening artwork is replaced by compact release thumbnails on phones/tablets. Direction A retains horizontally scrolling EP tabs and readable selected-track badges; Direction B uses two-column track cards and release tabs. Long titles wrap. The EP panels, photo story, credits, merch, shows, email signup and booking form use smaller or stacked mobile layouts. Desktop presentation is retained.

The responsive browser check covers all four routes at 320, 360, 390, 430, 768, 1024 and 1440 pixels (28 checks), asserting no horizontal page overflow or page errors. It exercises mobile menu opening/closing and long track selection, and bounds the distance to the player action. Phone hero and listening screenshots were reviewed. Existing interaction checks and seven release/payment tests also pass, as does targeted ESLint. Re-run with `scripts/michaelmillions-responsive.cjs` using the same Playwright/MOCKUP_BASE settings as the other browser checks.

## Pricing update — December 10, 2026

Build price reduced to $1,200. Split payment is $600 today and $600 invoiced at completion, never automatically charged. Care remains $35/month from launch. Standard-rate itemization remains $6,480 and the build discount is now $5,280. Hub, proposal, review summary, checkout pricing, confirmation and pipeline payment notes use the revised amounts. Checkout fingerprints include the pricing revision to prevent old purchase-attempt IDs from reusing an earlier-price Stripe session.


## Admin console and care plan update

Added supplied desktop and phone admin previews with shared EP and merch data, sample-only shipping/email/publish controls, responsive navigation and links from the hub and proposal. Added 16 hours / $1,920 for the owner console to the itemization: 70 hours / $8,400 standard value, $7,200 discount, $1,200 offered build price. Merch scope now lists eight apparel designs plus LP and print. Monthly care is now $50/month from launch ($49/month below the $99 standard rate), arranged separately. The payment summary and fulfillment notes use $50. Full payment remains $1,200; deposit and completion balance remain $600 each. No recurring checkout charge is created.


## On-page music previews

Both directions now use official Spotify embeds for track previews. The twelve Spotify track URIs were matched to the ordered tracklists from the three official Spotify album embeds. Clicking a track or Play selected preview loads its URI; selecting another EP pauses existing playback without starting the next EP. A single player is reused. The script loads only after a playback request. Spotify playback events drive the status; the static progress and fake now-playing indicator were removed. Streaming-service links remain available if an embed cannot load. YouTube embeds were tested and returned unavailable for these playlists, so the deployed player uses Spotify. Real Spotify playback was observed for each EP in both directions. The deterministic music browser check verifies all twelve track selections, EP switching, a single player, 320/390/1440 layouts and the network-failure fallback. Full-length custom audio playback needs artist-supplied audio assets.
