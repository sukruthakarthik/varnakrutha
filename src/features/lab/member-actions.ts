"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isSupabase } from "@/lib/env";
import { MOCK_LAB_COOKIE, MOCK_LAB_TTL_SECONDS, createMockLabToken, getLabMember } from "@/lib/lab-access";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import {
  findLabMemberByEmail,
  isEmailBlocked,
  registerLabMember,
  removeLabMember,
  sendLabSignInLink,
} from "@/services/lab-members";
import { CHILD_AGE_RANGES } from "@/types";

export interface LabFormState {
  error: string | null;
  /** Set once the sign-in email has been sent. */
  sent?: boolean;
  fieldErrors?: Record<string, string[] | undefined>;
}

const emailSchema = z.string().trim().toLowerCase().email("Please enter a valid email").max(200);

const joinSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  email: emailSchema,
  childAgeRanges: z.array(z.enum(CHILD_AGE_RANGES)).max(CHILD_AGE_RANGES.length),
  city: z
    .string()
    .trim()
    .max(100)
    .transform((v) => (v === "" ? null : v)),
  adult: z.literal("on", { errorMap: () => ({ message: "Please confirm you're a parent or guardian, 18 or over" }) }),
});

const SENT: LabFormState = { error: null, sent: true };

/** Mock mode has no email, so it signs you in straight away (local testing only). */
async function startMockSession(memberId: string): Promise<never> {
  (await cookies()).set(MOCK_LAB_COOKIE, createMockLabToken(memberId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MOCK_LAB_TTL_SECONDS,
  });
  redirect("/lab");
}

export async function joinLab(_prev: LabFormState, formData: FormData): Promise<LabFormState> {
  // Honeypot: bots fill every field. Pretend it worked.
  if (formData.get("company")) return SENT;
  if (!rateLimit(`lab-join:${await getClientIp()}`, 3, 60 * 60 * 1000)) {
    return { error: "Too many attempts. Please try again in an hour." };
  }

  const parsed = joinSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    childAgeRanges: formData.getAll("childAgeRanges"),
    city: formData.get("city") ?? "",
    adult: formData.get("adult"),
  });
  if (!parsed.success) {
    return { error: "Please check the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const { name, email, childAgeRanges, city } = parsed.data;

  let memberId: string;
  try {
    if (await isEmailBlocked(email)) return { error: "This email can't join the Lab. Please contact us if you think that's a mistake." };
    // Someone who already joined just gets a new link; their details aren't changed by an unverified form.
    const member = (await findLabMemberByEmail(email)) ?? (await registerLabMember({ name, email, childAgeRanges, city }));
    memberId = member.id;
    if (isSupabase) await sendLabSignInLink(member.email);
  } catch (error) {
    console.error("[lab] join failed", error);
    return { error: "We couldn't sign you up just now. Please try again in a few minutes." };
  }
  return isSupabase ? SENT : startMockSession(memberId);
}

/** Emails a sign-in link to a parent who joined. Always gives the same reply, so it can't reveal who joined. */
export async function requestLabLink(_prev: LabFormState, formData: FormData): Promise<LabFormState> {
  if (!rateLimit(`lab-link:${await getClientIp()}`, 5, 15 * 60 * 1000)) {
    return { error: "Too many attempts. Please wait 15 minutes and try again." };
  }
  const email = emailSchema.safeParse(formData.get("email") ?? "");
  if (!email.success) return { error: "Please enter a valid email." };

  const member = await findLabMemberByEmail(email.data).catch(() => null);
  if (!isSupabase) {
    if (member) return startMockSession(member.id);
    return { error: "Mock mode: no Lab member has that email. Join first." };
  }
  if (member) {
    try {
      await sendLabSignInLink(member.email);
    } catch (error) {
      console.error("[lab] sign-in link failed", error);
    }
  }
  return SENT;
}

async function endSession() {
  if (isSupabase) {
    const { createServerSupabaseClient } = await import("@/lib/supabase/server");
    await (await createServerSupabaseClient()).auth.signOut().catch(() => undefined);
  } else {
    (await cookies()).delete(MOCK_LAB_COOKIE);
  }
}

export async function labSignOut(): Promise<void> {
  await endSession();
  redirect("/lab");
}

/** The parent leaves: their details are deleted and they're signed out. */
export async function leaveLab(): Promise<void> {
  const member = await getLabMember();
  // Sign out first: removing the member can delete their login, after which sign-out can't reach it.
  await endSession();
  if (member) await removeLabMember(member);
  redirect("/lab?left=1");
}
