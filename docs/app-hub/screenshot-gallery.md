# Screenshot gallery fix — 2026-12-08

Long screenshots previously used a fixed 320px height with automatic width, shrinking the Project Bounce dashboard into an unreadable strip. The detail page now uses a 352px-wide preview (312px on a 390px phone), cropping the top of the image rather than shrinking its entire height. Select the preview to open the full image in a scrollable dialog: desktop image width768px; mobile350px.

The viewer retains the Hub light/dark palette, locks background scrolling, keeps its close control visible, supports Escape and returns focus to the activating preview. All original image bytes remain available; release/distribution records are unchanged.

Validation: targeted ESLint and TypeScript checks passed. Actual local-browser checks passed at1440px and390px in both themes: preview width, expanded width, vertical scrolling, sticky close control, Escape, close button, focus return, restored background scrolling and no horizontal page overflow. The gallery source is in the CEL3 Interactive web repository; no Android package rebuild is required for this display change.
