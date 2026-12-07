# Scripts

## `pnpm screenshots`

Full-page screenshots of `/[locale]/design-system` and every public page, at 375 and 1280 px, in Arabic and English, light and dark. Phase 8 UI PRs attach them next to the mockup.

### How to use

1. Start the app (`pnpm dev`), or pick a preview URL from the Deploy workflow's comment on the PR.
2. Run from the repo root:

| Command | Does |
|---|---|
| `pnpm screenshots` | Every page, 8 shots each, from http://localhost:3000 |
| `pnpm screenshots --only home,projects` | Only these pages (`--help` lists the names) |
| `pnpm screenshots --mockups --only home` | Also shoots `docs/design/mockups/pages/Main.html` and `Home-en.html` at the same widths and themes |
| `pnpm screenshots --mockups --only design-system` | Also shoots every board in `docs/design/mockups/components/` |
| `pnpm screenshots --base-url https://<preview>.vercel.app` | Shoots a preview |
| `pnpm screenshots --out ./shots` | Writes somewhere else (relative to where you ran it) |
| `pnpm screenshots --show-consent` | Keeps the cookie banner (by default the choice is set to "denied", so the fixed banner doesn't sit over the page and PostHog stays off) |

3. Find the files in `apps/web/screenshots/` (gitignored).

### File names

- App: `<page>-<locale>-<width>-<theme>.png`, e.g. `home-ar-375-dark.png`.
- Mockup: the same name plus `-mockup`, e.g. `home-ar-375-dark-mockup.png`, so it sorts next to the app shot.
- Component boards: `design-system-board-<Board>-<width>-<theme>-mockup.png`.

### What it does

- Uses Playwright (`playwright-core`) with the sandbox's Chromium at `/usr/bin/chromium` (set `CHROMIUM_PATH` to use another).
- Sets the theme the way the theme switch stores it (`localStorage.theme`) before the page loads, and checks the page really is dark or light and `rtl` or `ltr`. A mismatch prints `warn`.
- Detail pages (one expertise area, service, project, course and article) take the first detail link on their list page, per locale. If a list has none, the page is skipped with a warning.
- The 404 shot opens `/<locale>/screenshots-no-such-page`.
- Waits for `document.fonts.ready`, scrolls once to load lazy images, and runs with `reducedMotion: "reduce"`.
- Previews: when `VERCEL_AUTOMATION_BYPASS_SECRET` is set and the base URL is an `https://*.vercel.app` host, it sends `x-vercel-protection-bypass` and `x-vercel-set-bypass-cookie: true` to that host only, through a route on that host. One request gets the bypass cookie, then the route is removed. The secret never goes to another host.
- Before shooting, it opens `/robots.txt` once. If the app isn't running, or a preview redirects to Vercel's login (no secret), it stops with a clear message. A page that leaves the base host prints `warn`.
- Exits with code 1 if any shot failed.

## `pnpm import-library`

Loads a folder of photos into the photo library (project.md §6.27), for the first load of Ahmed's archive. After that, the team uploads from the dashboard (Content → Photo library).

### How to use

The product owner runs it, against production, after the photo library migration is applied there. Never run it against dev with real photos of beneficiaries or clients (CLAUDE.md, Database rules).

1. Put the photos in one folder. Each sub-folder becomes an album, named after the folder. Photos at the top have no album.
2. Put `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` for the target project in an env file, e.g. `apps/web/.env.import.local` (gitignored, like every `.env.*` file).
3. From `apps/web`, dry run first:

| Command | Does |
|---|---|
| `node --env-file=.env.import.local scripts/import-library.mts <folder>` | Dry run: lists what it would add, what's already there, and what it skips. Writes nothing. |
| `node --env-file=.env.import.local scripts/import-library.mts <folder> --apply` | Imports |

### What it does

- Takes JPG and PNG files. Anything else (videos, PDFs) is listed as skipped. Hidden files are left out.
- Re-encodes every photo: turned upright, at most 2560 px on its longest side, and without EXIF, GPS or camera data. PNG stays PNG; JPG is saved at quality 85.
- Makes the same 480 px thumbnail the dashboard makes, at `thumbs/<uuid>.jpg`.
- Writes each photo to the private `library` bucket under a new `<uuid>.<ext>` key, then records it in `library_photos` with no uploader.
- Skips a photo whose file name is already in the same album, so a second run adds only what's new. If recording fails, it removes the files it just uploaded.
- Nothing becomes public. A photo reaches the site only when someone picks it for an item, which copies it to `public-media`.
- Exits with code 1 if any photo failed.
