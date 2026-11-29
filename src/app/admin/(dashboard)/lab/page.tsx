import Link from "next/link";
import { LabManager } from "@/features/lab/components/lab-manager";
import { requirePlatformAdminPage } from "@/lib/auth";
import { isSupabase } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { listLabFiles, type LabFile } from "@/services/lab";

export const metadata = { title: "Lab" };
export const dynamic = "force-dynamic";

/** Manage Lab resources; admins only (artists get a 404). Parents open them at /lab. */
export default async function LabPage() {
  await requirePlatformAdminPage();
  let files: LabFile[] = [];
  let loadError: string | null = null;
  try {
    files = await listLabFiles();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Couldn't load the Lab.";
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl">Lab</h1>
        <p className="text-sm text-muted-foreground">
          Study resources, not shown on the public website. Parents join at{" "}
          <a href={absoluteUrl("/lab")} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
            {absoluteUrl("/lab")}
          </a>{" "}
          with their email and can open them (not upload or delete). See who joined in{" "}
          <Link href="/admin/lab/members" className="text-primary hover:underline">
            Lab members
          </Link>
          .
        </p>
      </div>
      {loadError && (
        <p role="alert" className="rounded-sm border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {loadError}
          {isSupabase && " If this is the first time, run supabase/migrations/20261103000000_lab_storage.sql in Supabase."}
        </p>
      )}
      <LabManager files={files} storage={isSupabase ? "supabase" : "local"} />
    </div>
  );
}
