import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getAdmin } from "@/lib/auth";
import { isSupabase } from "@/lib/env";
import { secret } from "@/lib/lab-links";
import { findLabMemberById, findLabMemberByUserId } from "@/services/lab-members";
import type { LabMember } from "@/types";

// Who may use the shared Lab (/lab): parents who joined (a lab_members row), and platform admins.
// Lab members can list and open files only; uploading and deleting stay in Admin → Lab.
// Supabase: the parent signs in with an emailed link (a normal Supabase session).
// Mock mode: no emails, so joining signs you in with a signed cookie holding the member id.

export type LabAccess = { kind: "member"; member: LabMember } | { kind: "admin" } | null;

export const MOCK_LAB_COOKIE = "vk_lab_member";
export const MOCK_LAB_TTL_SECONDS = 30 * 24 * 60 * 60;

const sign = (payload: string) => createHmac("sha256", secret()).update(`lab-member|${payload}`).digest("base64url");

export function createMockLabToken(memberId: string): string {
  const payload = `${memberId}.${Math.floor(Date.now() / 1000) + MOCK_LAB_TTL_SECONDS}`;
  return `${payload}.${sign(payload)}`;
}

function readMockLabToken(token: string | undefined): string | null {
  const [id, exp, signature, ...rest] = token?.split(".") ?? [];
  if (!id || !exp || !signature || rest.length || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return null;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received) ? id : null;
}

/** The current visitor's Lab member record, if they joined and are signed in. */
export async function getLabMember(): Promise<LabMember | null> {
  if (!isSupabase) {
    const id = readMockLabToken((await cookies()).get(MOCK_LAB_COOKIE)?.value);
    return id ? findLabMemberById(id) : null;
  }
  const { createServerSupabaseClient } = await import("@/lib/supabase/server");
  const {
    data: { user },
  } = await (await createServerSupabaseClient()).auth.getUser();
  return user ? findLabMemberByUserId(user.id) : null;
}

export async function getLabAccess(): Promise<LabAccess> {
  const member = await getLabMember();
  if (member) return { kind: "member", member };
  return (await getAdmin())?.isPlatformAdmin ? { kind: "admin" } : null;
}
