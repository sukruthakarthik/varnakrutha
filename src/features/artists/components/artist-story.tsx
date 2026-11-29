import Image from "next/image";
import { SectionHeading } from "@/components/common/section-heading";
import { SocialLinks } from "@/components/common/social-links";
import type { Artist } from "@/types";

/**
 * "About the artist", shown at the end of every artist's portfolio: photo and bio, then their journey,
 * inspiration, skills and techniques (each only if filled in). Anchored at #story.
 */
export function ArtistStory({ artist }: { artist: Artist }) {
  const { journey, inspiration, skills, techniques } = artist;

  return (
    <div id="story" className="scroll-mt-24">
      <section className="container-page grid items-start gap-12 md:grid-cols-[0.8fr_1.2fr] md:gap-20">
        <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-t-full bg-secondary shadow-[0_30px_60px_-30px_rgb(60_38_20/0.45)]">
          {artist.profileImage && (
            <Image
              src={artist.profileImage}
              alt={`Portrait of ${artist.name}`}
              fill
              sizes="(min-width: 768px) 30vw, 90vw"
              className="object-cover"
            />
          )}
        </div>
        <div className="space-y-8">
          <SectionHeading eyebrow="About the artist" title={artist.name} />
          {artist.bio && (
            <p className="text-pretty font-serif text-xl leading-relaxed text-foreground/85 md:text-2xl">{artist.bio}</p>
          )}
          <SocialLinks artist={artist} />
        </div>
      </section>

      {(journey.length > 0 || inspiration.length > 0) && (
        <section className="container-page mt-20 grid gap-12 md:grid-cols-2 md:gap-20">
          {journey.length > 0 && (
            <div className="space-y-5">
              <h3 className="text-3xl md:text-4xl">Artistic Journey</h3>
              {journey.map((p, i) => (
                <p key={i} className="leading-relaxed text-foreground/80">
                  {p}
                </p>
              ))}
            </div>
          )}
          {inspiration.length > 0 && (
            <div className="space-y-5">
              <h3 className="text-3xl md:text-4xl">Inspiration</h3>
              <ul className="space-y-4">
                {inspiration.map((item, i) => (
                  <li key={i} className="border-l-2 border-primary pl-4 leading-relaxed text-foreground/80">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {(skills.length > 0 || techniques.length > 0) && (
        <section className="mt-20 bg-secondary/50 py-16 md:py-20">
          <div className="container-page grid gap-12 md:grid-cols-[1fr_2fr] md:gap-20">
            {skills.length > 0 && (
              <div className="space-y-5">
                <h3 className="text-3xl md:text-4xl">Skills</h3>
                <ul className="flex flex-wrap gap-2">
                  {skills.map((s, i) => (
                    <li key={i} className="rounded-full border border-foreground/15 bg-background px-4 py-1.5 text-sm">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {techniques.length > 0 && (
              <div className="space-y-5 md:col-start-2">
                <h3 className="text-3xl md:text-4xl">Techniques</h3>
                <dl className="grid gap-6 sm:grid-cols-3">
                  {techniques.map((t, i) => (
                    <div key={i} className="space-y-2">
                      <dt className="font-serif text-2xl text-primary">{t.name}</dt>
                      <dd className="text-sm leading-relaxed text-foreground/80">{t.description}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
