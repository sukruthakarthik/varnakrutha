"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, ImageOff, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { deleteArtwork, restoreArtwork, setArtworkAvailability, setArtworkHidden } from "@/features/artworks/actions";
import { ArtworkImage } from "@/features/artworks/components/artwork-image";
import { AVAILABILITY_META, categoryLabels } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { AVAILABILITY, type Artwork, type Availability } from "@/types";
import { formatPrice } from "@/utils/format";
import { adminKeys, useAdminArtworks } from "../hooks";
import { ConfirmDialog } from "./confirm-dialog";

export function ArtworkTable({ initialData }: { initialData: Artwork[] }) {
  const queryClient = useQueryClient();
  const { data: artworks } = useAdminArtworks(initialData);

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

  return (
    <div className="overflow-x-auto rounded-sm border border-border bg-background">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-border bg-muted/60 text-left text-xs uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Artwork</th>
            <th scope="col" className="px-4 py-3 font-medium">Categories</th>
            <th scope="col" className="px-4 py-3 font-medium">Price</th>
            <th scope="col" className="px-4 py-3 font-medium">Availability</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {artworks.map((a) => (
            <tr key={a.id} className={a.hidden ? "bg-muted/40" : undefined}>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className={cn("relative size-14 shrink-0 overflow-hidden rounded-sm bg-secondary", a.hidden && "opacity-50")}>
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
              <td className="px-4 py-3">{categoryLabels(a.categories)}</td>
              <td className="px-4 py-3">{formatPrice(a.price) ?? "—"}</td>
              <td className="px-4 py-3">
                <label className="sr-only" htmlFor={`availability-${a.id}`}>
                  Availability for {a.title}
                </label>
                <NativeSelect
                  id={`availability-${a.id}`}
                  value={a.availability}
                  onChange={(e) => availabilityMutation.mutate({ id: a.id, availability: e.target.value as Availability })}
                  className="h-9 w-32"
                >
                  {AVAILABILITY.map((v) => (
                    <option key={v} value={v}>
                      {AVAILABILITY_META[v].label}
                    </option>
                  ))}
                </NativeSelect>
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={a.hidden ? `Show ${a.title} on the site` : `Hide ${a.title} from the site`}
                    title={a.hidden ? "Show on site" : "Hide from site"}
                    disabled={hiddenMutation.isPending && hiddenMutation.variables?.id === a.id}
                    onClick={() => hiddenMutation.mutate({ id: a.id, hidden: !a.hidden })}
                  >
                    {a.hidden ? <Eye /> : <EyeOff />}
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
  );
}
