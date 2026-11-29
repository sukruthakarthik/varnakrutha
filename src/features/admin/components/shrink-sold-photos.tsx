"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minimize2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/features/admin/components/confirm-dialog";
import { replaceArtworkImages, uploadArtworkImage } from "@/features/artworks/actions";
import { DEFAULT_COMPRESSION, compressImage } from "@/lib/image-compression";
import type { Category } from "@/types";
import { formatBytes } from "@/utils/format";

export interface ShrinkCandidate {
  id: string;
  title: string;
  slug: string;
  category: Category;
  images: string[];
}

const SIZES = [1200, 1600] as const;
/** Skip a photo unless the smaller copy saves at least this much; re-encoding costs a little quality each time. */
const MIN_SAVING = 0.15;

/**
 * Re-saves the photos of sold artworks at a smaller size, in the browser, then swaps them in and deletes
 * the originals. Photos stay in colour and keep their order and cover.
 */
export function ShrinkSoldPhotos({ artworks }: { artworks: ShrinkCandidate[] }) {
  const router = useRouter();
  const [size, setSize] = useState<number>(SIZES[0]);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const photoCount = artworks.reduce((n, a) => n + a.images.length, 0);

  const note = (line: string) => setLog((l) => [...l, line]);

  async function shrinkOne(artwork: ShrinkCandidate): Promise<{ before: number; after: number }> {
    const replacements: { from: string; to: string }[] = [];
    let before = 0;
    let after = 0;

    for (const url of artwork.images) {
      if (url.endsWith(".svg")) continue;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`download failed (${res.status})`);
        const blob = await res.blob();
        const name = url.split("/").pop()?.split("?")[0] || "photo.webp";
        const { file } = await compressImage(new File([blob], name, { type: blob.type }), {
          ...DEFAULT_COMPRESSION,
          maxDimension: size,
          quality: 0.8,
        });
        if (file.size > blob.size * (1 - MIN_SAVING)) continue; // Already small enough.

        const fd = new FormData();
        fd.set("file", file);
        fd.set("category", artwork.category);
        fd.set("slug", artwork.slug);
        const upload = await uploadArtworkImage(fd);
        if (!upload.ok) throw new Error(upload.error);
        replacements.push({ from: url, to: upload.data.url });
        before += blob.size;
        after += file.size;
      } catch (error) {
        note(`  ${artwork.title}: skipped a photo (${error instanceof Error ? error.message : "error"})`);
      }
    }

    if (replacements.length === 0) {
      note(`${artwork.title}: already small, nothing to do`);
      return { before: 0, after: 0 };
    }
    const result = await replaceArtworkImages(artwork.id, replacements);
    if (!result.ok) {
      note(`${artwork.title}: not changed (${result.error})`);
      return { before: 0, after: 0 };
    }
    note(`${artwork.title}: ${replacements.length} photo(s), ${formatBytes(before)} → ${formatBytes(after)}`);
    return { before, after };
  }

  async function run() {
    setRunning(true);
    setLog([]);
    let before = 0;
    let after = 0;
    try {
      for (const artwork of artworks) {
        const saved = await shrinkOne(artwork);
        before += saved.before;
        after += saved.after;
      }
      toast.success(before > 0 ? `Done. Freed ${formatBytes(before - after)}.` : "Done. Nothing needed shrinking.");
      router.refresh();
    } finally {
      setRunning(false);
    }
  }

  if (artworks.length === 0) {
    return <p className="text-sm text-muted-foreground">No sold artworks yet, so there&apos;s nothing to shrink.</p>;
  }

  return (
    <div className="space-y-6">
      <p className="text-sm">
        {artworks.length} sold artwork{artworks.length > 1 ? "s" : ""}, {photoCount} photo{photoCount === 1 ? "" : "s"}.
      </p>

      <fieldset className="space-y-2" disabled={running}>
        <legend className="text-sm font-medium">New longest side</legend>
        {SIZES.map((s) => (
          <label key={s} className="flex items-center gap-2 text-sm">
            <input type="radio" name="size" value={s} checked={size === s} onChange={() => setSize(s)} />
            {s}px{s === 1200 ? " (about a quarter of the file size; still sharp on phones and gallery cards)" : " (about half the file size)"}
          </label>
        ))}
      </fieldset>

      <ConfirmDialog
        trigger={
          <Button disabled={running}>
            {running ? <Loader2 className="animate-spin" aria-hidden /> : <Minimize2 aria-hidden />}
            {running ? "Shrinking…" : "Shrink sold works' photos"}
          </Button>
        }
        title="Shrink photos of sold works?"
        description={`Every photo of your ${artworks.length} sold artwork(s) will be re-saved at ${size}px, in full colour, and the full-size originals deleted. This can't be undone, so keep your own copies of the originals. Keep this tab open until it finishes.`}
        confirmLabel="Shrink photos"
        onConfirm={async () => {
          void run();
        }}
      />

      {log.length > 0 && (
        <pre className="max-h-80 overflow-auto rounded-sm border bg-secondary p-3 text-xs whitespace-pre-wrap">{log.join("\n")}</pre>
      )}
    </div>
  );
}
