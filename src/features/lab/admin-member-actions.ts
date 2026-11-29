"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, type ActionResult } from "@/lib/action-result";
import { requirePlatformAdminAction } from "@/lib/auth";
import { findLabMemberById, removeLabMember } from "@/services/lab-members";

/** Admin only. Removes the parent from the Lab; their access ends straight away. They may join again. */
export async function removeLabMemberAction(id: string, { block = false } = {}): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdminAction();
    const member = await findLabMemberById(z.string().uuid().parse(id));
    if (!member) return { ok: false, error: "That member has already been removed." };
    // Block first, so they can't rejoin in between.
    if (block) await admin.dataSource.blocklist.block(member.email, `Removed from the Lab: ${member.name}`);
    await removeLabMember(member);
    revalidatePath("/admin/lab/members");
    return { ok: true, data: undefined };
  } catch (error) {
    return actionError(error, "Couldn't remove the member.");
  }
}
