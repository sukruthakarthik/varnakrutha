"use client";

import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/features/admin/components/confirm-dialog";
import type { LabMember } from "@/types";
import { formatDate } from "@/utils/format";
import { removeLabMemberAction } from "../admin-member-actions";

const DAY = 24 * 60 * 60 * 1000;

function lastVisit(iso: string | null, now: number): string {
  if (!iso) return "Not yet";
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 30 ? `${days} days ago` : formatDate(iso);
}

export function LabMemberList({ members, now }: { members: LabMember[]; now: number }) {
  const router = useRouter();

  async function remove(member: LabMember, block: boolean) {
    const res = await removeLabMemberAction(member.id, { block });
    if (!res.ok) return void toast.error(res.error);
    toast.success(block ? `Removed and blocked ${member.name}` : `Removed ${member.name}`);
    router.refresh();
  }

  if (members.length === 0) {
    return <EmptyState icon={Users} title="No members yet" description="Parents who join at /lab appear here." />;
  }

  return (
    <div className="overflow-x-auto rounded-sm border border-border bg-background">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="border-b border-border bg-muted/60 text-left text-xs uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Parent</th>
            <th scope="col" className="px-4 py-3 font-medium">Child&apos;s age</th>
            <th scope="col" className="px-4 py-3 font-medium">City</th>
            <th scope="col" className="px-4 py-3 font-medium">Joined</th>
            <th scope="col" className="px-4 py-3 font-medium">Last visit</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {members.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-3">
                <p className="font-medium">{m.name}</p>
                <a href={`mailto:${m.email}`} className="text-xs text-muted-foreground hover:underline">
                  {m.email}
                </a>
              </td>
              <td className="px-4 py-3">{m.childAgeRanges.length ? m.childAgeRanges.join(", ") : "—"}</td>
              <td className="px-4 py-3">{m.city ?? "—"}</td>
              <td className="px-4 py-3">{formatDate(m.createdAt)}</td>
              <td className="px-4 py-3">{lastVisit(m.lastSeenAt, now)}</td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  <ConfirmDialog
                    title={`Remove ${m.name}?`}
                    description="Their access ends straight away and their details are deleted. They can join again."
                    confirmLabel="Remove"
                    onConfirm={() => remove(m, false)}
                    trigger={<Button variant="ghost" size="sm">Remove</Button>}
                  />
                  <ConfirmDialog
                    title={`Remove and block ${m.name}?`}
                    description={`Their access ends straight away, their details are deleted, and ${m.email} can't join again. You can unblock it later (see the moderation guide).`}
                    confirmLabel="Remove and block"
                    onConfirm={() => remove(m, true)}
                    trigger={
                      <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                        Block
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
