"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, type ActionResult } from "@/lib/action-result";
import { requireAdminAction, type AdminContext } from "@/lib/auth";
import { BIN_RETENTION_DAYS, MAX_ARTWORK_IMAGES, MAX_HIDDEN_ARTWORKS } from "@/lib/constants";
import { artworkHasOpenOrder } from "@/services/orders";
import { RepositoryError } from "@/services/types";
import { AVAILABILITY, CATEGORIES, type Artwork, type Availability } from "@/types";
import { artworkInputSchema, type ArtworkFormValues, type ArtworkInput } from "./schemas";

const idSchema = z.string().uuid();
const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);

function revalidatePublic() {
  revalidatePath("/", "layout");
}

const OPEN_ORDER_MESSAGE =
  "This painting has an open order (someone is paying or it's awaiting delivery). Wait until it's completed or cancelled.";

async function assertOwnership(id: string, { allowBinned = false } = {}) {
  const admin = await requireAdminAction();
  const artwork = await admin.dataSource.artworks.getById(idSchema.parse(id));
  if (!artwork || artwork.artistId !== admin.artist.id) throw new Error("Artwork not found");
  if (artwork.deletedAt && !allowBinned) {
    throw new RepositoryError("This artwork is in Deleted items. Restore it first.", "invalid");
  }
  return { admin, artwork };
}

/** Every stored file an artwork points at: its photos and its cover. */
function artworkFiles(artwork: Pick<Artwork, "images" | "coverImage">): string[] {
  const urls = artwork.images.map((i) => i.imageUrl);
  if (artwork.coverImage) urls.push(artwork.coverImage);
  return [...new Set(urls)];
}

/** Best effort: the artwork no longer uses these files, so a failure only leaves them behind in storage. */
async function deleteFiles(admin: AdminContext, urls: string[]) {
  if (urls.length === 0) return;
  try {
    // Photos uploaded before the artist's address changed are in their old folder.
    const slugs = [admin.artist.slug, ...(await admin.dataSource.artists.oldSlugs(admin.artist.id))];
    await admin.dataSource.storage.deleteArtworkImages(slugs, urls);
  } catch (error) {
    console.error("Couldn't delete artwork images from storage", error);
  }
}

export async function listAdminArtworks(): Promise<Artwork[]> {
  const admin = await requireAdminAction();
  return admin.dataSource.artworks.list({ artistId: admin.artist.id, includeHidden: true });
}

export async function createArtwork(values: ArtworkFormValues): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdminAction();
    const parsed = artworkInputSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, error: "Invalid artwork details", fieldErrors: parsed.error.flatten().fieldErrors };
    }
    const artwork = await admin.dataSource.artworks.create(admin.artist.id, parsed.data);
    revalidatePublic();
    return { ok: true, data: { id: artwork.id } };
  } catch (error) {
    return actionError(error);
  }
}

export async function updateArtwork(
  id: string,
  values: ArtworkFormValues,
): Promise<ActionResult<{ id: string }>> {
  try {
    const { admin, artwork } = await assertOwnership(id);
    // The order's amounts were fixed at checkout; changing price or details mid-sale would confuse the buyer.
    if (await artworkHasOpenOrder(id)) return { ok: false, error: OPEN_ORDER_MESSAGE };
    const parsed = artworkInputSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, error: "Invalid artwork details", fieldErrors: parsed.error.flatten().fieldErrors };
    }
    await admin.dataSource.artworks.update(id, parsed.data);
    revalidatePublic();
    // Photos removed in the form are deleted from storage once the change is saved.
    const kept = new Set([...parsed.data.images, ...(parsed.data.coverImage ? [parsed.data.coverImage] : [])]);
    await deleteFiles(admin, artworkFiles(artwork).filter((url) => !kept.has(url)));
    return { ok: true, data: { id } };
  } catch (error) {
    return actionError(error);
  }
}

export async function setArtworkAvailability(
  id: string,
  availability: Availability,
): Promise<ActionResult> {
  try {
    const { admin } = await assertOwnership(id);
    if (await artworkHasOpenOrder(id)) return { ok: false, error: OPEN_ORDER_MESSAGE };
    await admin.dataSource.artworks.setAvailability(id, z.enum(AVAILABILITY).parse(availability));
    revalidatePublic();
    return { ok: true, data: undefined };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * "Hide from site" / "Show on site". A hidden artwork stays in the artist's admin, unchanged, but visitors
 * can't see, open, enquire about or buy it.
 */
export async function setArtworkHidden(id: string, hidden: boolean): Promise<ActionResult> {
  try {
    const { admin, artwork } = await assertOwnership(id);
    const { skipped } = await changeHidden(admin, [artwork], z.boolean().parse(hidden));
    const [problem] = skipped;
    if (problem) return { ok: false, error: problem.reason };
    return { ok: true, data: undefined };
  } catch (error) {
    return actionError(error);
  }
}

const HIDDEN_LIMIT_MESSAGE = `You can keep up to ${MAX_HIDDEN_ARTWORKS} works hidden. Show or delete one to hide another.`;

export interface HiddenChangeResult {
  changed: string[];
  skipped: { id: string; title: string; reason: string }[];
}

/**
 * Hides or shows the given artworks (already checked to be the admin's own). When hiding, works with an open
 * order are skipped, and artists stop at MAX_HIDDEN_ARTWORKS; platform admins have no limit.
 */
async function changeHidden(admin: AdminContext, artworks: Artwork[], hidden: boolean): Promise<HiddenChangeResult> {
  const result: HiddenChangeResult = { changed: [], skipped: [] };
  let free = Number.POSITIVE_INFINITY;
  if (hidden && !admin.isPlatformAdmin) {
    // Works in Deleted items aren't listed, so they don't count towards the limit.
    const own = await admin.dataSource.artworks.list({ artistId: admin.artist.id, includeHidden: true });
    free = MAX_HIDDEN_ARTWORKS - own.filter((a) => a.hidden).length;
  }
  for (const artwork of artworks) {
    if (Boolean(artwork.hidden) === hidden) continue;
    if (hidden) {
      // Hiding mid-sale would leave the buyer with an order for a painting they can no longer see.
      if (await artworkHasOpenOrder(artwork.id)) {
        result.skipped.push({ id: artwork.id, title: artwork.title, reason: OPEN_ORDER_MESSAGE });
        continue;
      }
      if (free <= 0) {
        result.skipped.push({ id: artwork.id, title: artwork.title, reason: HIDDEN_LIMIT_MESSAGE });
        continue;
      }
      free -= 1;
    }
    await admin.dataSource.artworks.setHidden(artwork.id, hidden);
    result.changed.push(artwork.id);
  }
  if (result.changed.length > 0) revalidatePublic();
  return result;
}

/** Hides or shows several artworks at once (ticked on the Artworks page). */
export async function setArtworksHidden(ids: string[], hidden: boolean): Promise<ActionResult<HiddenChangeResult>> {
  try {
    const admin = await requireAdminAction();
    const parsedIds = z.array(idSchema).min(1).max(500).parse(ids);
    const found = await Promise.all([...new Set(parsedIds)].map((id) => admin.dataSource.artworks.getById(id)));
    // Only the admin's own works, and not ones in Deleted items (those must be restored first).
    const own = found.filter((a): a is Artwork => Boolean(a && a.artistId === admin.artist.id && !a.deletedAt));
    return { ok: true, data: await changeHidden(admin, own, z.boolean().parse(hidden)) };
  } catch (error) {
    return actionError(error);
  }
}

/** Moves the artwork to Deleted items: hidden from the site, restorable until the bin is emptied. */
export async function deleteArtwork(id: string): Promise<ActionResult> {
  try {
    const { admin } = await assertOwnership(id);
    if (await artworkHasOpenOrder(id)) return { ok: false, error: OPEN_ORDER_MESSAGE };
    await admin.dataSource.artworks.moveToBin(id);
    revalidatePublic();
    return { ok: true, data: undefined };
  } catch (error) {
    return actionError(error);
  }
}

export async function listBinnedArtworks(): Promise<Artwork[]> {
  const admin = await requireAdminAction();
  return admin.dataSource.artworks.list({ artistId: admin.artist.id, inBin: true });
}

export async function restoreArtwork(id: string): Promise<ActionResult> {
  try {
    const { admin, artwork } = await assertOwnership(id, { allowBinned: true });
    if (!artwork.deletedAt) return { ok: true, data: undefined };
    await admin.dataSource.artworks.restore(id);
    revalidatePublic();
    return { ok: true, data: undefined };
  } catch (error) {
    return actionError(error);
  }
}

async function deleteForever(admin: AdminContext, artwork: Artwork) {
  await admin.dataSource.artworks.delete(artwork.id);
  await deleteFiles(admin, artworkFiles(artwork));
}

/** Permanently deletes one artwork from Deleted items, with its photos. */
export async function deleteArtworkForever(id: string): Promise<ActionResult> {
  try {
    const { admin, artwork } = await assertOwnership(id, { allowBinned: true });
    if (!artwork.deletedAt) return { ok: false, error: "Move the artwork to Deleted items first." };
    if (await artworkHasOpenOrder(id)) return { ok: false, error: OPEN_ORDER_MESSAGE };
    await deleteForever(admin, artwork);
    return { ok: true, data: undefined };
  } catch (error) {
    return actionError(error);
  }
}

/**
 * Permanently deletes artworks in Deleted items, with their photos:
 * "old" = only those deleted more than BIN_RETENTION_DAYS ago (Clean up), "all" = everything (Empty bin).
 */
export async function emptyBin(scope: "old" | "all"): Promise<ActionResult<{ deleted: number }>> {
  try {
    const admin = await requireAdminAction();
    const all = z.enum(["old", "all"]).parse(scope) === "all";
    const cutoff = Date.now() - BIN_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const binned = await admin.dataSource.artworks.list({ artistId: admin.artist.id, inBin: true });
    const targets = binned.filter((a) => all || new Date(a.deletedAt ?? 0).getTime() < cutoff);
    let deleted = 0;
    for (const artwork of targets) {
      if (await artworkHasOpenOrder(artwork.id)) continue;
      await deleteForever(admin, artwork);
      deleted += 1;
    }
    return { ok: true, data: { deleted } };
  } catch (error) {
    return actionError(error);
  }
}

const replacementsSchema = z
  .array(z.object({ from: z.string().min(1).max(1000), to: z.string().min(1).max(1000) }))
  .min(1)
  .max(MAX_ARTWORK_IMAGES);

/**
 * Points an artwork at new copies of its photos (e.g. smaller versions made by the shrink tool),
 * keeping their order and cover, then deletes the old files from storage.
 */
export async function replaceArtworkImages(
  id: string,
  replacements: { from: string; to: string }[],
): Promise<ActionResult<{ replaced: number }>> {
  try {
    const { admin, artwork } = await assertOwnership(id);
    if (await artworkHasOpenOrder(id)) return { ok: false, error: OPEN_ORDER_MESSAGE };
    const swaps = new Map(replacementsSchema.parse(replacements).map((r) => [r.from, r.to]));
    const current = artwork.images.map((i) => i.imageUrl);
    for (const [from, to] of swaps) {
      if (!current.includes(from)) return { ok: false, error: "This artwork's photos changed. Reload and try again." };
      if (!to.includes(`/${admin.artist.slug}/`)) return { ok: false, error: "Invalid replacement photo" };
    }

    const swap = (url: string) => swaps.get(url) ?? url;
    const common = {
      title: artwork.title,
      slug: artwork.slug,
      description: artwork.description,
      story: artwork.story,
      year: artwork.year,
      medium: artwork.medium,
      categories: artwork.categories,
      price: artwork.price,
      shippingFee: artwork.shippingFee,
      availability: artwork.availability,
      featured: artwork.featured,
      coverImage: artwork.coverImage ? swap(artwork.coverImage) : null,
      images: current.map(swap),
    };
    // Same rule as the artwork form: digital works keep pixel sizes, originals keep their physical size.
    const input: ArtworkInput = artwork.categories.includes("digital")
      ? { ...common, width: null, height: null, pixelWidth: artwork.pixelWidth, pixelHeight: artwork.pixelHeight }
      : { ...common, width: artwork.width, height: artwork.height, pixelWidth: null, pixelHeight: null };
    await admin.dataSource.artworks.update(id, input);
    revalidatePublic();

    await deleteFiles(admin, [...swaps.keys()]);
    return { ok: true, data: { replaced: swaps.size } };
  } catch (error) {
    return actionError(error);
  }
}

export async function uploadArtworkImage(formData: FormData): Promise<ActionResult<{ url: string }>> {
  try {
    const admin = await requireAdminAction();
    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "No file provided" };
    const category = z.enum(CATEGORIES).parse(formData.get("category"));
    const artworkSlug = slugSchema.parse(formData.get("slug"));
    const url = await admin.dataSource.storage.uploadArtworkImage({
      artistSlug: admin.artist.slug,
      category,
      artworkSlug,
      file,
    });
    return { ok: true, data: { url } };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Set a valid title/slug and category first" };
    return actionError(error, "Upload failed");
  }
}
