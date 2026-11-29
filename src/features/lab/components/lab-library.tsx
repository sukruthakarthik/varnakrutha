import { ExternalLink, FileText, FlaskConical } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import type { LabFile } from "@/services/lab";

const titleCase = (folder: string) => folder.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Read-only list of Lab files for the shared Lab (/lab), grouped by subject.
 * Supporting files of an HTML page (CSS, scripts, fonts) are hidden; they load with the page.
 */
export function LabLibrary({ files }: { files: LabFile[] }) {
  const visible = files.filter((f) => !/\.(css|js|mjs|json|map|woff2?)$/i.test(f.name));
  const subjects = [...new Set(visible.map((f) => f.subject))].sort();

  if (subjects.length === 0) {
    return <EmptyState icon={FlaskConical} title="Nothing here yet" description="New resources will appear here." />;
  }

  return (
    <div className="space-y-8">
      {subjects.map((s) => (
        <section key={s} className="space-y-3">
          <h2 className="font-serif text-2xl">{titleCase(s)}</h2>
          <ul className="divide-y divide-border rounded-sm border border-border bg-background">
            {visible
              .filter((f) => f.subject === s)
              .map((f) => (
                <li key={f.path} className="flex items-center justify-between gap-3 p-4 text-sm">
                  <span className="flex min-w-0 items-center gap-3">
                    <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="truncate font-medium">{f.name}</span>
                  </span>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/lab/file?path=${encodeURIComponent(f.path)}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLink aria-hidden /> Open
                    </a>
                  </Button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
