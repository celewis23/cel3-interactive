# Backoffice request management

Press **Bulk edit** in Client Requests to reveal selection checkboxes. **Select all visible** selects the current request list. Choose a status and whether clients should be emailed, then press **Apply status** and confirm. **Done** hides selection controls and clears the selection.

Updates use the existing authenticated, audited per-request API, with at most three requests in flight. The result reports how many saved; failures remain selected for retry. Requests already at the chosen status are unchanged and do not resend email. Email delivery failures are reported separately from successfully saved status changes. Existing individual status updates still email clients by default.

Only a team note's recorded author sees **Edit note** and **Remove note** controls. New notes record an author ID from the signed owner/staff session; browser-supplied identities are ignored. Editing retains the note ID and original date; newer notes also show an edited marker. Removal requires confirmation. Changes appear in both apps. Client replies stay intact when a team note is removed; their references display a removed-note message when necessary.

Other people's notes have no edit/remove controls. Clients have no backoffice note controls. Only the actual owner account sees a muted **Override** button on client notes. It opens a separate confirmation to delete the client note from both views. Staff cannot override, even with a role named Owner. The override cannot edit a client note or bypass team-note authorship. No editing-lock label appears in either view.

On December 28, 2026, the owner confirmed that all existing team/legacy notes without recorded authors were theirs. A one-time attribution assigned 14 team notes and one legacy note across 14 requests to `admin:owner`. It preserved all text, dates, request statuses, attachments, client replies, and recorded staff authors. No status emails or new-note notifications were sent. Future missing identities are not implicitly assigned; recorded author checks remain enforced.

The idempotent maintenance script `scripts/attribute-owner-request-notes.mjs` previews changes by default and writes only with `--apply`. It uses revision guards, retries concurrent changes, verifies that only author metadata changed, and never attributes client replies. Run it only for explicitly confirmed attribution tasks against the intended database. The production run matched request records against the live authenticated backoffice API before applying changes; `docs/owner-request-note-attribution.json` contains aggregate results.

The API requires `clients.edit` permission and a signed admin identity, validates statuses and note length (1–5,000 characters), and rejects cross-site browser writes. Author checks and the owner-only delete override are enforced on the server during every revision retry. Revision guards preserve concurrent replies. Editing/removal also compares the original note text, rejecting stale changes rather than overwriting another editor's note. Editing or removing notes does not send a status email or create a new request notification.

Verification:

- `node --test scripts/client-request-authorship.test.mjs scripts/client-request-management.test.mjs scripts/client-request-replies.test.mjs scripts/admin-notification-feed.test.mjs`: 33 tests pass using isolated PostgreSQL fixtures and stubbed email/push delivery. Signed-session tests cover clients, owner, and two staff accounts; owner-only deletion, role-label spoofing, author-ID spoofing, stale changes, and authorless notes are included.
- TypeScript passes. ESLint passes for the owner screen, affected admin API, and shared note helper. The client screen retains its pre-existing initial-loading effect lint finding.
- Browser checks at 390px and 1440px cover opt-in selection, confirmation cancellation, email choice, partial failures and retry, editing and removing notes, preserving drafts after errors, legacy notes, client reply preservation, client-view updates, and horizontal overflow.
- Author-permission browser checks cover owner and two staff identities at both widths: only their own controls appear, client views have no controls, and only the owner sees Override. Cancelling does not delete; confirming removes the client note from both views.
- `node --test scripts/attribute-owner-request-notes.test.mjs scripts/client-request-authorship.test.mjs`: nine tests pass, covering safe attribution, dry runs, idempotence, preserving concurrent client replies, and signed author permissions. Browser checks additionally verify that attributed team/legacy notes are editable only by the owner and that no editing-lock label appears in client views.

Tests use fixtures and do not alter customer content or send client email. The separately authorized production attribution changed only author metadata. The installed apps use the shared web screens; new installers are not required.
