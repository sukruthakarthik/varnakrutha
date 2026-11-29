import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { seedArtists, seedArtworks } from "@/data/seed";
import type { ArtistProfileInput } from "@/features/artists/schemas";
import type { Artist, ArtistApplication, Artwork, BlockedEmail, Inquiry, LabMember, Order, OrderEvent } from "@/types";

/** A local stand-in for a Supabase login, created when an application is accepted. */
export interface MockAccount {
  email: string;
  /** scrypt, as produced by hashPassword() in lib/auth/password. */
  passwordHash: string;
  artistId: string;
  createdAt: string;
}

export interface MockDb {
  artists: Artist[];
  artworks: Artwork[];
  inquiries: Inquiry[];
  profileReviews: { artistId: string; profile: ArtistProfileInput; submittedAt: string }[];
  applications: ArtistApplication[];
  accounts: MockAccount[];
  blockedEmails: BlockedEmail[];
  orders: Order[];
  orderEvents: OrderEvent[];
  /** Razorpay webhook event ids already handled. */
  webhookEvents: string[];
  /** Parents who joined the shared Lab (/lab). */
  labMembers: LabMember[];
  /** Old artist addresses that redirect to the new one, e.g. "dhyan-k-shetty" → the artist now at "dhyankshetty". */
  artistSlugRedirects: { oldSlug: string; artistId: string }[];
}

const DB_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DB_DIR, "db.json");

// Survives dev hot-reloads so edits made in the admin aren't lost between requests.
const globalStore = globalThis as unknown as {
  __mockDb?: Promise<MockDb>;
  __mockDbWrite?: Promise<void>;
  __mockDbWarned?: boolean;
};

async function load(): Promise<MockDb> {
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const db = JSON.parse(raw) as MockDb;
    // Databases saved before the About fields existed lack them; fill them from the seed.
    db.artists = db.artists.map((a) => {
      const seed = seedArtists.find((s) => s.id === a.id);
      // The home-page layout choice was replaced by the cover painting.
      const rest: Artist & { heroLayout?: string } = { ...a };
      delete rest.heroLayout;
      return {
        ...rest,
        tagline: a.tagline === undefined ? (seed?.tagline ?? null) : a.tagline,
        coverArtworkId: a.coverArtworkId ?? null,
        journey: a.journey ?? seed?.journey ?? [],
        inspiration: a.inspiration ?? seed?.inspiration ?? [],
        skills: a.skills ?? seed?.skills ?? [],
        techniques: a.techniques ?? seed?.techniques ?? [],
        approvedAt: a.approvedAt === undefined ? a.createdAt : a.approvedAt,
      };
    });
    db.profileReviews ??= [];
    db.applications = (db.applications ?? []).map((a) => ({ ...a, artistId: a.artistId ?? null }));
    db.accounts ??= [];
    db.blockedEmails ??= [];
    // Older saves stored a single `category`; turn it into the `categories` list.
    db.artworks = db.artworks.map((a) => {
      const { category, ...rest } = a as Artwork & { category?: Artwork["categories"][number] };
      return {
        ...rest,
        shippingFee: a.shippingFee ?? null,
        categories: a.categories ?? [category ?? "other"],
        pixelWidth: a.pixelWidth ?? null,
        pixelHeight: a.pixelHeight ?? null,
      };
    });
    db.orders ??= [];
    db.orderEvents ??= [];
    db.webhookEvents ??= [];
    db.labMembers ??= [];
    db.artistSlugRedirects ??= [];
    // Artist addresses no longer have hyphens ("dhyan-k-shetty" → "dhyankshetty"); the old one redirects.
    for (const artist of db.artists) {
      const next = artist.slug.replace(/-/g, "");
      if (next === artist.slug || db.artists.some((a) => a.slug === next)) continue;
      db.artistSlugRedirects.push({ oldSlug: artist.slug, artistId: artist.id });
      artist.slug = next;
    }
    return db;
  } catch {
    return structuredClone({ artists: seedArtists, artworks: seedArtworks, inquiries: [], profileReviews: [], applications: [], accounts: [], blockedEmails: [], orders: [], orderEvents: [], webhookEvents: [], labMembers: [], artistSlugRedirects: [] });
  }
}

export function getMockDb(): Promise<MockDb> {
  globalStore.__mockDb ??= load();
  return globalStore.__mockDb;
}

export function persistMockDb(db: MockDb): Promise<void> {
  const previous = globalStore.__mockDbWrite ?? Promise.resolve();
  globalStore.__mockDbWrite = previous.then(async () => {
    try {
      await fs.mkdir(DB_DIR, { recursive: true });
      const tmp = `${DB_PATH}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
      await fs.rename(tmp, DB_PATH);
    } catch (error) {
      // Read-only filesystems (e.g. Vercel) keep changes in memory only.
      if (!globalStore.__mockDbWarned) {
        globalStore.__mockDbWarned = true;
        console.warn("[mock-db] Could not persist to disk; changes are in-memory only.", error);
      }
    }
  });
  return globalStore.__mockDbWrite;
}
