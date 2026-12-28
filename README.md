# APK Fauji

A Next.js catalog for Android apps and games. Visitors can search by package ID, compare releases, check the device requirements they know, save apps in their browser and review a file source before leaving the catalog. Account access is only required for publishing.

## Run locally

Use Node.js 24 and npm 11. From the extracted project directory, run the following commands.

```sh
npm ci
npm run preview
```

When dependencies are already installed, only the second command is needed. Open [APK Fauji](http://127.0.0.1:3100/) and [Catalog admin](http://127.0.0.1:3100/admin). Stop the preview with Ctrl+C before starting another instance.

On first launch, the preview creates a private `.env` with a random password and session secret. Read `ADMIN_EMAIL` and `ADMIN_PASSWORD` in that file locally. Never share or commit it. The repeatable seed preserves existing edits, including the admin password. Changing the bootstrap password after seeding does not rotate an existing account.

The preview uses PGlite with the SQL migrations in `prisma/migrations`. It saves state in `.local/data` and listens only on 127.0.0.1 port 5482. Use a trusted computer. This local database is for development and has no network authentication. Keep it off public networks. The website runs on port 3100. If running the processes separately, use `node scripts/preview.mjs --db-only` in one terminal and `npm run dev -- -H 127.0.0.1 -p 3100` in another.

### Try Trail Notes

1. Search for `trail notes` or `demo.mossworks.trailnotes`. Save the listing and reload.
2. Select Android 11 and arm64-v8a. The latest version needs Android 13. Open **Choose version**.
3. Select **v2.0**. The 24 MB arm64 build is the smallest match. The universal build is 39 MB. Review the file to see why downloading is unavailable.
4. [Compare v2 with v3](http://127.0.0.1:3100/app/trail-notes/versions?from=trail-notes-2&to=trail-notes-3#compare). The same CPU variant grew by 8 MB. Try the leaf button to defer artwork, then revisit the homepage.
5. Choose **Report a problem** and review the submission under **Admin → Reports**. Admins can withdraw a listing before resolving a complaint.

The preview includes 24 fictional listings, three feature illustrations, 72 illustrative app screens and three guides. No APK files, ratings, scans or distribution rights are fabricated. The demo header, crawler rules and HTTP headers identify and exclude the preview. Charts use weekly editorial picks and manual priority. No download counters or popularity tracking are enabled.

## Quality checks

Run these commands in a second terminal while the preview is up. The local browser suite needs Chrome on Windows. On Linux, install the Playwright Chromium binary with `npx playwright install --with-deps chromium`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
node scripts/smoke.mjs
npm run test:e2e
```

The smoke test starts a temporary production server at 127.0.0.1 port 3136 against the running demo database. The browser tests save screenshots in [screenshots](screenshots). Use only a disposable local demo for these tests. The admin tests resolve a test report, temporarily withdraw and restore Shadow Path, and create and remove a unique draft fixture. They check the redirect header without contacting Google Play. They leave local audit entries. For repeated runs, the login and report limits may require a five-minute cooldown.

## Publish a listing

1. In **Create a listing** or **Edit listing**, go to **Listing images**. Choose a logo, optional wide banner and up to 10 screenshots. Select multiple images at once or drop them in the screenshot box. Use arrows to reorder, X to remove, and captions such as Home, Dashboard or Customer support to describe each image. Click **Create draft** or **Save listing** to upload. Review the saved images in **Screenshot gallery**. Existing local images are preserved until replaced or removed.

   Use JPG, PNG or WebP up to 8 MB per file and 40 MB of new images per save. Square artwork works best for the logo. For banners, place the subject on the right. Screenshots preserve their proportions. Uploads are converted to WebP and stored in PostgreSQL with the listing. Draft images require a signed-in catalog account. Public images follow publication and withdrawal. Removing or replacing an uploaded image deletes its stored copy when the save succeeds. This feature works with APK binary hosting turned off.
2. In **Admin**, create a draft. The first listing for a publisher creates its record. Verify the publisher's host out of band and add that exact hostname to `PUBLISHER_HOSTS` before creating the record. Reusing a publisher keeps its existing host. A Google Play listing needs no host setting.
3. Add a release with its version code, notes and requested permissions. Add one variant per ABI, format and file size. Use the exact store URL `https://play.google.com/store/apps/details?id=PACKAGE_ID` or an approved HTTPS publisher page. Review the destination manually. Never approve a host that offers an open redirect or user-controlled content.
4. Publish the file, then publish the listing. Set its homepage banner slot and display order as appropriate. Lower order values appear first. The public catalog only shows published listings with a published release and variant. Withdraw per file or across the entire listing. An issued storage URL remains usable until expiry, at most 60 seconds.
5. The creator account is an administrator. Editors can prepare drafts and releases. Admins publish, withdraw, review reports and see audit history. Accounts and assignment of the EDITOR role are database-managed. Collections and guides are stored in Prisma and maintained through seed or database changes.

## Deploy on a Node host

Keep production in a separate directory with a separate PostgreSQL database. Provision TLS, a dedicated database user, a reverse proxy and a process supervisor. Supply production environment values through the host's secret store before installation, migration and build. Use [.env.example](.env.example) as the field reference.

- Set `DEMO_MODE=false`, `DATABASE_URL` to the PostgreSQL connection string and `SITE_URL` to the public HTTPS origin without a trailing slash. The origin must match the browser for form submissions, canonical links and QR codes.
- Generate independent random secrets for `SESSION_SECRET` and the initial `ADMIN_PASSWORD`. Use at least 32 characters for the secret and 16 for the password. For example, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` separately for each. Supply `ADMIN_EMAIL`. Keep the bootstrap password out of the web process after seeding.
- Leave `ENABLE_HOSTING=false` for publisher links only. Configure `PUBLISHER_HOSTS` as a comma-separated list of approved hosts. The server rechecks link destinations on every request.
- Set `TRUST_PROXY=true` only if the proxy strips and replaces incoming `X-Real-IP`. Otherwise the limiter uses a shared bucket. Apply request body and concurrency limits at the proxy. Allow 41 MB on the authenticated `/api/listings` endpoint for full image batches. Forward the original host and protocol.

```sh
npm ci
npm run db:migrate
npm run db:seed
npm run build
npm run start -- -H 127.0.0.1 -p 3100
```

The production seed creates the initial account and guides. Add your own approved listings. Verify canonical URLs, robots, sitemap and published metadata on staging before announcing the site. Session cookies require HTTPS on the production origin. The server caches published catalog records for up to two minutes and invalidates the tag after admin edits. Download authorization reads PostgreSQL directly. The current search implementation ranks the cached catalog in memory. Move search and filtering into PostgreSQL before importing a large archive.

## Optional private APK hosting

See [Worker deployment](docs/hosting.md). Keep hosting off until the real storage, permission records, signing identities, scanner and isolation have been tested. Browser compatibility checks cover the selected minimum Android version and CPU architectures. Other hardware and software restrictions can apply.

## Project map

- `app` holds server routes, metadata, publishing actions and form endpoints.
- `components` holds browsing, filters, comparison, device settings and admin upload controls.
- `lib` holds database access, search, authentication, limits and publication policy.
- `prisma` contains the schema, SQL migration and idempotent seed.
- `worker` contains the separate file inspection process. No public download route launches it.
- [Artwork prompts](docs/art-direction.md) document the built-in ImageGen source material. Icons 12–23 and the logo use original vector drawings. Preview illustrations are rendered locally by `scripts/previews.mjs`.
- [Verification notes](docs/verification.md) record coverage and remaining integration work.
