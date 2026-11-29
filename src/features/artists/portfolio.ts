import type { Artist, Artwork } from "@/types";

/**
 * The painting behind an artist's name at the top of their portfolio (and on their "Meet the artists" card):
 * the one they chose, else their newest featured work, else their newest work.
 * `artworks` must be the artist's own visible works, newest first; a chosen cover that has since been
 * hidden, deleted or reassigned simply falls back.
 */
export function pickCoverArtwork(artist: Pick<Artist, "coverArtworkId">, artworks: Artwork[]): Artwork | undefined {
  return (
    (artist.coverArtworkId ? artworks.find((a) => a.id === artist.coverArtworkId) : undefined) ??
    artworks.find((a) => a.featured) ??
    artworks[0]
  );
}

/**
 * Featured works for the Varnakrutha home page, shared fairly: up to `perArtist` from each artist (their
 * own featured choices, newest first), `total` in all. Nobody curates it, and no artist can fill it alone.
 * Falls back to the newest works when nobody has featured anything.
 */
export function homeFeatured(artworks: Artwork[], { perArtist = 2, total = 6 } = {}): Artwork[] {
  const taken = new Map<string, number>();
  const picks: Artwork[] = [];
  for (const artwork of artworks.filter((a) => a.featured)) {
    const count = taken.get(artwork.artistId) ?? 0;
    if (count >= perArtist) continue;
    taken.set(artwork.artistId, count + 1);
    picks.push(artwork);
    if (picks.length === total) break;
  }
  return picks.length > 0 ? picks : artworks.slice(0, Math.min(total, 3));
}
