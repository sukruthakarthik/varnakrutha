import type { Availability, Category } from "@/types";

export const CATEGORY_META: Record<
  Category,
  { label: string; storageFolder: string; description: string }
> = {
  heritage: {
    label: "Heritage",
    storageFolder: "heritage",
    description: "Monuments, ruins and living history of India.",
  },
  "temple-art": {
    label: "Temple Art",
    storageFolder: "temple-art",
    description: "Gopurams, sculptures and sacred architecture.",
  },
  landscape: {
    label: "Landscape",
    storageFolder: "landscapes",
    description: "Hills, rivers, skies and quiet horizons.",
  },
  watercolor: {
    label: "Watercolor",
    storageFolder: "watercolor",
    description: "Luminous washes and layered transparency.",
  },
  acrylic: {
    label: "Acrylic",
    storageFolder: "acrylic",
    description: "Bold colour and rich, textured surfaces.",
  },
  sketches: {
    label: "Sketches",
    storageFolder: "sketches",
    description: "Pencil, ink and on-location studies.",
  },
  digital: {
    label: "Digital",
    storageFolder: "digital",
    description: "Works painted and drawn on screen.",
  },
  abstract: {
    label: "Abstract",
    storageFolder: "abstract",
    description: "Colour, shape and feeling beyond the literal.",
  },
  other: {
    label: "Other",
    storageFolder: "other",
    description: "Experiments and creative expressions.",
  },
};

/** Readable labels for a list of categories, e.g. "Digital, Abstract". */
export function categoryLabels(categories: readonly Category[]): string {
  return categories.map((c) => CATEGORY_META[c].label).join(", ");
}

export const AVAILABILITY_META: Record<Availability, { label: string }> = {
  available: { label: "Available" },
  reserved: { label: "Reserved" },
  sold: { label: "Sold" },
};

export const CURRENCY = "INR";

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
// Vercel rejects function request bodies over 4.5 MB, so uploads stay safely below that.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGE_LABEL = "4 MB";

export const STORAGE_BUCKET = "artworks";

/** Most photos one artwork can have. */
export const MAX_ARTWORK_IMAGES = 20;

/** Deleted artworks older than this are removed by "Clean up" in Deleted items. */
export const BIN_RETENTION_DAYS = 30;

/**
 * Most works an artist can keep hidden from the site, so Varnakrutha isn't used as private storage.
 * Platform admins have no limit. Also enforced in the database (20261130030000_hidden_limit.sql).
 */
export const MAX_HIDDEN_ARTWORKS = 10;

/** The tagline sits beside the home page hero artwork, so it must stay short. */
export const TAGLINE_MAX_LENGTH = 80;

/** Minimum length for passwords artists choose for their accounts. */
export const MIN_PASSWORD_LENGTH = 10;

/** Applicants are promised a reply within this many days (join page and thank-you message). */
export const APPLICATION_REPLY_DAYS = 7;
