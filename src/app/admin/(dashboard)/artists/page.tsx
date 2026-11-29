import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requirePlatformAdminPage } from "@/lib/auth";
import { MAX_HIDDEN_ARTWORKS } from "@/lib/constants";
import { artistPath } from "@/lib/site";
import type { Artwork } from "@/types";

export const metadata = { title: "Artists" };

/** Platform admins: every artist, with how many works they show, hide and have sold. */
export default async function AdminArtistsPage() {
  const { artist: me, dataSource } = await requirePlatformAdminPage();
  const [artists, artworks] = await Promise.all([
    dataSource.artists.list(),
    // Works in Deleted items are left out, as they are from the hidden limit.
    dataSource.artworks.list({ includeHidden: true }),
  ]);

  const byArtist = new Map<string, Artwork[]>();
  for (const a of artworks) byArtist.set(a.artistId, [...(byArtist.get(a.artistId) ?? []), a]);

  const rows = artists
    .map((artist) => {
      const works = byArtist.get(artist.id) ?? [];
      const hidden = works.filter((a) => a.hidden).length;
      return {
        artist,
        shown: works.length - hidden,
        hidden,
        sold: works.filter((a) => a.availability === "sold").length,
        // The platform admin's own artist has no limit.
        limit: artist.id === me.id ? null : MAX_HIDDEN_ARTWORKS,
      };
    })
    // Artists closest to the hidden limit first.
    .sort((x, y) => y.hidden - x.hidden || x.artist.name.localeCompare(y.artist.name));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl">Artists</h1>
        <p className="text-sm text-muted-foreground">
          How many works each artist shows and hides. Artists can keep up to {MAX_HIDDEN_ARTWORKS} works hidden; works
          in Deleted items aren&apos;t counted.
        </p>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">No artists yet.</CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-border bg-background">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-border bg-muted/60 text-left text-xs uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Artist</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">On site</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Hidden</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Sold</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(({ artist, shown, hidden, sold, limit }) => (
                <tr key={artist.id}>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {artist.approvedAt ? (
                        <Link href={artistPath(artist.slug)} target="_blank" className="font-medium underline-offset-4 hover:underline">
                          {artist.name}
                        </Link>
                      ) : (
                        <span className="font-medium">{artist.name}</span>
                      )}
                      {!artist.approvedAt && <Badge variant="muted">Not live yet</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">/artists/{artist.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{shown}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {limit === null ? (
                      <span title="No limit">{hidden}</span>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        {hidden >= limit && <Badge variant="warning">At limit</Badge>}
                        {hidden} of {limit}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{sold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
