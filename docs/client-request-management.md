# Backoffice request management

Press **Bulk edit** in Client Requests to reveal selection checkboxes. **Select all visible** selects the current request list. Choose a status and whether clients should be emailed, then press **Apply status** and confirm. **Done** hides selection controls and clears the selection.

Updates use the existing authenticated, audited per-request API, with at most three requests in flight. The result reports how many saved; failures remain selected for retry. Requests already at the chosen status are unchanged and do not resend email. Email delivery failures are reported separately from successfully saved status changes. Existing individual status updates still email clients by default.

Team notes, including legacy notes, have **Edit note** and **Remove note** controls. Editing retains the note ID and original date; newer notes also show an edited marker. Removal requires confirmation. Changes appear in both apps. Client replies stay intact; their references display a removed-note message when necessary. Client replies cannot be edited or removed with these controls.

The API requires `clients.edit` permission, validates statuses and note length (1–5,000 characters), and rejects cross-site browser writes. Revision guards preserve concurrent replies. Editing/removal also compares the original note text, rejecting stale changes rather than overwriting another editor's note. Editing or removing notes does not send a status email or create a new request notification.

Verification:

- `node --test scripts/client-request-management.test.mjs scripts/client-request-replies.test.mjs scripts/admin-notification-feed.test.mjs`: 25 tests pass using isolated PostgreSQL fixtures and stubbed email/push delivery.
- TypeScript passes. ESLint passes for the owner screen, affected admin API, and shared note helper. The client screen retains its pre-existing initial-loading effect lint finding.
- Browser checks at 390px and 1440px cover opt-in selection, confirmation cancellation, email choice, partial failures and retry, editing and removing notes, preserving drafts after errors, legacy notes, client reply preservation, client-view updates, and horizontal overflow.

No customer requests were changed or real client emails sent during testing. The installed apps use the shared web screens; new installers are not required.
