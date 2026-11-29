# Artwork form, image storage and sold works

Notes from a planning conversation on 28–29 November 2026.

## 1. Artwork form changes (done)

Changed in `src/features/admin/components/artwork-form.tsx` and `src/features/admin/components/image-manager.tsx`. These have not been type-checked yet (no Node.js on the dev machine), so run a build before pushing.

### Placeholders

**Short description:**

> One or two lines shown on the artwork card, e.g. A quiet morning at the Hampi temple steps, painted in soft ochres and blues.

**Story behind the artwork** (three guiding questions, one per line):

> What inspired this piece? Where were you, and what caught your eye?
> How did you make it: the technique, materials, or anything unusual about the process?
> What do you hope people feel or notice when they look at it?

### Renames

- The submit button for a new artwork now says **"Add artwork"** instead of "Create artwork".
- The confirmation message says "Artwork added" instead of "Artwork created".
- The upload button says **"Upload photos"** instead of "Upload images".

### Multiple photos

**At least one photo is required; more are optional.** Uploading several photos was already supported: up to 20 per artwork, selected all at once, with reordering. The public page shows them as a gallery with thumbnails and a full-screen viewer.

**The first photo is the cover** (changed 30 November 2026). The separate ★ cover button is gone:
- Each thumbnail shows its position (1, 2, 3…), and photo 1 is marked "Cover".
- ← → move a photo one step; « moves it straight to first.
- The gallery card and the artwork page now always open on the same photo. Before, a starred cover that wasn't first showed on the card, but the page opened on photo 1.
- Older artworks keep their cover: opening one in the editor moves its starred photo to position 1.

To make this easier to discover, the help text under the upload button now says that several photos can be selected and suggests which shots help: the full piece, close-ups of detail or texture, and the work framed or on a wall.

### Sizes in inches

The form asks for **width and height in inches** (decimals allowed). They're still **stored in centimetres**, converted on save (`inchesToCm` / `cmToInches` in `src/utils/format.ts`), so "View on a wall" and existing data keep working. The artwork page shows both, inches first: "12 × 16 in (30.5 × 40.6 cm)".

**Check existing artworks:** anything entered before this change was saved as centimetres. If someone typed inches into the old "cm" boxes, that painting now shows about 2.5 times too small. Open it and re-enter the size in inches.

### New categories

Added **Digital** and **Abstract**, which appear in the form and gallery filters. This needs three things to match:

- `src/types/index.ts`: the category list.
- `src/lib/constants.ts`: the label, storage folder and description for each.
- `supabase/migrations/20261129000000_more_categories.sql`: adds both to the database's category list. **Run this migration before deploying**, or saving an artwork in either category will fail.

The 20-photo limit is now also checked while uploading: if someone picks more photos than there's room for, only the first ones are added and a message explains why. The limit is `MAX_ARTWORK_IMAGES` in `src/lib/constants.ts`.

## 2. Image storage

### Where photos go

Photos are stored in **Supabase Storage**, not the database. The database only holds each photo's web address, which is tiny, so the database won't fill up. The limit to watch is Storage:

| Plan | Storage included | About how many photos (at ~500 KB each) |
|---|---|---|
| Free | 1 GB | ~2,000 (about 400 paintings at 5 photos each) |
| Pro ($25/month) | 100 GB | ~200,000 |

### Compression already happens automatically

`src/lib/image-compression.ts` compresses every photo in the browser before upload:

- Longest side reduced to at most **2400px**.
- Converted to **WebP** at 85% quality (JPEG on browsers that can't make WebP).
- Capped at **4 MB**, lowering quality further if needed.
- Location (GPS) data removed.

A typical 5–10 MB phone photo becomes about **300–800 KB**. The upload message shows the saving, e.g. "3 images uploaded · 18.4 MB → 1.6 MB".

**Decision:** no "compressed upload" option. Artists shouldn't have to make technical choices, and leaving the option off would only allow bigger files.

**Optional tweak:** lowering the limit from 2400px to 2000px would cut file size by about 30%, with little visible difference on screen.

### Leftover files (mostly fixed)

Removing a photo used to leave its file in Storage, and deleting an artwork left all of its files. Now:

- **Removing a photo and saving** the artwork deletes that file. Cancelling the edit keeps it.
- **Deleting an artwork** moves it to Deleted items with its photos (section 4). Its files are deleted only when it's deleted for good.

**Still left behind:** a photo uploaded while editing and then removed (or the edit cancelled) before saving, because the server never learns about it. These are rare and small; a "find unused files" scan could clear them later.

## 4. Deleted items (built)

Decided 29 November 2026: whole artworks only, 30 days, cleared by hand (no scheduled job).

- **Delete** on the Artworks page moves the artwork to **Deleted items**. It disappears from the site straight away (gallery, artwork page, contact form, checkout), and the database also hides it from visitors. The confirmation toast has an **Undo** button.
- **Deleted items** (`/admin/artworks/bin`, linked from the Artworks page) lists them with the date deleted:
  - **Restore** puts it back exactly as it was.
  - **Delete forever** deletes it and its photos.
  - **Clean up** deletes everything deleted more than 30 days ago (`BIN_RETENTION_DAYS` in `src/lib/constants.ts`).
  - **Empty bin** deletes everything in it.
- Nothing is deleted automatically. Items older than 30 days are marked "ready to clean up" and stay until someone clicks Clean up or Empty bin.
- A binned artwork keeps its web address, so a new artwork can't use the same one until it's deleted for good. It can't be edited until it's restored.
- Artworks with an open order can't be deleted (as before), and are skipped by Clean up and Empty bin.
- Single photos removed while editing don't go to the bin; they're deleted when the artwork is saved.
- **Database:** `supabase/migrations/20261129010000_deleted_items.sql` adds `deleted_at` and updates the visitor rule. **Run it before deploying**: the new code asks for this column, so without it artwork pages fail to load.

## 3. Sold paintings (planned, not built)

### What happens today

- A sold painting stays on the site with a "Sold" badge.
- Its price is hidden (`artwork-page.tsx`, line 79) and left out of the search-engine data (line 96).
- The "Enquire About Purchase" button is hidden, and the page says: *"This work has found a home. Get in touch about similar pieces or a commission."*
- All of its photos stay in Storage.

### Decisions

- **Keep sold paintings on the site.** They show buyers the artist's work sells, they lead to commission enquiries ("can you paint something similar?"), and their pages bring in search traffic.
- **No black and white.** Colour is the artwork, and greyscale makes it look damaged or deleted. Use a label instead:
  - Gallery cards: a "Sold" ribbon in the corner and a slight fade.
  - Artwork page: full colour, as now.
- **Add a separate sold works list.** Call it "Sold Works" or "Collected Works":
  - Each artist page links to that artist's sold works.
  - The main gallery shows available paintings by default, with a link to sold works at the bottom.
  - Cards show the "Sold" ribbon and no price, and open the normal artwork page.
- **The price stays hidden after a sale.** This already works.
- **"Enquire About Purchase" shows whenever a painting isn't sold, with or without a price.** This already works. The online Buy button only appears for priced works.

### Proposed additions

- **"Price on request" (built 30 November 2026):** unsold paintings without a price show "Price on request" in the Price row instead of leaving the row out, so buyers know to use the Enquire button.
- ~~Fewer photos after a sale~~ and ~~greyscale copies~~: **decided against.** Deleting can't be undone and the detail photos still help sell commissions. Greyscale only saves about 10–25% because colour is a small part of a WebP file.
- **Shrink, don't delete (built, run only when needed):** see "Shrink tool" below.
- **Gallery ordering:** show sold works after available ones, and add an "Available only" filter.
- **"Hide from site" (built 30 November 2026):** the "On site / Hidden" button on each row of Admin → Artworks (it shows the current state; click to switch).
  - A hidden work stays in the admin list, faded, with a "Hidden" label.
  - Visitors can't see, open, enquire about or buy it, and search engines drop it.
  - The same button shows it again. Nothing is deleted.
  - Works with an open order can't be hidden.
  - It can still be recorded as a private sale in Orders.
  - **In the list**, a hidden row is greyed out and its Availability menu is locked, so it isn't changed by accident. The On site / Hidden, Edit and Delete buttons still work.
  - **Edit stays fully open** for hidden works, availability included, with a note at the top that the work is hidden. Finishing a work before showing it is the main reason to hide one.
  - **Several at once:** tick works (or the box at the top for all), then **Hide from site** or **Show on site**. Works that can't be hidden are skipped and named in the message.
  - **Limit:** an artist can keep up to **10** works hidden (`MAX_HIDDEN_ARTWORKS` in `src/lib/constants.ts`), so the site isn't used as private storage. Works in Deleted items don't count. Platform admins have no limit. The Artworks page shows "Hidden: 3 of 10". The database enforces it too (`20261130030000_hidden_limit.sql`).
  - **Admin → Artists** (platform admins only): each artist's works on the site, hidden ("3 of 10", flagged at the limit) and sold.

### Shrink tool

Kept ready for when Storage gets close to the plan limit. Check usage now and then in the Supabase dashboard (Storage). When it passes about 70% of the plan, run this.

- **Where:** `/admin/artworks/shrink-sold`. It isn't in the sidebar; type the address. Platform admins only (artists get a 404).
- **What it does:** re-saves every photo of the signed-in admin's **sold** works at 1200px (or 1600px), in full colour, swaps the new copies in (same order and cover), and deletes the full-size originals. About 75% smaller at 1200px.
- **Safe to re-run:** photos that wouldn't shrink by at least 15% are skipped, so already-shrunk works are left alone.
- **Runs in the browser**, using the same compression as normal uploads, so it needs no extra packages and isn't limited by server time limits. Keep the tab open until it finishes. It lists each artwork as it goes.
- **Can't be undone:** keep your own copies of the full-size originals.
- **Limits:** it only covers the signed-in admin's own artist. Artworks with an open order are skipped.
- **Code:** `src/features/admin/components/shrink-sold-photos.tsx`, the page in `src/app/admin/(dashboard)/artworks/shrink-sold/`, the `replaceArtworkImages` action in `src/features/artworks/actions.ts`, and `deleteArtworkImages` in both storage services (Supabase and mock). The mock version never deletes the bundled seed images.

### Order to build

1. ~~Clean up orphaned files~~ (done, see section 2) and ~~Deleted items~~ (done, section 4).
2. Sold ribbon, sold works list, gallery ordering, filter, and "Price on request".
3. "Hide from site" option.

## Before deploying all of this

Run these in Supabase (SQL editor), in order, then deploy:

1. `supabase/migrations/20261129000000_more_categories.sql`
2. `supabase/migrations/20261129010000_deleted_items.sql`
3. `supabase/migrations/20261130000000_lab_members.sql`
4. `supabase/migrations/20261130010000_hidden_artworks.sql`
5. `supabase/migrations/20261130020000_artist_portfolio.sql`: adds the cover painting, removes hyphens from artist addresses (old ones redirect), and lets artists delete photos left in their old folder.
6. `supabase/migrations/20261130030000_hidden_limit.sql`: limits artists to 10 hidden works.

(Plus the migration for multiple categories and pixel sizes, if it isn't already applied.)

Then run `npm run typecheck` and `npm run build` on a machine with Node.js. None of this has been type-checked yet.

### Decided

- Sold works' photos are never deleted automatically. They're only shrunk, and only when someone runs the shrink tool.
