"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronsLeft, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadArtworkImage } from "@/features/artworks/actions";
import { ArtworkImage } from "@/features/artworks/components/artwork-image";
import { MAX_ARTWORK_IMAGES } from "@/lib/constants";
import { DEFAULT_COMPRESSION, compressImage } from "@/lib/image-compression";
import { cn } from "@/lib/utils";
import type { Category } from "@/types";
import { formatBytes } from "@/utils/format";

interface ImageManagerProps {
  /** In display order. The first photo is the cover. */
  images: string[];
  /** Null until at least one category is chosen. */
  category: Category | null;
  slug: string;
  onChange: (images: string[]) => void;
}

export function ImageManager({ images, category, slug, onChange }: ImageManagerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const busy = status !== null;

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    if (!slug) {
      toast.error("Add a title first so images can be named correctly.");
      return;
    }
    if (!category) {
      toast.error("Pick at least one category first so images can be filed correctly.");
      return;
    }

    const room = MAX_ARTWORK_IMAGES - images.length;
    if (room <= 0) {
      toast.error(`An artwork can have up to ${MAX_ARTWORK_IMAGES} photos. Remove one to add another.`);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    const list = Array.from(files).slice(0, room);
    if (files.length > room) {
      toast.warning(`Only the first ${room} photo${room > 1 ? "s" : ""} will be added (limit ${MAX_ARTWORK_IMAGES}).`);
    }
    let next = [...images];
    let uploaded = 0;
    let originalTotal = 0;
    let compressedTotal = 0;

    try {
      for (const [i, original] of list.entries()) {
        const progress = list.length > 1 ? ` ${i + 1} of ${list.length}` : "";
        let file: File;
        try {
          setStatus(`Compressing${progress}…`);
          ({ file } = await compressImage(original));
        } catch (error) {
          toast.error(`${original.name}: ${error instanceof Error ? error.message : "Couldn't compress this image."}`);
          continue;
        }

        setStatus(`Uploading${progress}…`);
        const fd = new FormData();
        fd.set("file", file);
        fd.set("category", category);
        fd.set("slug", slug);
        const res = await uploadArtworkImage(fd);
        if (!res.ok) {
          toast.error(`${original.name}: ${res.error}`);
          continue;
        }
        uploaded += 1;
        originalTotal += original.size;
        compressedTotal += file.size;
        next = [...next, res.data.url];
        onChange(next);
      }
    } finally {
      setStatus(null);
      if (inputRef.current) inputRef.current.value = "";
    }

    if (uploaded > 0) {
      toast.success(
        `${uploaded} image${uploaded > 1 ? "s" : ""} uploaded · ${formatBytes(originalTotal)} → ${formatBytes(compressedTotal)}`,
      );
    }
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  }

  /** Moves the photo to position 1, which makes it the cover. */
  function moveToFirst(index: number) {
    if (index === 0) return;
    const next = [...images];
    const [photo] = next.splice(index, 1);
    onChange([photo!, ...next]);
  }

  function remove(url: string) {
    onChange(images.filter((i) => i !== url));
  }

  return (
    <div className="space-y-4">
      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((url, i) => (
            <li key={url} className={cn("overflow-hidden rounded-sm border bg-background", i === 0 ? "border-primary ring-2 ring-primary/40" : "border-border")}>
              <div className="relative aspect-square bg-secondary">
                <ArtworkImage src={url} alt={`Photo ${i + 1}${i === 0 ? " (cover)" : ""}`} sizes="200px" />
                <span
                  className={cn(
                    "absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs",
                    i === 0 ? "bg-primary text-primary-foreground" : "bg-background/85 text-foreground",
                  )}
                >
                  {i === 0 ? "1 · Cover" : i + 1}
                </span>
              </div>
              <div className="flex items-center justify-between p-1">
                <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Move left" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowLeft />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label="Move to first (cover)"
                  title="Move to first (cover)"
                  disabled={i === 0}
                  onClick={() => moveToFirst(i)}
                >
                  <ChevronsLeft />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive" aria-label="Remove image" onClick={() => remove(url)}>
                  <Trash2 />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Move right" disabled={i === images.length - 1} onClick={() => move(i, 1)}>
                  <ArrowRight />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        className="sr-only"
        id="artwork-images"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
        {status ?? "Upload photos"}
      </Button>
      <p className="text-xs text-muted-foreground">
        One photo is enough. If you like, add more (up to {MAX_ARTWORK_IMAGES}, several at once): close-ups of details or
        texture, or the work framed or on a wall. Use the arrows to put them in order (« moves a photo straight to first). The first
        photo is the cover, shown on the gallery card and first on the artwork page. Upload straight from your phone
        or camera. They are resized to {DEFAULT_COMPRESSION.maxDimension}px and compressed automatically, and location
        data is removed.
      </p>
    </div>
  );
}
