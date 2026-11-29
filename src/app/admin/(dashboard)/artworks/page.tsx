import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArtworkTable } from "@/features/admin/components/artwork-table";
import { requireAdminPage } from "@/lib/auth";
import { MAX_HIDDEN_ARTWORKS } from "@/lib/constants";

export const metadata = { title: "Artworks" };

export default async function AdminArtworksPage() {
  const { artist, dataSource, isPlatformAdmin } = await requireAdminPage();
  const artworks = await dataSource.artworks.list({ artistId: artist.id, includeHidden: true });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl">Artworks</h1>
          <p className="text-sm text-muted-foreground">Add, edit and update availability of your works.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/artworks/bin">
              <Trash2 aria-hidden /> Deleted items
            </Link>
          </Button>
          <Button asChild>
            <Link href="/admin/artworks/new">
              <Plus aria-hidden /> Add artwork
            </Link>
          </Button>
        </div>
      </div>
      <ArtworkTable initialData={artworks} hiddenLimit={isPlatformAdmin ? null : MAX_HIDDEN_ARTWORKS} />
    </div>
  );
}
