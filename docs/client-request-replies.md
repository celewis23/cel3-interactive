# Client request replies

Clients can use **Reply** on a team note or write directly in **Reply to CEL3 team** in their request details. Both the client portal and owner console display client replies, team notes, and the referenced note. Legacy notes remain visible. Open request lists refresh every 20 seconds and on window focus without clearing drafts.

The reply endpoint authenticates the portal session, verifies an active account and request ownership, requires a same-origin JSON POST, and accepts up to 5,000 characters. Authors are assigned by the server. Revision guards preserve concurrent notes and recheck ownership after conflicts. Reply IDs make network retries idempotent. Client replies cannot change request status or other request fields.

New client replies produce push notifications and owner request-feed events with stable IDs. Existing team notes remain compatible. Status emails label authors and escape note content.

Validation: `node --test scripts/client-request-replies.test.mjs scripts/admin-notification-feed.test.mjs scripts/document-store.test.mjs` (19 passing tests). TypeScript passes. ESLint passes for the new helper and affected API routes; the two screen files retain existing loading/selection effect lint findings. Tests use isolated PostgreSQL fixtures and stub notification/email delivery; no customer records are changed.

Browser checks at 390px and 1440px cover replying to a specific team note, preserving a draft after a send failure, retrying with the same ID, displaying author labels in both screens, retaining legacy notes, and preventing horizontal overflow. These use synthetic intercepted API responses.

The native apps load these shared portal screens, so this change does not require replacement installers.
