import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "@/components/common/section-heading";
import { Button } from "@/components/ui/button";
import { homeFeatured, pickCoverArtwork } from "@/features/artists/portfolio";
import { ArtworkCard } from "@/features/artworks/components/artwork-card";
import { ArtworkImage } from "@/features/artworks/components/artwork-image";
import { HeroArtwork } from "@/features/artworks/components/hero-artwork";
import { CATEGORY_META } from "@/lib/constants";
import { artistPath, artworkPath, siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import { getPublishedArtists, getPublishedArtworks } from "@/services";
import { CATEGORIES } from "@/types";

export const revalidate = 3600;

/**
 * The Varnakrutha home page. It belongs to the platform, not to any artist: everything on it comes from all
 * approved artists' public works, picked by fixed rules, so no single profile or setting controls it.
 */
export default async function HomePage() {
  const [artists, artworks] = await Promise.all([getPublishedArtists(), getPublishedArtworks()]);
  const artistById = new Map(artists.map((a) => [a.id, a]));
  const credit = (artistId: string) => {
    const artist = artistById.get(artistId);
    return artist ? { name: artist.name, slug: artist.slug } : undefined;
  };

  const featured = homeFeatured(artworks);
  const hero = featured[0];
  const heroArtist = hero ? artistById.get(hero.artistId) : undefined;
  const recent = artworks.slice(0, 8);
  const showcase = artists
    .map((artist) => {
      const own = artworks.filter((a) => a.artistId === artist.id);
      return { artist, count: own.length, cover: pickCoverArtwork(artist, own) };
    })
    .filter((a) => a.count > 0);
  const categories = CATEGORIES.map((c) => ({
    slug: c,
    ...CATEGORY_META[c],
    count: artworks.filter((a) => a.categories.includes(c)).length,
    cover: artworks.find((a) => a.categories.includes(c) && a.coverImage)?.coverImage ?? null,
  })).filter((c) => c.count > 0);

  return (
    <>
      {/* 1. Hero: the platform, over a featured painting */}
      <section className="relative isolate flex min-h-[85svh] items-end overflow-hidden bg-[#1d1a17] text-[#faf7f2] md:min-h-[min(88vh,54rem)]">
        {hero?.coverImage && <HeroArtwork src={hero.coverImage} alt={hero.title} />}
        <span
          className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent md:bg-gradient-to-r md:from-black/70 md:via-black/25 md:to-transparent"
          aria-hidden
        />
        <div className="container-page w-full pb-14 pt-32 md:pb-20">
          <div className="max-w-3xl space-y-6 md:max-w-[48%]">
            <p className="text-xs font-medium uppercase tracking-[0.25em] text-[#e9c9a8]">Original art · independent artists</p>
            <h1 className="text-balance text-6xl leading-[0.95] tracking-[-0.02em] sm:text-7xl lg:text-[6.5rem]">
              {siteConfig.name}
            </h1>
            <p className="max-w-xl text-pretty text-lg text-[#faf7f2]/85 md:text-xl">
              {siteConfig.tagline}, by artists who share their work here for free.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild size="lg" className="group bg-[#faf7f2] text-[#1d1a17] hover:bg-[#e9c9a8]">
                <Link href="/gallery">
                  Explore the gallery <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-[#faf7f2]/50 text-[#faf7f2] hover:border-[#faf7f2] hover:bg-[#faf7f2] hover:text-[#1d1a17]">
                <Link href="/artists">Meet the artists</Link>
              </Button>
            </div>
          </div>
        </div>
        {hero && heroArtist && (
          <Link
            href={artworkPath(hero.slug, heroArtist.slug)}
            className="absolute bottom-4 right-4 hidden items-center gap-2 rounded-full bg-black/50 px-4 py-2 text-sm text-white backdrop-blur-sm transition-colors hover:bg-black/70 sm:inline-flex md:bottom-6 md:right-6"
          >
            <span className="font-serif text-base">{hero.title}</span>
            <span className="text-xs opacity-80">by {heroArtist.name}</span>
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </section>

      {/* 2. Featured: each artist's own picks, at most two each */}
      {featured.length > 0 && (
        <section className="container-page py-20 md:py-28" aria-labelledby="featured-heading">
          <div className="reveal mb-12 flex flex-wrap items-end justify-between gap-6 md:mb-16">
            <SectionHeading id="featured-heading" eyebrow="Selected works" title="Featured Artworks" />
            <Link href="/gallery" className="link-draw group inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em]">
              View all works <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </div>
          <ul className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((a) => (
              <li key={a.id}>
                <ArtworkCard artwork={a} artist={credit(a.artistId)} showArtist />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 3. Meet the artists */}
      {showcase.length > 0 && (
        <section className="bg-secondary/60 py-20 md:py-28" aria-labelledby="artists-heading">
          <div className="container-page">
            <div className="reveal mb-12 flex flex-wrap items-end justify-between gap-6">
              <SectionHeading id="artists-heading" eyebrow="The artists" title="Meet the artists" />
              <Link href="/artists" className="link-draw group inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em]">
                All artists <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
            <ul className={cn("grid gap-6 sm:grid-cols-2", showcase.length > 2 && "lg:grid-cols-3")}>
              {showcase.map(({ artist, count, cover }) => (
                <li key={artist.id} className="reveal">
                  <Link
                    href={artistPath(artist.slug)}
                    className="group relative flex aspect-[4/3] items-end overflow-hidden rounded-sm bg-secondary p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <ArtworkImage
                      src={cover?.coverImage ?? null}
                      alt=""
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="duration-[1400ms] group-hover:scale-[1.05]"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" aria-hidden />
                    <span className="relative text-white">
                      <span className="block font-serif text-3xl">{artist.name}</span>
                      <span className="text-[0.7rem] uppercase tracking-[0.2em] opacity-85">
                        {count} {count === 1 ? "work" : "works"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 4. Categories, across all artists */}
      {categories.length > 0 && (
        <section className="container-page py-20 md:py-28">
          <SectionHeading eyebrow="Browse" title="Categories" className="reveal mb-12" />
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => (
              <li key={c.slug} className="reveal">
                <Link
                  href={`/gallery?category=${c.slug}`}
                  className="group relative flex aspect-[3/2] items-end overflow-hidden rounded-sm bg-secondary p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:p-8"
                >
                  <ArtworkImage
                    src={c.cover}
                    alt=""
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="duration-[1400ms] group-hover:scale-[1.06]"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" aria-hidden />
                  <span className="relative flex w-full items-end justify-between gap-4 text-white">
                    <span>
                      <span className="block font-serif text-3xl transition-transform duration-500 group-hover:-translate-y-1 md:text-4xl">
                        {c.label}
                      </span>
                      <span className="text-[0.7rem] uppercase tracking-[0.2em] opacity-85">
                        {c.count} {c.count === 1 ? "work" : "works"}
                      </span>
                    </span>
                    <ArrowRight
                      className="size-5 shrink-0 -translate-x-2 opacity-0 transition-all duration-500 group-hover:translate-x-0 group-hover:opacity-100"
                      aria-hidden
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 5. Recent works, across all artists */}
      {recent.length > 0 && (
        <section className="py-20 md:py-28" aria-labelledby="recent-heading">
          <div className="container-page reveal mb-12 flex flex-wrap items-end justify-between gap-6">
            <SectionHeading id="recent-heading" eyebrow="Just added" title="Recent Works" />
            <p className="hidden text-xs uppercase tracking-[0.18em] text-muted-foreground md:block">Scroll to browse →</p>
          </div>
          <ul
            className="no-scrollbar flex snap-x snap-mandatory items-end gap-8 overflow-x-auto px-5 pb-6 pt-4 md:gap-14 md:px-8 lg:scroll-px-[max(2rem,calc((100vw-76rem)/2))] lg:px-[max(2rem,calc((100vw-76rem)/2))]"
            aria-label="Recent works"
          >
            {recent.map((a) => {
              const artist = artistById.get(a.artistId);
              return (
                <li key={a.id} className="shrink-0 snap-start">
                  <Link
                    href={artworkPath(a.slug, artist?.slug ?? siteConfig.defaultArtistSlug)}
                    className="group block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
                  >
                    <div
                      className="relative h-64 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 md:h-[22rem]"
                      style={{ aspectRatio: a.width && a.height ? `${a.width} / ${a.height}` : "4 / 5" }}
                    >
                      <ArtworkImage src={a.coverImage} alt={a.title} sizes="(min-width: 768px) 30rem, 80vw" className="art-shadow" />
                    </div>
                    <p className="mt-5 font-serif text-lg transition-colors group-hover:text-primary">{a.title}</p>
                    <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted-foreground">
                      {[artist?.name, a.medium].filter(Boolean).join(" · ")}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 6. For artists, and commissions */}
      <section className="container-page grid gap-6 pb-8 pt-4 md:grid-cols-2">
        <div className="reveal flex flex-col justify-between gap-8 rounded-sm border border-border bg-background p-8 md:p-12">
          <div className="space-y-4">
            <p className="eyebrow">For artists</p>
            <h2 className="text-balance text-3xl leading-tight md:text-4xl">Get your own portfolio page, free</h2>
            <p className="text-pretty text-foreground/75">
              Can&apos;t afford a website of your own? Show your paintings here with your story, and let buyers reach
              you through {siteConfig.name}.
            </p>
          </div>
          <Button asChild variant="outline" className="self-start">
            <Link href="/join">Join as an artist</Link>
          </Button>
        </div>
        <div className="reveal relative isolate flex flex-col justify-between gap-8 overflow-hidden rounded-sm bg-[#1d1a17] p-8 text-[#faf7f2] md:p-12">
          {hero?.coverImage && (
            <ArtworkImage src={hero.coverImage} alt="" sizes="50vw" className="-z-10 opacity-25 mix-blend-luminosity" />
          )}
          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-[0.25em] text-[#e9c9a8]">Commissions & enquiries</p>
            <h2 className="text-balance text-3xl leading-tight md:text-4xl">
              Bring an original home, or commission one <span className="italic text-[#e9c9a8]">just for you</span>
            </h2>
          </div>
          <Button asChild className="group self-start bg-[#faf7f2] text-[#1d1a17] hover:bg-[#e9c9a8]">
            <Link href="/contact">
              Contact us <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
