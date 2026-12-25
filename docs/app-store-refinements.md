# Owner download access, client previews and navigation contrast

December 23, 2026. These follow-up changes were requested by the owner after the first mobile release.

## Owner download code

The owner APK download is gated at `/apps/cel3-console/download`. The requested code is stored only in the server-side production variable `OWNER_CONSOLE_DOWNLOAD_CODE`; it is absent from client bundles, release notes and APKs. Successful verification issues an HttpOnly, Secure, SameSite=Lax, app-scoped grant valid for 15 minutes. The endpoint rejects cross-origin submissions and limits attempts to five per IP per 15-minute bucket.

All published owner release download URLs check the grant. The public APK copy was removed; the old static URL and authenticated Backoffice download links route through the gate. Client downloads stay public. The previous deployment permalink was checked and redirects to Vercel SSO; no deployment history or unrelated project access settings were changed.

Owner Console **1.3.1 / code 6**, release `90718c9f-b70b-4a9a-b84b-386c83be3729`, adds the existing encrypted owner-device credential to official SDK discovery/download requests. Only a verified owner credential permits installed-app updates; client, revoked and fabricated credentials do not. Internal Hub channels still require their normal Hub authority. The package and permanent Android signer are unchanged.

**One-time handoff:** version 1.3.0 does not attach its device credential to updater requests. Install 1.3.1 over it once through the code-protected store page before using future in-app updates. Keep the app installed to preserve sign-in and data. No code was embedded in the native app to avoid the gate.

Evidence: [owner release, independent validation and live authorization checks](owner-console-download-gate.json). The release remains beta because no phone/emulator was connected for actual installation or notification acceptance.

## Client screenshot gallery

Both the Android and PWA client listings now show dashboard, projects and invoices previews using the existing Project Bounce gallery component. The actual portal React components were rendered with synthetic fixtures only. No client accounts, invoices, messages, files or other records were read to create these images. Each image is marked as a sample-data preview.

Screenshots were reserved, uploaded and finalized through the official App Hub media API and its private Blob token flow. The PWA listing references the same authorized public client media. Existing gallery enlargement, keyboard navigation and Escape behavior are retained.

Evidence: [capture provenance, media URLs and phone/desktop browser checks](client-portal-gallery.json).

## Logo and navigation colors

The final fix retains the original navigation structure, spacing, responsive breakpoints and link destinations. Changes are limited to shared header/logo styles: readable foreground and accent colors for both themes, an opaque contrasting header surface, corresponding mobile menu colors, and full-opacity logo lettering. The App Hub light theme updates the shared site header through scoped CSS; the main site also retains a contrasting header when content scrolls behind it. No main-site theme control or layout redesign was introduced.

Headless Chrome exercised dark → light → dark switching, open mobile menus, scrolling, and the shared main-site navigation at 390, 1024 and 1440 pixels. Automated header color-contrast checks passed in all 18 tested states. App Hub tests use the actual theme switch; main-site light colors were additionally exercised through the explicit CSS theme attribute. Browser checks are not a full accessibility certification.

Evidence: [theme and contrast checks](navigation-theme-checks.json).

Final production deployment `dpl_BRg4BWYvJ4zg5vK8wy15oga6YsfU` is ready. All 18 theme/contrast states passed again on the live site. Owner download denial, public client downloads and both client galleries were rechecked after deployment: [deployment evidence](app-store-refinements-deployment.json).

## Validation

- Owner Android release build, lint and navigation/update-policy unit tests passed; trusted independent Hub validation confirmed the stored artifact and original signer.
- Twenty-four access-code and Hub API tests passed, including expiry, tampering, revoked/wrong-device denial, rate limiting and CSRF checks.
- Actual HTTP/browser checks confirmed wrong-code rejection, direct-link denial, correct-code APK download and authenticated owner-device download.
- Authenticated code 5 → 6 discovery verified the established manifest pin and exact downloaded APK hash. This is protocol-level evidence; it does not imply the old version 5 app sends the new credential automatically.
- Three gallery images loaded and expanded correctly on both client listings at phone and desktop widths.
- Scoped ESLint and TypeScript checks passed. Production deployments preserve the previously deployed source and change only the requested files.
