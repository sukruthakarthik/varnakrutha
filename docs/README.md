# Varnakrutha

An online art gallery at [varnakrutha.in](https://varnakrutha.in): the portfolio of **Sukrutha Karthik** (the home page, "Art by Sukrutha") and of featured artists, each with their own "Art by <name>" page.

**Stack:** Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS v4 · ShadCN UI · TanStack Query · React Hook Form + Zod · Supabase (Postgres, Storage, Auth) · Vercel

---

## Features

| Area | What's included |
| --- | --- |
| **Home** | Hero, featured artworks, about the artist, categories, recent works, contact CTA |
| **Gallery** | Category filters, search by title/category/medium, grid and masonry views; filters are stored in the URL |
| **Artwork details** | `/artworks/[slug]`: image gallery, full details, story, purchase enquiry, related works, JSON-LD |
| **About** | Portrait, biography, journey, inspiration, skills, techniques, social links |
| **Contact** | Validated form (RHF + Zod on the client and server), honeypot, rate limiting, saved to the database; optional email and WhatsApp click-to-chat links |
| **Privacy** | `/privacy` policy page (India's DPDP Act), linked from the contact form and footer |
| **Admin** (`/admin`) | Dashboard stats; add, edit and delete artworks; set available, reserved or sold; image upload with in-browser compression, reorder and cover selection; inquiry management |
| **SEO** | Per-page metadata, Open Graph and Twitter cards, generated OG image, `robots.txt`, `sitemap.xml` |
| **Quality** | Error boundaries, loading skeletons, empty states, WCAG-minded markup (skip link, focus rings, aria labels, AA contrast, reduced motion) |

---

## Quick start (mock data, no Supabase needed)

```bash
npm install
cp .env.example .env.local   # then set ADMIN_PASSWORD and ADMIN_SESSION_SECRET
npm run placeholders         # generates sample SVG artwork images
npm run dev
```

Open <http://localhost:3000>. The admin is at <http://localhost:3000/admin/login> and uses the password from `ADMIN_PASSWORD`.

For a full testing checklist and troubleshooting, see [LOCAL-TESTING.md](LOCAL-TESTING.md).

In **mock mode**:

- Data comes from `src/data/seed.ts` and is copied to `.data/db.json` on the first write. Admin edits and inquiries are saved there.
- Uploaded images go to `public/artworks/<artist>/<category>/`.
- `npm run reset-mock-db` restores the seed data.

> Mock mode is meant for local development. On Vercel the filesystem is read-only, so admin changes are lost when the server restarts. Use Supabase in production.

---

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | yes | Public base URL, e.g. `https://varnakrutha.in`. Used for canonical URLs, the sitemap and Open Graph |
| `NEXT_PUBLIC_DEFAULT_ARTIST_SLUG` | yes | Artist shown at the site root (`sukrutha`) |
| `NEXT_PUBLIC_DATA_SOURCE` | yes | `mock` or `supabase` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | no | Email shown on the Contact page and footer. Hidden when empty |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | no | WhatsApp number, digits only with country code (e.g. `919876543210`). Adds a click-to-chat link; hidden when empty |
| `NEXT_PUBLIC_PAYMENTS_MODE` | no | `off` (default), `manual` (UPI, confirmed by an admin) or `razorpay`. See [PAYMENTS.md](PAYMENTS.md) for this and the related `NEXT_PUBLIC_UPI_*`, `COMMISSION_RATE_BPS` and `RAZORPAY_*` settings |
| `CRON_SECRET` | production | Random string that protects `/api/keep-alive`, the daily job that stops the free Supabase project from pausing |
| `ADMIN_PASSWORD` | mock only | Admin password, 8 or more characters |
| `ADMIN_SESSION_SECRET` | mock only | 32 or more random characters that sign the admin cookie. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `NEXT_PUBLIC_SUPABASE_URL` | supabase only | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | supabase only | Anonymous public key. Row Level Security enforces access, so no service-role key is used |

---

## Adding your artworks

1. Name image files as `category-artwork-slug-main.jpg`, plus `-detail-1.jpg` and so on (e.g. `heritage-lepakshi-temple-watercolor-main.jpg`).
2. Put them in `public/artworks/sukrutha/<folder>/`. The folders are `heritage`, `temple-art`, `landscapes`, `watercolor`, `acrylic`, `sketches` and `other`.
3. Then do one of the following:
   - **Edit the seed:** update the entries in `src/data/seed.ts`, change the `.svg` extension in `seedImagePath` to `.jpg`, and run `npm run reset-mock-db`.
   - **Use the admin:** go to `/admin/artworks/new`, fill in the details and upload the images. Files are named automatically.
4. Replace `public/artists/sukrutha/profile.svg` with a real portrait and update `profileImage` in the seed.
5. Sign in to `/admin/profile` and set your photo, social links and About page text.

Images uploaded through the admin are compressed in the browser first: resized to 2400px on the long edge, saved as WebP (JPEG where the browser can't encode WebP) and stripped of metadata such as GPS location. You can upload photos straight from a phone or camera. Images added directly to `public/` are not compressed, so keep those at about 2000px and under 2 MB. `next/image` generates responsive sizes and thumbnails for you.

---

## Switching to Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the schema by pasting each file in `supabase/migrations/` into the SQL editor, oldest first, or run:
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
3. Seed the data by running `supabase/seed.sql` in the SQL editor.
4. Create an admin user under **Authentication → Users → Add user**, using email and password. Then grant that user admin rights for the artist:
   ```sql
   insert into public.artist_admins (artist_id, user_id)
   select '00000000-0000-4000-8000-000000000001', id from auth.users where email = 'you@example.com';
   ```
5. Set the environment variables:
   ```env
   NEXT_PUBLIC_DATA_SOURCE=supabase
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```
6. Restart the app. The admin login now asks for an email and password.

The migration creates:

- The tables `artists`, `artworks`, `artwork_images`, `inquiries` and `artist_admins`.
- Enums for category, availability and inquiry status.
- Indexes and an `updated_at` trigger.
- A public `artworks` storage bucket for JPEG, PNG and WebP files. The bucket allows 10 MB, but the app limits uploads to 4 MB.
- Row Level Security policies:
  - Anyone can read artists, artworks and images, and anyone can submit an inquiry.
  - Only admins of an artist can manage that artist's artworks and inquiries, and upload to that artist's storage folder.

---

## Deploying to Vercel

Follow [DEPLOYMENT.md](DEPLOYMENT.md). It deploys with the Vercel CLI, so GitHub isn't required. Once the project is in a GitHub repository, you can connect it in Vercel instead and every push deploys automatically.

`vercel.json` schedules a daily Vercel Cron call to `/api/keep-alive` so the free Supabase project isn't paused for inactivity.

Public pages are statically generated and revalidated every hour. Admin changes trigger on-demand revalidation, so updates appear right away.

---

## Project structure

```
src/
  app/
    (public)/            Public site: home, gallery, artworks/[slug], about, contact
    admin/               /admin/login and (dashboard)/ for protected pages
    api/keep-alive/      Daily cron route that keeps the Supabase project awake
    sitemap.ts robots.ts opengraph-image.tsx layout.tsx globals.css
  components/
    ui/                  ShadCN-style primitives (button, input, dialog, card, …)
    layout/              Site header and footer
    common/              Empty, error and section heading components, social links
  features/
    artworks/            Schemas, server actions, gallery and card components
    inquiries/           Schemas, public and admin actions, contact form
    artists/             Long-form profile content
    admin/               Admin components, auth actions, TanStack Query hooks
  services/
    types.ts             Repository interfaces (the data contract)
    mock/                JSON-file implementation
    supabase/            Supabase implementation
    index.ts             Picks the data source from NEXT_PUBLIC_DATA_SOURCE
  lib/                   env, auth, site config, constants, rate limiting, Supabase clients
  data/seed.ts           Sample artist and artworks
  types/                 Domain types
  utils/                 Formatting helpers
  middleware.ts          First-line /admin guard
supabase/                Migrations and seed SQL
scripts/                 Placeholder image generator
```

### Architecture notes

- **Swappable data layer.** Pages and actions only use the `DataSource` interfaces in `src/services/types.ts`. Switching between mock data and Supabase is a single environment variable.
- **Security.**
  - Authorisation is checked twice: middleware guards `/admin`, and every admin page and server action calls `requireAdminPage()` or `requireAdminAction()` and verifies that the record belongs to the artist.
  - Inputs are validated with Zod on the server.
  - Uploads are checked for MIME type, size and magic bytes, and file names are generated on the server.
  - Contact and login forms are rate-limited.
  - Security headers are set in `next.config.ts`.
- **Multi-artist ready.**
  - Every artwork and inquiry has an `artist_id`.
  - Admin access is granted per artist through `artist_admins`.
  - The current artist is resolved in one place, `getCurrentArtist()`.
  - To add `/artists/[slug]` pages or subdomains, resolve the artist from the route or host instead of `NEXT_PUBLIC_DEFAULT_ARTIST_SLUG`. The repositories already filter by `artistId`.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Build for production and serve the build |
| `npm run lint` / `npm run typecheck` | Run ESLint and strict TypeScript checks |
| `npm run placeholders` | Regenerate the sample SVG images |
| `npm run reset-mock-db` | Discard mock edits and return to the seed data |

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the multi-artist platform plan, monetization, and paid alerts. Hosting steps are in [DEPLOYMENT.md](DEPLOYMENT.md).

To remove spam applications, enquiries or artist accounts safely, see [MODERATION.md](MODERATION.md).

The plan for online payments, commission splits and their corner cases is in [PAYMENTS.md](PAYMENTS.md). Payments are built but switched off; to turn them on, follow [PAYMENTS-LATER.md](PAYMENTS-LATER.md).

**Lab (Admin → Lab):** a private area for personal study resources, managed by admins and optionally shared read-only with parents (see below). Files are stored in the private Supabase bucket `lab` (created by `supabase/migrations/20261103000000_lab_storage.sql`), grouped into folders by subject. Artists and visitors can't see it.
- **Interactive HTML pages** work: upload the `.html` file together with any CSS, script or image files it uses (select them all at once), and **Open** runs it. Single-file pages (everything inside the `.html`) are simplest.
- **Open** gives a private link valid for 2 hours that covers that subject folder, so the page's own files load. The link works without signing in, so don't share it.
- **Pages run sealed off from the site** (sandboxed), so they can't read the admin session, but also can't save progress in the browser (localStorage).
- **Re-uploading** a file with the same name replaces it.
- **Uploads through the admin** are limited to 4 MB per batch; upload bigger files (up to 50 MB) in Supabase → Storage → `lab`. Keep a page's files in one folder, with no sub-folders.
- **Local mock mode** saves files in `.data/lab`.

**Lab for parents (`/lab`):** parents join with their email and open the resources. Each parent has their own sign-in, so you can see who joined.
- **Setup:** run `supabase/migrations/20261130000000_lab_members.sql` and set the **Magic Link** email template (DEPLOYMENT.md, section 1.7). Then share the link `https://<your-site>/lab`.
- **Joining:** anyone can join, instantly. The form asks for the parent's name, email, their child's age ranges (optional) and city (optional), and a tick to confirm they're a parent or guardian, 18 or over. Children use a parent's sign-in; nothing about children is stored.
- **Signing in:** no password. Parents type their email and click the link they're sent; it works once and expires in about an hour. They stay signed in on that device for weeks. Joining with an email that already joined just sends a new link and doesn't change the details.
- **What parents can do:** see the files by subject and **Open** them. They can't upload, delete, or reach the admin. Supporting files of a page (CSS, scripts, fonts) are hidden from the list but still load.
- **Admin → Lab members** lists each parent with their child's age ranges, city, join date and last visit (saved at most once an hour), and how many visited in the last 7 days.
  - **Remove** ends their access straight away and deletes their details (and their login, unless it's also an artist or admin login). They can join again.
  - **Block** does the same and adds the email to the block list, so they can't rejoin. Unblock as in [MODERATION.md](MODERATION.md).
- **Parents can leave** with "Leave the Lab and delete my details" at the bottom of the Lab page.
- Limits per connection: 3 joins an hour, and 5 sign-in emails every 15 minutes. The sign-in form never says whether an email has joined.
- Admins can open `/lab` too, to see what parents see.
- **Local mock mode** sends no emails: joining or entering a member's email signs you in straight away.
