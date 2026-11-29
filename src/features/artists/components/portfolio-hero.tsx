import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroArtwork } from "@/features/artworks/components/hero-artwork";
import { artistFirstName, artworkPath, siteConfig } from "@/lib/site";
import type { Artist, Artwork } from "@/types";

/**
 * Top of an artist's portfolio: their chosen painting, shown whole over a blurred copy of itself, with "Art by <first name>",
 * their tagline and the main actions over it. Without any artwork it falls back to a plain warm panel.
 */
export function PortfolioHero({ artist, cover, contactHref }: { artist: Artist; cover: Artwork | undefined; contactHref: string }) {
  return (
    <section className="relative isolate flex min-h-[85svh] items-end overflow-hidden bg-[#1d1a17] text-[#faf7f2] md:min-h-[min(88vh,54rem)]">
      {cover?.coverImage && <HeroArtwork src={cover.coverImage} alt={cover.title} />}
      {/* Keeps the text readable: from below on phones, from the left (the text side) on wider screens. */}
      <span
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent md:bg-gradient-to-r md:from-black/70 md:via-black/25 md:to-transparent"
        aria-hidden
      />

      <div className="container-page w-full pb-14 pt-32 md:pb-20">
        <div className="max-w-3xl space-y-6 md:max-w-[48%]">
          <p className="text-xs font-medium uppercase tracking-[0.25em] text-[#e9c9a8] animate-in fade-in fill-mode-both duration-700">
            {artist.name} · {siteConfig.name}
          </p>
          <h1 className="text-balance text-6xl leading-[0.95] tracking-[-0.02em] animate-in fade-in slide-in-from-bottom-4 fill-mode-both delay-100 duration-1000 sm:text-7xl lg:text-[6.5rem]">
            Art by <span className="italic text-[#e9c9a8]">{artistFirstName(artist.name)}</span>
          </h1>
          {artist.tagline && (
            <p className="max-w-xl text-pretty text-lg text-[#faf7f2]/85 animate-in fade-in fill-mode-both delay-200 duration-1000 md:text-xl">
              {artist.tagline}
            </p>
          )}
          <div className="flex flex-wrap gap-3 pt-2 animate-in fade-in fill-mode-both delay-300 duration-1000">
            <Button asChild size="lg" className="bg-[#faf7f2] text-[#1d1a17] hover:bg-[#e9c9a8]">
              <a href="#works">
                See works <ArrowDown aria-hidden />
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-[#faf7f2]/50 text-[#faf7f2] hover:border-[#faf7f2] hover:bg-[#faf7f2] hover:text-[#1d1a17]">
              <Link href={contactHref}>Contact or commission</Link>
            </Button>
          </div>
        </div>
      </div>

      {cover && (
        <Link
          href={artworkPath(cover.slug, artist.slug)}
          className="absolute bottom-4 right-4 hidden items-center gap-2 rounded-full bg-black/50 px-4 py-2 text-sm text-white backdrop-blur-sm transition-colors hover:bg-black/70 sm:inline-flex md:bottom-6 md:right-6"
        >
          <span className="font-serif text-base">{cover.title}</span>
          {cover.medium && <span className="text-xs uppercase tracking-[0.15em] opacity-80">{cover.medium}</span>}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </section>
  );
}
