# APK Fauji verification

## Local environment

The preview used Windows, Node.js 24, Next.js 16.5.3 with Webpack, Prisma 7 and a loopback PGlite database initialized from the included PostgreSQL migration. The public reference was inaccessible to the browser. The implementation follows the supplied layout dimensions and original artwork. A pixel comparison against APKPure was unavailable.

## Checks performed

- TypeScript, ESLint and the optimized Next.js build completed successfully. A separate production process returned HTTP 200 with content and noindex headers for home, search, details, versions, download review and admin sign-in.
- Twelve unit tests cover listing image validation, resizing, file limits, preservation of existing images and Android and ABI matching, release comparison, fuzzy ranking, approved URLs, upload limits, withdrawals, missing evidence, APK metadata and the presence of the seed icons.
- Chrome ran against the local preview with reduced motion. Checks included the 320, 390, 768 and 1440 px layouts, light and dark themes, a 200% text-size check with a long search term, keyboard suggestions, menu Escape and focus return, filtering, the Back button, a failed image, invalid release, saved state, update indicators and data saver.
- The Trail Notes path covers Android 11, arm64-v8a and the v3 mismatch. Choosing v2 highlights the 24 MB file. The universal variant is 39 MB. Selecting a version never starts a transfer. The build comparison shows the size change and permission differences.
- Route checks covered categories, publisher pages, collections, the chart switch, guides, pagination, XAPK disclosure, the sitemap and demo crawler rules. The route checks passed after excluding inactive fallback text from the HTTP assertions.
- Browser tests cover denied anonymous upload, anonymous admin view, a cross-origin report rejection, report handling, reversible withdrawal, sign-out, a draft with a Google Play URL, publication and blocking after file withdrawal. The redirect test observes the HTTP Location header with redirect following disabled. No publisher or store received a test request.

## Listing images

The local browser test created a temporary listing, added a logo, banner and three screenshots, named and reordered the screenshots, then saved and reloaded it. Editing replaced the logo and removed a banner and a screenshot. Anonymous image access was denied before publication, enabled after publication and blocked after withdrawal. The test also opened the full-size gallery, advanced to the next caption and closed with Escape. It removed its temporary listing and image rows.

[Upload controls](../screenshots/listing-upload.png) · [Selected files and captions](../screenshots/listing-images.png) · [Mobile layout](../screenshots/listing-images-mobile.png)

## Test harness notes

Playwright initially hid the input cursor during hydration, which changed its inline style. The screenshot tests preserve the original cursor style. The publication test scopes named fields to forms so it cannot select the page description meta tag. Next.js serializes inactive error components in scripts. The HTTP response checks exclude scripts when checking the visible page text.

## Remaining checks

No deployment, live APK, third-party site content, installed Android device, production PostgreSQL cluster, storage service, real publisher certificate, antivirus database or isolated worker host was used. Test the [private hosting workflow](hosting.md) on a separate staging system before enabling uploads. The QR code points to the configured origin, which is loopback in the demo. Safari, Firefox, physical touchscreen behavior, assistive-technology testing and high concurrency remain unverified.

## Screenshots

| Screen | Desktop | Phone |
| --- | --- | --- |
| Home | [1440 px](../screenshots/home-1440.png) | [390 px](../screenshots/home-390.png) |
| Search | [Desktop](../screenshots/search.png) | [Phone](../screenshots/search-mobile.png) |
| Trail Notes | [Desktop](../screenshots/detail.png) | [Phone](../screenshots/detail-mobile.png) |
| Versions | [Desktop](../screenshots/versions.png) | [Phone](../screenshots/versions-mobile.png) |
| File review | [Desktop](../screenshots/download.png) | [Phone](../screenshots/download-mobile.png) |

Additional captures include [dark mode](../screenshots/home-dark.png), [tablet](../screenshots/home-768.png), [narrow mobile](../screenshots/home-320.png) and [admin](../screenshots/admin.png).
