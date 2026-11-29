import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { SectionHeading } from "@/components/common/section-heading";
import { ArtistStory } from "@/features/artists/components/artist-story";
import { PortfolioHero } from "@/features/artists/components/portfolio-hero";
import { pickCoverArtwork } from "@/features/artists/portfolio";
import { ArtworkCard } from "@/features/artworks/components/artwork-card";
import { GalleryExplorer } from "@/features/artworks/components/gallery-explorer";
import { artistBrand, artistPath, defaultOpenGraph, isSiteArtist, siteConfig } from "@/lib/site";
import { findArtistSlugRedirect, getPublicDataSource, getPublishedArtist } from "@/services";
import { truncate } from "@/utils/format";
import GalleryLoading from "../../gallery/loading";

export const revalidate = 3600;

type Props = { params: Promise<{ artist: string }> };

// Rendered on first visit, then cached; newly approved artists appear without a rebuild.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const artist = await getPublishedArtist((await params).artist);
  if (!artist) return { title: "Artist not found", robots: { index: false } };
  const description = truncate(artist.bio ?? `Original artworks by ${artist.name}.`, 160);
  const url = artistPath(artist.slug);
  return {
    title: `${artistBrand(artist.name)} — ${artist.name}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...defaultOpenGraph,
      type: "profile",
      url,
      title: `${artistBrand(artist.name)} | ${siteConfig.name}`,
      description,
      ...(artist.profileImage ? { images: [{ url: artist.profileImage, alt: artist.name }] } : {}),
    },
  };
}

/**
 * An artist's portfolio: their chosen painting behind their name, their featured works, all their works,
 * then their story with their photo.
 */
export default async function ArtistPage({ params }: Props) {
  const slug = (await params).artist;
  const artist = await getPublishedArtist(slug);
  if (!artist) {
    // Old addresses (e.g. /artists/dhyan-k-shetty) move to the new one.
    const moved = await findArtistSlugRedirect(slug);
    if (moved) permanentRedirect(artistPath(moved));
    notFound();
  }

  const artworks = await (await getPublicDataSource()).artworks.list({ artistId: artist.id });
  const cover = pickCoverArtwork(artist, artworks);
  // Every featured work, including the one behind the name at the top.
  const featured = artworks.filter((a) => a.featured);
  const credit = { name: artist.name, slug: artist.slug };
  const contactHref = isSiteArtist(artist.slug) ? "/contact" : `/contact?artist=${encodeURIComponent(artist.slug)}`;

  return (
    <>
      <PortfolioHero artist={artist} cover={cover} contactHref={contactHref} />

      {featured.length > 0 && (
        <section className="container-page py-20 md:py-28" aria-labelledby="featured-heading">
          <SectionHeading id="featured-heading" eyebrow="Selected works" title="Featured" className="reveal mb-12" />
          <ul className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((a) => (
              <li key={a.id}>
                <ArtworkCard artwork={a} artist={credit} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        id="works"
        className="container-page scroll-mt-24 space-y-10 py-16 md:py-20"
        aria-labelledby="works-heading"
      >
        <h2 id="works-heading" className="text-4xl md:text-5xl">
          All works by <span className="italic">{artist.name}</span>
        </h2>
        <Suspense fallback={<GalleryLoading />}>
          <GalleryExplorer artworks={artworks} artists={[{ id: artist.id, name: artist.name, slug: artist.slug }]} />
        </Suspense>
      </section>

      <div className="py-16 md:py-24">
        <ArtistStory artist={artist} />
      </div>
    </>
  );
}
