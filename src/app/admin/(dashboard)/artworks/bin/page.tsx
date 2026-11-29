import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DeletedItems } from "@/features/admin/components/deleted-items";
import { requireAdminPage } from "@/lib/auth";
import { BIN_RETENTION_DAYS } from "@/lib/constants";

export const metadata = { title: "Deleted items" };
export const dynamic = "force-dynamic";

export default async function DeletedItemsPage() {
  const { artist, dataSource } = await requireAdminPage();
  const artworks = await dataSource.artworks.list({ artistId: artist.id, inBin: true });

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/artworks" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Artworks
        </Link>
        <h1 className="mt-2 text-4xl">Deleted items</h1>
        <p className="text-sm text-muted-foreground">
          Deleted artworks are hidden from the site but kept here, with their photos, so you can restore them. They
          stay until you delete them for good. &ldquo;Clean up&rdquo; removes those deleted more than {BIN_RETENTION_DAYS} days ago.
        </p>
      </div>
      <DeletedItems artworks={artworks} now={Date.now()} />
    </div>
  );
}
