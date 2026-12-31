# Admin email image and image-link fix

Status: implemented, committed, pushed, and verified on a production-configured release candidate. **Not promoted to live production.** Automatic approval review rejected the attempted production promotion because the current request authorized fixing the issue but did not explicitly authorize production deployment. Owner approval is required before publishing.

## Behavior

- Resolve embedded MIME image references in double-quoted, single-quoted, and unquoted attributes, including whitespace/case variations and percent-encoded Content-IDs.
- Resolve image links, HTML background images, CSS image URLs, and MIME Content-Location references through the existing authenticated attachment endpoint.
- Open links to a known attachment for the current message in the console's existing preview dialog, retaining the signed-in session rather than handing the private URL to an unauthenticated external browser.
- Normalize external email links to a separate tab/window, retain no-opener/no-referrer behavior, and prevent unsafe navigation schemes.
- Apply a document-wide no-referrer policy to remote email images. Scripts remain disabled in the email iframe. Existing attachment validation, download-only handling for active formats, permissions, original downloads, and TIFF preview conversion are retained.
- Shared helpers and viewer props cover both the inbox and standalone thread view, with forwarding still using the shared reference resolver.

## Verification

- `node --test scripts/email-media.test.mjs scripts/email-reply-recipients.test.mjs`: 20 passing tests.
- Targeted ESLint for the viewer, shared helpers, Gmail parsing and types: passed.
- Production candidate compilation, TypeScript, and page generation: passed.
- Isolated Chrome fixture: embedded images, private image links and image clicks, preview staying in the console, external link opening, no-referrer requests, blocked scripts/unsafe links, mobile overflow, and no page errors passed.
- Actual staged admin inbox with synthetic intercepted mail and image bytes: image loading, linked preview, image-click preview, close/Escape, separate external-link target, no-referrer, disabled scripts, and mobile overflow passed. No new page errors. One admin hydration warning also reproduced on unchanged production before a message was opened; it is recorded separately as pre-existing.
- A small read-only sample of recent real mail did not reproduce the user's particular failing message: four sampled messages rendered 17 external images without failures. The sender/subject was requested but has not yet been supplied. This fix addresses confirmed image-reference and private-link gaps; an affected-message acceptance check remains available when that example is identified.
- No messages were sent, deleted, or marked read by these checks; browser write requests were intercepted. No production database or environment changes were made.

## Candidate and source preservation

- Code commit: `0c1c4c5` on `codex/fix-email-image-links`.
- Candidate: `dpl_AFshQzviDr1NhuQ3B9y9y45kDmsD` (READY).
- Candidate URL: https://cel3-interactive-inuw3lf1w-cls-projects-d55444a4.vercel.app (existing Vercel protection applies).
- Current live baseline / rollback target: `dpl_GbqPPLLNXAxS5AQN3y52MuSKhLwD`.
- Ten newer member-access files from the current deployed source were verified and preserved before overlaying only the seven email-related files. The reviewed website, App Hub, member sign-in, and My Apps changes are retained.
- Candidate was created with automatic custom-domain assignment disabled; live traffic remains on the prior deployment. Promotion and post-promotion verification are pending owner authorization.

This is hosted console functionality; no native APK/MSI or signing-key changes are part of this fix. Once approved and published, reopening the email viewer loads the updated behavior.
