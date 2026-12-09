# Screenshot gallery fix — 2026-12-08

## Phone-screen carousel

The current gallery uses five actual viewport captures (Dashboard, Workouts, Performance, Calendar, Exercise Library), each780×1688pixels from a390×844phone viewport at2×density. These show a fresh empty profile, with no invented progress or personal health records. The earlier long capture remains in storage; the listing now references the five phone captures.

Phone-shaped previews retain the complete screen at a9:19.5ratio in a horizontally scrolling strip. Select any preview to open the enlarged viewer at that image. Swipe horizontally, use previous/next buttons, or press the left/right arrow keys to browse without closing. Each image can scroll vertically when it exceeds the viewer height. A counter tracks the selected image, navigation stops at the ends, Escape/close restore focus, and body scrolling is restored afterward.

Validation passed at1440px and390px in dark/light themes: five images, preview aspect ratio, larger image sizing, thumbnail overflow, previous/next boundaries, keyboard browsing, horizontal scroll, actual mobile touch swipe via browser touch input, opening directly at the third image, close/focus restoration, vertical image scrolling and no page overflow. Targeted ESLint and TypeScript checks passed. Source code and media updates are independent of Android package distribution.

## Original correction

Long screenshots previously used a fixed 320px height with automatic width, shrinking the Project Bounce dashboard into an unreadable strip. The detail page now uses a 352px-wide preview (312px on a 390px phone), cropping the top of the image rather than shrinking its entire height. Select the preview to open the full image in a scrollable dialog: desktop image width768px; mobile350px.

The viewer retains the Hub light/dark palette, locks background scrolling, keeps its close control visible, supports Escape and returns focus to the activating preview. All original image bytes remain available; release/distribution records are unchanged.

Validation: targeted ESLint and TypeScript checks passed. Actual local-browser checks passed at1440px and390px in both themes: preview width, expanded width, vertical scrolling, sticky close control, Escape, close button, focus return, restored background scrolling and no horizontal page overflow. The gallery source is in the CEL3 Interactive web repository; no Android package rebuild is required for this display change.
