import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabase } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { getMockDb, persistMockDb } from "@/services/mock/store";
import { RepositoryError } from "@/services/types";
import type { ChildAgeRange, LabMember } from "@/types";

// Parents who joined the shared Lab (/lab). Supabase: the lab_members table, read and written with the
// service-role client, because parents have no admin rights and visitors aren't signed in yet.
// Callers check permissions first.

export interface LabMemberInput {
  name: string;
  email: string;
  childAgeRanges: ChildAgeRange[];
  city: string | null;
}

/** Where the emailed sign-in link lands: /auth/confirm signs the parent in, then opens the Lab. */
const LAB_LINK_REDIRECT = "/auth/confirm?next=/lab";
/** Last visit is saved at most this often, so browsing the Lab doesn't write on every page. */
const LAST_SEEN_EVERY_MS = 60 * 60 * 1000;

const normalise = (email: string) => email.trim().toLowerCase();

interface LabMemberRow {
  id: string;
  user_id: string;
  name: string;
  email: string;
  child_age_ranges: ChildAgeRange[] | null;
  city: string | null;
  created_at: string;
  last_seen_at: string | null;
}

const toMember = (r: LabMemberRow): LabMember => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  email: r.email,
  childAgeRanges: r.child_age_ranges ?? [],
  city: r.city,
  createdAt: r.created_at,
  lastSeenAt: r.last_seen_at,
});

async function admin(): Promise<SupabaseClient> {
  const { createAdminSupabaseClient } = await import("@/lib/supabase/admin");
  return createAdminSupabaseClient();
}

function fail(error: { message: string } | null) {
  if (error) throw new RepositoryError(error.message);
}

/** ilike treats % and _ as wildcards; escape them so only this exact address matches. */
const exactEmail = (email: string) => normalise(email).replace(/[\\%_]/g, (c) => `\\${c}`);

export async function listLabMembers(): Promise<LabMember[]> {
  if (!isSupabase) {
    return [...(await getMockDb()).labMembers].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const { data, error } = await (await admin())
    .from("lab_members")
    .select("*")
    .order("created_at", { ascending: false });
  fail(error);
  return ((data ?? []) as LabMemberRow[]).map(toMember);
}

export async function findLabMemberByUserId(userId: string): Promise<LabMember | null> {
  if (!isSupabase) return (await getMockDb()).labMembers.find((m) => m.userId === userId) ?? null;
  const { data, error } = await (await admin()).from("lab_members").select("*").eq("user_id", userId).maybeSingle<LabMemberRow>();
  fail(error);
  return data ? toMember(data) : null;
}

export async function findLabMemberByEmail(email: string): Promise<LabMember | null> {
  if (!isSupabase) return (await getMockDb()).labMembers.find((m) => m.email === normalise(email)) ?? null;
  const { data, error } = await (await admin())
    .from("lab_members")
    .select("*")
    .ilike("email", exactEmail(email))
    .limit(1)
    .maybeSingle<LabMemberRow>();
  fail(error);
  return data ? toMember(data) : null;
}

export async function findLabMemberById(id: string): Promise<LabMember | null> {
  if (!isSupabase) return (await getMockDb()).labMembers.find((m) => m.id === id) ?? null;
  const { data, error } = await (await admin()).from("lab_members").select("*").eq("id", id).maybeSingle<LabMemberRow>();
  fail(error);
  return data ? toMember(data) : null;
}

/** True if the email is on the block list (Admin → Lab members → Remove and block, or spam elsewhere). */
export async function isEmailBlocked(email: string): Promise<boolean> {
  if (!isSupabase) return (await getMockDb()).blockedEmails.some((b) => b.email === normalise(email));
  const { data, error } = await (await admin()).from("blocked_emails").select("email").eq("email", normalise(email)).maybeSingle();
  fail(error);
  return Boolean(data);
}

/**
 * Adds the parent to the Lab, or updates their details if the email already joined. In Supabase this also
 * makes sure the email has a login: a new one (marked confirmed, since nothing works until they click the
 * emailed link) or the existing one, e.g. an artist's.
 */
export async function registerLabMember(input: LabMemberInput): Promise<LabMember> {
  const email = normalise(input.email);
  const details = { name: input.name, childAgeRanges: input.childAgeRanges, city: input.city };

  if (!isSupabase) {
    const db = await getMockDb();
    const existing = db.labMembers.find((m) => m.email === email);
    if (existing) {
      Object.assign(existing, details);
      await persistMockDb(db);
      return existing;
    }
    const id = crypto.randomUUID();
    const member: LabMember = { id, userId: id, email, ...details, createdAt: new Date().toISOString(), lastSeenAt: null };
    db.labMembers.push(member);
    await persistMockDb(db);
    return member;
  }

  const client = await admin();
  const userId = await findOrCreateUser(client, email, input.name);
  const { data, error } = await client
    .from("lab_members")
    .upsert(
      { user_id: userId, email, name: details.name, child_age_ranges: details.childAgeRanges, city: details.city },
      { onConflict: "user_id" },
    )
    .select("*")
    .single<LabMemberRow>();
  fail(error);
  if (!data) throw new RepositoryError("Couldn't save your details");
  return toMember(data);
}

async function findOrCreateUser(client: SupabaseClient, email: string, name: string): Promise<string> {
  const { data, error } = await client.auth.admin.createUser({ email, email_confirm: true, user_metadata: { name } });
  if (!error && data.user) return data.user.id;
  // Usually "already registered": reuse that login.
  for (let page = 1; page <= 50; page++) {
    const { data: list, error: listError } = await client.auth.admin.listUsers({ page, perPage: 200 });
    fail(listError);
    const match = list.users.find((u) => u.email?.toLowerCase() === email);
    if (match) return match.id;
    if (list.users.length < 200) break;
  }
  throw new RepositoryError(`Couldn't create the login: ${error?.message ?? "unknown error"}`);
}

/** Emails a one-time sign-in link (Supabase's Magic Link email). Supabase only. */
export async function sendLabSignInLink(email: string): Promise<void> {
  const { createPublicSupabaseClient } = await import("@/lib/supabase/server");
  const { error } = await createPublicSupabaseClient().auth.signInWithOtp({
    email: normalise(email),
    options: { shouldCreateUser: false, emailRedirectTo: absoluteUrl(LAB_LINK_REDIRECT) },
  });
  if (error) throw new RepositoryError(`Couldn't send the sign-in email: ${error.message}`);
}

/** Records a visit, at most once an hour. */
export async function touchLabMemberLastSeen(member: LabMember): Promise<void> {
  if (member.lastSeenAt && Date.now() - new Date(member.lastSeenAt).getTime() < LAST_SEEN_EVERY_MS) return;
  const now = new Date().toISOString();
  if (!isSupabase) {
    const db = await getMockDb();
    const row = db.labMembers.find((m) => m.id === member.id);
    if (row) {
      row.lastSeenAt = now;
      await persistMockDb(db);
    }
    return;
  }
  const { error } = await (await admin()).from("lab_members").update({ last_seen_at: now }).eq("id", member.id);
  // A missed visit isn't worth failing the page for.
  if (error) console.error("[lab] couldn't record visit", error.message);
}

/**
 * Removes the parent from the Lab, which ends their access straight away. In Supabase their login is deleted
 * too, unless it also belongs to an artist or an admin.
 */
export async function removeLabMember(member: LabMember): Promise<void> {
  if (!isSupabase) {
    const db = await getMockDb();
    db.labMembers = db.labMembers.filter((m) => m.id !== member.id);
    await persistMockDb(db);
    return;
  }
  const client = await admin();
  fail((await client.from("lab_members").delete().eq("id", member.id)).error);

  const [artistLink, platformLink] = await Promise.all([
    client.from("artist_admins").select("user_id").eq("user_id", member.userId).limit(1),
    client.from("platform_admins").select("user_id").eq("user_id", member.userId).limit(1),
  ]);
  if (artistLink.error || platformLink.error || artistLink.data?.length || platformLink.data?.length) return;
  const { error } = await client.auth.admin.deleteUser(member.userId);
  if (error) console.error("[lab] couldn't delete the login of a removed member", error.message);
}
