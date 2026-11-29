"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { deleteArtworkForever, emptyBin, restoreArtwork } from "@/features/artworks/actions";
import { ArtworkImage } from "@/features/artworks/components/artwork-image";
import { BIN_RETENTION_DAYS } from "@/lib/constants";
import type { Artwork } from "@/types";
import { formatDate } from "@/utils/format";
import { adminKeys } from "../hooks";
import { ConfirmDialog } from "./confirm-dialog";

const DAY = 24 * 60 * 60 * 1000;

export function DeletedItems({ artworks, now }: { artworks: Artwork[]; now: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);

  const isOld = (a: Artwork) => now - new Date(a.deletedAt ?? now).getTime() > BIN_RETENTION_DAYS * DAY;
  const oldCount = artworks.filter(isOld).length;

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: adminKeys.artworks });
    router.refresh();
  }

  async function restore(artwork: Artwork) {
    setBusyId(artwork.id);
    try {
      const res = await restoreArtwork(artwork.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Restored “${artwork.title}”`);
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function removeForever(artwork: Artwork) {
    const res = await deleteArtworkForever(artwork.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`Deleted “${artwork.title}” for good`);
    await refresh();
  }

  async function clear(scope: "old" | "all") {
    const res = await emptyBin(scope);
    if (!res.ok) return void toast.error(res.error);
    const n = res.data.deleted;
    toast.success(n === 0 ? "Nothing to delete" : `Deleted ${n} artwork${n > 1 ? "s" : ""} for good`);
    await refresh();
  }

  if (artworks.length === 0) {
    return <EmptyState icon={Trash2} title="Deleted items is empty" description="Artworks you delete appear here, so you can restore them." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <ConfirmDialog
          title={`Clean up items older than ${BIN_RETENTION_DAYS} days?`}
          description={`${oldCount} artwork${oldCount === 1 ? "" : "s"} deleted more than ${BIN_RETENTION_DAYS} days ago will be deleted for good, with their photos. This can't be undone.`}
          confirmLabel="Clean up"
          onConfirm={() => clear("old")}
          trigger={
            <Button variant="outline" disabled={oldCount === 0}>
              Clean up ({oldCount} older than {BIN_RETENTION_DAYS} days)
            </Button>
          }
        />
        <ConfirmDialog
          title="Empty Deleted items?"
          description={`All ${artworks.length} artwork${artworks.length === 1 ? "" : "s"} here will be deleted for good, with their photos. This can't be undone.`}
          confirmLabel="Empty bin"
          onConfirm={() => clear("all")}
          trigger={
            <Button variant="outline" className="text-destructive hover:text-destructive">
              <Trash2 aria-hidden /> Empty bin
            </Button>
          }
        />
      </div>

      <ul className="divide-y divide-border rounded-sm border border-border bg-background">
        {artworks.map((a) => {
          const daysAgo = Math.floor((now - new Date(a.deletedAt ?? now).getTime()) / DAY);
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-sm bg-secondary">
                <ArtworkImage src={a.coverImage} alt="" sizes="56px" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground">
                  Deleted {a.deletedAt ? formatDate(a.deletedAt) : ""} ({daysAgo === 0 ? "today" : `${daysAgo} day${daysAgo > 1 ? "s" : ""} ago`})
                  {isOld(a) && " · ready to clean up"}
                </p>
              </div>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => restore(a)} disabled={busyId === a.id}>
                  <RotateCcw aria-hidden /> Restore
                </Button>
                <ConfirmDialog
                  title="Delete for good?"
                  description={`“${a.title}” and its photos will be deleted permanently. This can't be undone.`}
                  confirmLabel="Delete forever"
                  onConfirm={() => removeForever(a)}
                  trigger={
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                      Delete forever
                    </Button>
                  }
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
