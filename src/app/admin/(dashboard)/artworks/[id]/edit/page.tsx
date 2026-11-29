import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { z } from "zod";
import { ArtworkForm } from "@/features/admin/components/artwork-form";
import { requireAdminPage } from "@/lib/auth";
import { artworkPath } from "@/lib/site";

export const metadata = { title: "Edit artwork" };

type Props = { params: Promise<{ id: string }> };

export default async function EditArtworkPage({ params }: Props) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const { artist, dataSource } = await requireAdminPage();
  const artwork = await dataSource.artworks.getById(id);
  if (!artwork || artwork.artistId !== artist.id) notFound();
  // Binned artworks are restored from Deleted items before they can be edited.
  if (artwork.deletedAt) redirect("/admin/artworks/bin");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Edit “{artwork.title}”</h1>
        {!artwork.hidden && (
          <Link href={artworkPath(artwork.slug, artist.slug)} target="_blank" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
            View live <ExternalLink className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {artwork.hidden && (
        <p role="status" className="rounded-sm border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
          This artwork is hidden from the site, so visitors can&apos;t see it. To show it again, use the eye button on
          the Artworks page.
        </p>
      )}
      <ArtworkForm artwork={artwork} artistSlug={artist.slug} />
    </div>
  );
}
