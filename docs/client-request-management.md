# Backoffice request management

Press **Bulk edit** in Client Requests to reveal selection checkboxes. **Select all visible** selects the current request list. Choose a status and whether clients should be emailed, then press **Apply status** and confirm. **Done** hides selection controls and clears the selection.

Updates use the existing authenticated, audited per-request API, with at most three requests in flight. The result reports how many saved; failures remain selected for retry. Requests already at the chosen status are unchanged and do not resend email. Email delivery failures are reported separately from successfully saved status changes. Existing individual status updates still email clients by default.

Only a team note's recorded author sees **Edit note** and **Remove note** controls. New notes record an author ID from the signed owner/staff session; browser-supplied identities are ignored. Editing retains the note ID and original date; newer notes also show an edited marker. Removal requires confirmation. Changes appear in both apps. Client replies stay intact when a team note is removed; their references display a removed-note message when necessary.

Other people's notes have no edit/remove controls. Clients have no backoffice note controls. Only the actual owner account sees a muted **Override** button on client notes. It opens a separate confirmation to delete the client note from both views. Staff cannot override, even with a role named Owner. The override cannot edit a client note or bypass team-note authorship. Older notes without a recorded author are locked rather than attributed by guesswork. Legacy notes can be managed only when their author ID is explicitly recorded.

The API requires `clients.edit` permission and a signed admin identity, validates statuses and note length (1–5,000 characters), and rejects cross-site browser writes. Author checks and the owner-only delete override are enforced on the server during every revision retry. Revision guards preserve concurrent replies. Editing/removal also compares the original note text, rejecting stale changes rather than overwriting another editor's note. Editing or removing notes does not send a status email or create a new request notification.

Verification:

- `node --test scripts/client-request-authorship.test.mjs scripts/client-request-management.test.mjs scripts/client-request-replies.test.mjs scripts/admin-notification-feed.test.mjs`: 33 tests pass using isolated PostgreSQL fixtures and stubbed email/push delivery. Signed-session tests cover clients, owner, and two staff accounts; owner-only deletion, role-label spoofing, author-ID spoofing, stale changes, and authorless notes are included.
- TypeScript passes. ESLint passes for the owner screen, affected admin API, and shared note helper. The client screen retains its pre-existing initial-loading effect lint finding.
- Browser checks at 390px and 1440px cover opt-in selection, confirmation cancellation, email choice, partial failures and retry, editing and removing notes, preserving drafts after errors, legacy notes, client reply preservation, client-view updates, and horizontal overflow.
- Author-permission browser checks cover owner and two staff identities at both widths: only their own controls appear, client views have no controls, and only the owner sees Override. Cancelling does not delete; confirming removes the client note from both views.

No customer requests were changed or real client emails sent during testing. The installed apps use the shared web screens; new installers are not required.
