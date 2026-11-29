import { ShrinkSoldPhotos, type ShrinkCandidate } from "@/features/admin/components/shrink-sold-photos";
import { requirePlatformAdminPage } from "@/lib/auth";
import { CATEGORIES } from "@/types";

export const metadata = { title: "Shrink sold works' photos" };
export const dynamic = "force-dynamic";

/**
 * Storage tool, kept ready for when Supabase Storage gets close to the plan limit.
 * Not linked from the sidebar; open /admin/artworks/shrink-sold directly. Admins only.
 * It covers the signed-in admin's own artist; other artists' works are not touched.
 */
export default async function ShrinkSoldPage() {
  const { artist, dataSource } = await requirePlatformAdminPage();
  const sold = await dataSource.artworks.list({ artistId: artist.id, availability: "sold", includeHidden: true });
  const candidates: ShrinkCandidate[] = sold.map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    // New copies are filed under the first category's folder, as the artwork form does.
    category: CATEGORIES.find((c) => a.categories.includes(c)) ?? "other",
    images: a.images.map((i) => i.imageUrl),
  }));

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-4xl">Shrink sold works&apos; photos</h1>
        <p className="text-sm text-muted-foreground">
          Frees storage by re-saving the photos of sold paintings at a smaller size. They stay in full colour, keep
          their order and cover, and remain on the site. Photos that are already small are left alone, so it&apos;s
          safe to run again after more paintings sell.
        </p>
      </div>
      <ShrinkSoldPhotos artworks={candidates} />
    </div>
  );
}
