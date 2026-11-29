"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, ImageOff, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import {
  deleteArtwork,
  restoreArtwork,
  setArtworkAvailability,
  setArtworkHidden,
  setArtworksHidden,
} from "@/features/artworks/actions";
import { ArtworkImage } from "@/features/artworks/components/artwork-image";
import { AVAILABILITY_META, categoryLabels } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { AVAILABILITY, type Artwork, type Availability } from "@/types";
import { formatPrice } from "@/utils/format";
import { adminKeys, useAdminArtworks } from "../hooks";
import { ConfirmDialog } from "./confirm-dialog";

/** `hiddenLimit` is the most works this artist may hide, or null when there's no limit (platform admins). */
export function ArtworkTable({ initialData, hiddenLimit }: { initialData: Artwork[]; hiddenLimit: number | null }) {
  const queryClient = useQueryClient();
  const { data: artworks } = useAdminArtworks(initialData);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Ignore ticks on works that have since gone (deleted elsewhere or moved to the bin).
  const selectedWorks = artworks.filter((a) => selected.has(a.id));
  const allSelected = artworks.length > 0 && selectedWorks.length === artworks.length;
  const hiddenCount = artworks.filter((a) => a.hidden).length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const availabilityMutation = useMutation({
    mutationFn: async ({ id, availability }: { id: string; availability: Availability }) => {
      const res = await setArtworkAvailability(id, availability);
      if (!res.ok) throw new Error(res.error);
    },
    onMutate: async ({ id, availability }) => {
      await queryClient.cancelQueries({ queryKey: adminKeys.artworks });
      const previous = queryClient.getQueryData<Artwork[]>(adminKeys.artworks);
      queryClient.setQueryData<Artwork[]>(adminKeys.artworks, (old) =>
        old?.map((a) => (a.id === id ? { ...a, availability } : a)),
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      queryClient.setQueryData(adminKeys.artworks, context?.previous);
      toast.error(error.message);
    },
    onSuccess: (_d, { availability }) => toast.success(`Marked as ${AVAILABILITY_META[availability].label.toLowerCase()}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.artworks }),
  });

  async function handleDelete(artwork: Artwork) {
    const res = await deleteArtwork(artwork.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Moved “${artwork.title}” to Deleted items`, {
      action: { label: "Undo", onClick: () => void handleUndo(artwork) },
    });
    await queryClient.invalidateQueries({ queryKey: adminKeys.artworks });
  }

  // Hide/Show needs no confirmation: nothing is lost and it's undone with the same button.
  const hiddenMutation = useMutation({
    mutationFn: async ({ id, hidden }: { id: string; hidden: boolean }) => {
      const res = await setArtworkHidden(id, hidden);
      if (!res.ok) throw new Error(res.error);
    },
    onMutate: async ({ id, hidden }) => {
      await queryClient.cancelQueries({ queryKey: adminKeys.artworks });
      const previous = queryClient.getQueryData<Artwork[]>(adminKeys.artworks);
      queryClient.setQueryData<Artwork[]>(adminKeys.artworks, (old) => old?.map((a) => (a.id === id ? { ...a, hidden } : a)));
      return { previous };
    },
    onError: (error, _vars, context) => {
      queryClient.setQueryData(adminKeys.artworks, context?.previous);
      toast.error(error.message);
    },
    onSuccess: (_d, { hidden }) =>
      toast.success(hidden ? "Hidden from the site. Only you can see it here." : "Showing on the site again"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.artworks }),
  });

  const bulkHiddenMutation = useMutation({
    mutationFn: async ({ ids, hidden }: { ids: string[]; hidden: boolean }) => {
      const res = await setArtworksHidden(ids, hidden);
      if (!res.ok) throw new Error(res.error);
      return res.data;
    },
    onMutate: async ({ ids, hidden }) => {
      await queryClient.cancelQueries({ queryKey: adminKeys.artworks });
      const previous = queryClient.getQueryData<Artwork[]>(adminKeys.artworks);
      const ticked = new Set(ids);
      queryClient.setQueryData<Artwork[]>(adminKeys.artworks, (old) =>
        old?.map((a) => (ticked.has(a.id) ? { ...a, hidden } : a)),
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      queryClient.setQueryData(adminKeys.artworks, context?.previous);
      toast.error(error.message);
    },
    onSuccess: ({ changed, skipped }, { hidden }) => {
      setSelected(new Set());
      const done = changed.length === 0 ? "Nothing changed" : `${hidden ? "Hidden" : "Showing"} ${plural(changed.length)}`;
      if (skipped.length === 0) {
        toast.success(hidden && changed.length > 0 ? `${done}. Only you can see them here.` : done);
        return;
      }
      // One reason (e.g. the hidden limit) usually covers several works, so each reason is listed once.
      const reasons = [...new Set(skipped.map((s) => s.reason))];
      toast.warning(`${done}. Skipped ${skipped.map((s) => `“${s.title}”`).join(", ")}.`, {
        description: reasons.join(" "),
        duration: 10000,
      });
    },
    // Fetching again puts back any skipped works the optimistic update changed.
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.artworks }),
  });

  async function handleUndo(artwork: Artwork) {
    const res = await restoreArtwork(artwork.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Restored “${artwork.title}”`);
    await queryClient.invalidateQueries({ queryKey: adminKeys.artworks });
  }

  if (artworks.length === 0) {
    return (
      <EmptyState
        icon={ImageOff}
        title="No artworks yet"
        description="Add your first artwork to start building the gallery."
        action={
          <Button asChild>
            <Link href="/admin/artworks/new">Add artwork</Link>
          </Button>
        }
      />
    );
  }

  const bulkBusy = bulkHiddenMutation.isPending;
  const selectedIds = selectedWorks.map((a) => a.id);

  return (
    <div className="space-y-3">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        {selectedWorks.length > 0 ? (
          <div
            role="region"
            aria-label="Selected artworks"
            className="flex flex-wrap items-center gap-2 rounded-sm border border-border bg-secondary px-3 py-1.5 text-sm"
          >
            <span className="font-medium">{selectedWorks.length} selected</span>
            <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulkHiddenMutation.mutate({ ids: selectedIds, hidden: true })}>
              <EyeOff aria-hidden /> Hide from site
            </Button>
            <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulkHiddenMutation.mutate({ ids: selectedIds, hidden: false })}>
              <Eye aria-hidden /> Show on site
            </Button>
            <Button size="sm" variant="ghost" disabled={bulkBusy} onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Tick works to hide or show several at once.</p>
        )}
        <p className="text-sm text-muted-foreground" title="Hidden works stay here but aren't shown to visitors.">
          <EyeOff className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
          Hidden: {hiddenCount}
          {hiddenLimit !== null && ` of ${hiddenLimit}`}
        </p>
      </div>
      <div className="overflow-x-auto rounded-sm border border-border bg-background">
      <table className="w-full min-w-[840px] text-sm">
        <thead className="border-b border-border bg-muted/60 text-left text-xs uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            <th scope="col" className="w-10 py-3 pl-4">
              <input
                type="checkbox"
                aria-label="Select all artworks"
                className="size-4 cursor-pointer accent-primary"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = selectedWorks.length > 0 && !allSelected;
                }}
                onChange={() => setSelected(allSelected ? new Set() : new Set(artworks.map((a) => a.id)))}
              />
            </th>
            <th scope="col" className="px-4 py-3 font-medium">Artwork</th>
            <th scope="col" className="px-4 py-3 font-medium">Categories</th>
            <th scope="col" className="px-4 py-3 font-medium">Price</th>
            <th scope="col" className="px-4 py-3 font-medium">Availability</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {artworks.map((a) => (
            <tr
              key={a.id}
              // Hidden rows are greyed out: their details fade, while the tick box and buttons stay clear.
              className={cn(a.hidden && "bg-muted/60", selected.has(a.id) && "bg-secondary/60")}
            >
              <td className="py-3 pl-4">
                <input
                  type="checkbox"
                  aria-label={`Select ${a.title}`}
                  className="size-4 cursor-pointer accent-primary"
                  checked={selected.has(a.id)}
                  onChange={() => toggle(a.id)}
                />
              </td>
              <td className={cn("px-4 py-3", a.hidden && "text-muted-foreground")}>
                <div className="flex items-center gap-3">
                  <div className={cn("relative size-14 shrink-0 overflow-hidden rounded-sm bg-secondary", a.hidden && "opacity-40 grayscale")}>
                    <ArtworkImage src={a.coverImage} alt="" sizes="56px" />
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-medium">
                      {a.title}
                      {a.featured && <Star className="size-3.5 shrink-0 fill-primary text-primary" aria-label="Featured" />}
                      {a.hidden && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs font-normal text-muted-foreground">
                          <EyeOff className="size-3" aria-hidden /> Hidden
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">/{a.slug}</p>
                  </div>
                </div>
              </td>
              <td className={cn("px-4 py-3", a.hidden && "text-muted-foreground opacity-60")}>{categoryLabels(a.categories)}</td>
              <td className={cn("px-4 py-3", a.hidden && "text-muted-foreground opacity-60")}>{formatPrice(a.price) ?? "—"}</td>
              <td className={cn("px-4 py-3", a.hidden && "opacity-60")}>
                <label className="sr-only" htmlFor={`availability-${a.id}`}>
                  Availability for {a.title}
                </label>
                {/* Changing a hidden work's availability is done in Edit, so it isn't changed here by accident. */}
                <NativeSelect
                  id={`availability-${a.id}`}
                  value={a.availability}
                  disabled={a.hidden}
                  title={a.hidden ? "Hidden from the site. Open Edit to change availability." : undefined}
                  onChange={(e) => availabilityMutation.mutate({ id: a.id, availability: e.target.value as Availability })}
                  className="h-9 w-32 disabled:cursor-not-allowed"
                >
                  {AVAILABILITY.map((v) => (
                    <option key={v} value={v}>
                      {AVAILABILITY_META[v].label}
                    </option>
                  ))}
                </NativeSelect>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-1">
                  {/* Shows the work's current state (like a switch); clicking flips it. */}
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={a.hidden ? `${a.title} is hidden. Show it on the site` : `${a.title} is on the site. Hide it`}
                    title={a.hidden ? "Hidden from visitors. Click to show it on the site." : "Visitors can see this. Click to hide it."}
                    disabled={hiddenMutation.isPending && hiddenMutation.variables?.id === a.id}
                    onClick={() => hiddenMutation.mutate({ id: a.id, hidden: !a.hidden })}
                    className={cn("w-[6.5rem] justify-start hover:bg-secondary hover:text-foreground", a.hidden ? "border-dashed text-muted-foreground" : "text-emerald-700 dark:text-emerald-400")}
                  >
                    {a.hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                    {a.hidden ? "Hidden" : "On site"}
                  </Button>
                  <Button asChild variant="ghost" size="icon" aria-label={`Edit ${a.title}`}>
                    <Link href={`/admin/artworks/${a.id}/edit`}>
                      <Pencil />
                    </Link>
                  </Button>
                  <ConfirmDialog
                    title="Delete artwork?"
                    description={`“${a.title}” will be taken off the site and moved to Deleted items, with its photos. You can restore it from there until the bin is emptied.`}
                    onConfirm={() => handleDelete(a)}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label={`Delete ${a.title}`} className="text-destructive hover:text-destructive">
                        <Trash2 />
                      </Button>
                    }
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function plural(n: number) {
  return n === 1 ? "1 work" : `${n} works`;
}
