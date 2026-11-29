import { permanentRedirect } from "next/navigation";
import { artistPath, siteConfig } from "@/lib/site";

/**
 * The owner's story now sits at the end of her portfolio, like every artist's. Old /about links land there.
 * (A platform "About Varnakrutha" page could take this address later.)
 */
export default function AboutPage() {
  permanentRedirect(`${artistPath(siteConfig.defaultArtistSlug)}#story`);
}
