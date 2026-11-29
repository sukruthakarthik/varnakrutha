import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LabMemberList } from "@/features/lab/components/lab-member-list";
import { requirePlatformAdminPage } from "@/lib/auth";
import { absoluteUrl } from "@/lib/site";
import { listLabMembers } from "@/services/lab-members";
import type { LabMember } from "@/types";

export const metadata = { title: "Lab members" };
export const dynamic = "force-dynamic";

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Parents who joined the shared Lab, with their last visit. Admins only. */
export default async function LabMembersPage() {
  await requirePlatformAdminPage();
  let members: LabMember[] = [];
  let loadError: string | null = null;
  try {
    members = await listLabMembers();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Couldn't load Lab members.";
  }
  const now = Date.now();
  const activeThisWeek = members.filter((m) => m.lastSeenAt && now - new Date(m.lastSeenAt).getTime() < WEEK).length;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/lab" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Lab
        </Link>
        <h1 className="mt-2 text-4xl">Lab members</h1>
        <p className="text-sm text-muted-foreground">
          Parents who joined at{" "}
          <a href={absoluteUrl("/lab")} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
            {absoluteUrl("/lab")}
          </a>
          . {members.length} member{members.length === 1 ? "" : "s"}, {activeThisWeek} visited in the last 7 days.
        </p>
      </div>
      {loadError ? (
        <p role="alert" className="rounded-sm border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {loadError} If this is the first time, run supabase/migrations/20261130000000_lab_members.sql in Supabase.
        </p>
      ) : (
        <LabMemberList members={members} now={now} />
      )}
    </div>
  );
}
