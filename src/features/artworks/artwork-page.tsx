import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Mail, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuyButton, type BuyQuote } from "@/features/orders/components/buy-button";
import { categoryLabels } from "@/lib/constants";
import { paymentsEnabled } from "@/lib/payments/config";
import { isDigital, PRINT_MATERIAL_META, PRINT_MATERIALS, printOptions } from "@/lib/prints";
import { absoluteUrl, artistPath, artworkPath, defaultOgImage, defaultOpenGraph, siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import { getPublicDataSource } from "@/services";
import { getCheckoutQuote } from "@/services/orders";
import type { Artist, Artwork } from "@/types";
import { cmToInches, formatDimensions, formatPrice, truncate } from "@/utils/format";
import { ArtworkCard } from "./components/artwork-card";
import { ArtworkImage } from "./components/artwork-image";
import { ArtworkImageGallery } from "./components/artwork-image-gallery";
import { AvailabilityBadge } from "./components/availability-badge";
import { ViewOnWall } from "./components/view-on-wall";

/** The buy/reserve offer for this artwork, or null when payments are off or it can't be bought online. */
async function buyQuote(artwork: Artwork): Promise<BuyQuote | null> {
  if (!paymentsEnabled || artwork.availability !== "available" || !artwork.price || isDigital(artwork)) return null;
  try {
    const quote = await getCheckoutQuote(artwork.id);
    if (!quote || quote.unavailableReason) return null;
    const { kind, pricePaise, shippingPaise, amountPaise, balanceToArtistPaise, artworkTitle, artistName } = quote;
    return { kind, pricePaise, shippingPaise, amountPaise, balanceToArtistPaise, artworkTitle, artistName };
  } catch (error) {
    // E.g. payment settings missing: fall back to enquiries rather than breaking the page.
    console.error("[payments] couldn't price artwork for checkout:", error);
    return null;
  }
}

export function artworkMetadata(artist: Artist, artwork: Artwork | null): Metadata {
  if (!artwork) return { title: "Artwork not found", robots: { index: false } };

  const title = `${artwork.title}${artwork.medium ? ` — ${artwork.medium}` : ""}`;
  const description = truncate(
    artwork.description ?? `${artwork.title} by ${artist.name}. ${categoryLabels(artwork.categories)} artwork.`,
    160,
  );
  const url = artworkPath(artwork.slug, artist.slug);
  const images = artwork.coverImage
    ? [{ url: artwork.coverImage, alt: artwork.title }]
    : [defaultOgImage];

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...defaultOpenGraph, type: "article", url, title, description, images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

/** The full artwork page, shared by /artworks/<slug> (the site's own artist) and /artists/<artist>/artworks/<slug>. */
export async function ArtworkDetail({ artist, artwork }: { artist: Artist; artwork: Artwork }) {
  const isOwnArtist = artist.slug === siteConfig.defaultArtistSlug;
  const [all, quote] = await Promise.all([
    getPublicDataSource().then((ds) => ds.artworks.list({ artistId: artist.id })),
    buyQuote(artwork),
  ]);
  // Works that share the most categories with this one come first.
  const shared = (a: Artwork) => a.categories.filter((c) => artwork.categories.includes(c)).length;
  const related = all
    .filter((a) => a.id !== artwork.id && shared(a) > 0)
    .sort((a, b) => shared(b) - shared(a))
    .slice(0, 3);
  // Wraps around, so every work has a neighbour on both sides.
  const position = all.findIndex((a) => a.id === artwork.id);
  const prev = all.length > 1 ? all[(position - 1 + all.length) % all.length] : null;
  const next = all.length > 1 ? all[(position + 1) % all.length] : null;

  // Digital works are sold as prints in sizes Varnakrutha picks from the file's pixel size.
  const digital = isDigital(artwork);
  const prints = printOptions(artwork);
  const printSizes = [...new Set(prints.map((p) => p.size))];
  const price = digital ? (prints[0] ? `From ${formatPrice(prints[0].total)}` : null) : formatPrice(artwork.price);
  const dimensions = digital ? null : formatDimensions(artwork.width, artwork.height);
  const enquireHref = `/contact?artwork=${encodeURIComponent(artwork.slug)}${isOwnArtist ? "" : `&artist=${encodeURIComponent(artist.slug)}`}`;

  const details = [
    { label: "Year", value: artwork.year?.toString() },
    { label: "Medium", value: artwork.medium },
    { label: "Dimensions", value: dimensions },
    { label: "Prints", value: printSizes.length ? `${printSizes.join(", ")} · paper or canvas` : null },
    { label: artwork.categories.length > 1 ? "Categories" : "Category", value: categoryLabels(artwork.categories) },
    // No price set: say so, so buyers know to use the Enquire button below rather than wonder.
    { label: "Price", value: artwork.availability === "sold" ? null : (price ?? "Price on request") },
  ].filter((d): d is { label: string; value: string } => Boolean(d.value));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: artwork.title,
    description: artwork.description ?? undefined,
    image: artwork.coverImage ? absoluteUrl(artwork.coverImage) : undefined,
    url: absoluteUrl(artworkPath(artwork.slug, artist.slug)),
    artform: "Painting",
    artMedium: artwork.medium ?? undefined,
    dateCreated: artwork.year?.toString(),
    width: artwork.width ? { "@type": "Distance", name: `${cmToInches(artwork.width)} in` } : undefined,
    height: artwork.height ? { "@type": "Distance", name: `${cmToInches(artwork.height)} in` } : undefined,
    creator: { "@type": "Person", name: artist.name },
    offers:
      artwork.price && artwork.availability !== "sold"
        ? {
            "@type": "Offer",
            price: digital ? (prints[0]?.total ?? artwork.price) : artwork.price,
            priceCurrency: "INR",
            availability:
              artwork.availability === "available" ? "https://schema.org/InStock" : "https://schema.org/LimitedAvailability",
          }
        : undefined,
  };

  return (
    <article className="container-page py-10 md:py-16">
      <script
        type="application/ld+json"
        // JSON.stringify output with "<" escaped cannot break out of the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Link
        href={isOwnArtist ? "/gallery" : artistPath(artist.slug)}
        className="group mb-8 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" aria-hidden />{" "}
        {isOwnArtist ? "Back to gallery" : `More by ${artist.name}`}
      </Link>

      <div className="grid gap-12 lg:grid-cols-[1.45fr_1fr] lg:gap-20">
        <div className="animate-in fade-in fill-mode-both duration-1000">
          <ArtworkImageGallery
            artwork={artwork}
            caption={[artwork.medium, artwork.year, dimensions].filter(Boolean).join(" · ")}
          />
        </div>

        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-3 fill-mode-both delay-150 duration-1000 lg:sticky lg:top-28 lg:self-start">
          <div className="space-y-4">
            <AvailabilityBadge availability={artwork.availability} />
            <h1 className="text-balance text-5xl leading-[1.02] tracking-[-0.015em] md:text-6xl">{artwork.title}</h1>
            <p className="font-serif text-lg italic text-muted-foreground">
              by{" "}
              <Link href={artistPath(artist.slug)} className="underline-offset-4 hover:text-primary hover:underline">
                {artist.name}
              </Link>
            </p>
          </div>

          {artwork.description && <p className="text-pretty text-lg leading-relaxed text-foreground/80">{artwork.description}</p>}

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-border py-6 text-sm">
            {details.map((d) => (
              <div key={d.label}>
                <dt className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{d.label}</dt>
                <dd className="mt-1">{d.value}</dd>
              </div>
            ))}
          </dl>

          {prints.length > 0 && (
            <section aria-labelledby="prints-heading" className="space-y-3">
              <h2 id="prints-heading" className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                Printed to order
              </h2>
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="pb-2 font-medium">Size</th>
                    {PRINT_MATERIALS.map((m) => (
                      <th key={m} scope="col" className="pb-2 font-medium">
                        {PRINT_MATERIAL_META[m].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {printSizes.map((size) => (
                    <tr key={size} className="border-t border-border">
                      <td className="py-2">{size}</td>
                      {PRINT_MATERIALS.map((m) => {
                        const o = prints.find((p) => p.size === size && p.material === m);
                        return (
                          <td key={m} className="py-2">
                            {o ? formatPrice(o.total) : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-muted-foreground">Prices include printing. Shipping is added when you order.</p>
            </section>
          )}

          {quote && <BuyButton artworkId={artwork.id} quote={quote} />}
          <div className="flex flex-col gap-3 sm:flex-row">
            {artwork.availability !== "sold" && (
              <Button asChild size="lg" variant={quote ? "outline" : "default"} className="flex-1">
                <Link href={enquireHref}>
                  <ShoppingBag aria-hidden /> {digital ? "Enquire to Order a Print" : "Enquire About Purchase"}
                </Link>
              </Button>
            )}
            <Button asChild size="lg" variant="outline" className="flex-1">
              <Link href={isOwnArtist ? "/contact" : `/contact?artist=${encodeURIComponent(artist.slug)}`}>
                <Mail aria-hidden /> Contact Artist
              </Link>
            </Button>
          </div>
          {artwork.availability === "sold" && (
            <p className="text-sm text-muted-foreground">
              This work has found a home. Get in touch about similar pieces or a commission.
            </p>
          )}
          {artwork.width && artwork.height ? (
            <ViewOnWall artwork={{ ...artwork, width: artwork.width, height: artwork.height }} />
          ) : null}
        </div>
      </div>

      {artwork.story && (
        <section className="reveal mx-auto mt-28 max-w-2xl space-y-6 md:mt-36" aria-labelledby="story-heading">
          <p className="eyebrow text-center">Behind the canvas</p>
          <h2 id="story-heading" className="text-balance text-center text-4xl md:text-5xl">
            The Story Behind the Artwork
          </h2>
          <div className="space-y-6 pt-4 first-letter:float-left first-letter:mr-3 first-letter:font-serif first-letter:text-7xl first-letter:leading-[0.8] first-letter:text-primary">
            {artwork.story.split(/\n{2,}/).map((p, i) => (
              <p key={i} className="text-pretty font-serif text-xl leading-relaxed text-foreground/85 md:text-[1.35rem]">
                {p}
              </p>
            ))}
          </div>
        </section>
      )}

      {prev && next && (
        <nav aria-label="More artworks" className="mt-28 grid border-y border-foreground/10 sm:grid-cols-2">
          <AdjacentLink artwork={prev} artistSlug={artist.slug} direction="prev" />
          <AdjacentLink artwork={next} artistSlug={artist.slug} direction="next" />
        </nav>
      )}

      {related.length > 0 && (
        <section className="mt-24" aria-labelledby="related-heading">
          <h2 id="related-heading" className="reveal mb-12 text-4xl md:text-5xl">
            More like <span className="italic">this</span>
          </h2>
          <div className="grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((a) => (
              <ArtworkCard key={a.id} artwork={a} artist={artist} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

function AdjacentLink({
  artwork,
  artistSlug,
  direction,
}: {
  artwork: Artwork;
  artistSlug: string;
  direction: "prev" | "next";
}) {
  const isNext = direction === "next";
  const Arrow = isNext ? ArrowRight : ArrowLeft;
  return (
    <Link
      href={artworkPath(artwork.slug, artistSlug)}
      rel={direction}
      className={cn(
        "group flex items-center gap-5 py-8 transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6",
        isNext && "flex-row-reverse text-right sm:border-l sm:border-foreground/10",
      )}
    >
      <span className="relative size-20 shrink-0 md:size-24">
        <ArtworkImage src={artwork.coverImage} alt="" sizes="96px" fit="contain" className="art-shadow" />
      </span>
      <span className="min-w-0">
        <span className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-muted-foreground">
          {!isNext && <Arrow className="size-3.5 transition-transform group-hover:-translate-x-1" aria-hidden />}
          {isNext ? "Next work" : "Previous work"}
          {isNext && <Arrow className="size-3.5 transition-transform group-hover:translate-x-1" aria-hidden />}
        </span>
        <span className="mt-1 block truncate font-serif text-2xl transition-colors group-hover:text-primary">{artwork.title}</span>
      </span>
    </Link>
  );
}
