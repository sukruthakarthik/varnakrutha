import type { ApplicationInput } from "@/features/applications/schemas";
import type { ArtistProfileInput } from "@/features/artists/schemas";
import type { ArtworkInput } from "@/features/artworks/schemas";
import type { InquiryInput } from "@/features/inquiries/schemas";
import type {
  ApplicationStatus,
  Artist,
  ArtistApplication,
  BlockedEmail,
  Artwork,
  Availability,
  Category,
  Inquiry,
  InquiryStatus,
  InquiryWithArtwork,
} from "@/types";

export interface ArtworkFilters {
  artistId?: string;
  /** Matches artworks that include this category. */
  category?: Category;
  availability?: Availability;
  featured?: boolean;
  limit?: number;
  /** true lists only artworks in Deleted items; otherwise they're left out. */
  inBin?: boolean;
  /**
   * Admin lists only: also include artworks hidden from the site. Public pages leave it unset, so hidden
   * works never appear there. (Deleted items always include hidden works.)
   */
  includeHidden?: boolean;
}

export interface ArtistRepository {
  list(): Promise<Artist[]>;
  getBySlug(slug: string): Promise<Artist | null>;
  getById(id: string): Promise<Artist | null>;
  updateProfile(id: string, input: ArtistProfileInput): Promise<Artist>;
  /** The artist's current address for an old one (e.g. "dhyan-k-shetty" → "dhyankshetty"), or null. */
  findSlugRedirect(oldSlug: string): Promise<string | null>;
  /** The artist's previous addresses; photos uploaded before a rename live under these folders. */
  oldSlugs(artistId: string): Promise<string[]>;
  /** Marks the artist approved, if not already. */
  approve(id: string): Promise<void>;
}

export interface ProfileReview {
  artistId: string;
  artistName: string;
  profile: ArtistProfileInput;
  submittedAt: string;
}

/** Profile changes submitted by artists, waiting for a platform admin to approve. */
export interface ProfileReviewRepository {
  list(): Promise<ProfileReview[]>;
  get(artistId: string): Promise<ProfileReview | null>;
  /** Replaces any earlier submission from the same artist. */
  submit(artistId: string, profile: ArtistProfileInput): Promise<void>;
  delete(artistId: string): Promise<void>;
}

export interface ArtworkRepository {
  /** Leaves out artworks in Deleted items unless `inBin` is set, and hidden ones unless `includeHidden` is. */
  list(filters?: ArtworkFilters): Promise<Artwork[]>;
  /** Public lookup: artworks in Deleted items or hidden from the site are not found. */
  getBySlug(slug: string, artistId?: string): Promise<Artwork | null>;
  /** Also returns artworks in Deleted items (check `deletedAt`), so they can be restored. */
  getById(id: string): Promise<Artwork | null>;
  create(artistId: string, input: ArtworkInput): Promise<Artwork>;
  update(id: string, input: ArtworkInput): Promise<Artwork>;
  setAvailability(id: string, availability: Availability): Promise<void>;
  /** "Hide from site" (true) or "Show on site" (false). */
  setHidden(id: string, hidden: boolean): Promise<void>;
  /** Moves the artwork to Deleted items. */
  moveToBin(id: string): Promise<void>;
  /** Takes the artwork out of Deleted items. */
  restore(id: string): Promise<void>;
  /** Permanently deletes the artwork's record. Its stored photos must be deleted separately. */
  delete(id: string): Promise<void>;
}

export interface InquiryRepository {
  create(artistId: string, input: Omit<InquiryInput, "company">): Promise<Inquiry>;
  /** Every artist's inquiries when `artistId` is omitted. */
  list(artistId?: string): Promise<InquiryWithArtwork[]>;
  setStatus(id: string, status: InquiryStatus): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface ApplicationUpdate {
  status: ApplicationStatus;
  adminNote: string | null;
}

export interface ApplicationRepository {
  create(input: Omit<ApplicationInput, "company" | "originalWork">): Promise<void>;
  list(): Promise<ArtistApplication[]>;
  update(id: string, update: ApplicationUpdate): Promise<void>;
  /** Records that the application was accepted and which artist it created. */
  markAccepted(id: string, artistId: string): Promise<void>;
  delete(id: string): Promise<void>;
}

/** Admin-only. Enquiries and applications from a blocked email are filed as spam (enforced in the database). */
export interface BlocklistRepository {
  list(): Promise<BlockedEmail[]>;
  /** No-op if already blocked. */
  block(email: string, reason: string | null): Promise<void>;
  unblock(email: string): Promise<void>;
}

export interface UploadImageParams {
  artistSlug: string;
  category: Category;
  artworkSlug: string;
  file: File;
}

export interface UploadProfileImageParams {
  artistSlug: string;
  file: File;
}

export interface StorageService {
  /** Returns a publicly accessible URL for the uploaded image. */
  uploadArtworkImage(params: UploadImageParams): Promise<string>;
  /** Stored under <artist-slug>/profile/; returns a publicly accessible URL. */
  uploadProfileImage(params: UploadProfileImageParams): Promise<string>;
  /**
   * Deletes stored artwork images by the URLs uploadArtworkImage returned.
   * `artistSlugs`: the artist's current address and any old ones (their photo folders).
   * URLs outside those folders (e.g. bundled seed images) are ignored. Missing files are not an error.
   */
  deleteArtworkImages(artistSlugs: string[], urls: string[]): Promise<void>;
}

export interface DataSource {
  artists: ArtistRepository;
  profileReviews: ProfileReviewRepository;
  artworks: ArtworkRepository;
  inquiries: InquiryRepository;
  applications: ApplicationRepository;
  blocklist: BlocklistRepository;
  storage: StorageService;
}

export class RepositoryError extends Error {
  constructor(
    message: string,
    public readonly code: "not_found" | "conflict" | "invalid" | "unknown" = "unknown",
  ) {
    super(message);
    this.name = "RepositoryError";
  }
}
