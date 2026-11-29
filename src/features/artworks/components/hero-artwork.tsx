import { ArtworkImage } from "./artwork-image";

/**
 * The painting behind a page's hero. Filling the screen width with the painting itself cropped tall works
 * down to a thin, blown-up strip, so the whole painting is shown uncropped (on the right on wide screens,
 * at the top on phones), over a blurred, darkened copy of it that fills the background.
 * Place inside a `relative isolate overflow-hidden` section, with the hero's text kept to the left half on md+.
 */
export function HeroArtwork({ src, alt }: { src: string; alt: string }) {
  return (
    <>
      <ArtworkImage src={src} alt="" sizes="50vw" quality={40} className="-z-20 scale-125 opacity-60 blur-3xl" />
      <span className="absolute inset-0 -z-20 bg-black/35" aria-hidden />
      <div className="absolute inset-x-6 bottom-[54%] top-20 -z-10 md:inset-y-16 md:bottom-20 md:left-[52%] md:right-10">
        <ArtworkImage
          src={src}
          alt={alt}
          sizes="(min-width: 768px) 48vw, 100vw"
          priority
          fit="contain"
          className="animate-settle drop-shadow-[0_24px_48px_rgba(0,0,0,0.55)]"
        />
      </div>
    </>
  );
}
