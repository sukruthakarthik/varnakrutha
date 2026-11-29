import { LogOut } from "lucide-react";
import { Wordmark } from "@/components/common/wordmark";
import { ConfirmLeave } from "@/features/lab/components/confirm-leave";
import { LabLibrary } from "@/features/lab/components/lab-library";
import { LabJoinForm, LabSignIn } from "@/features/lab/components/lab-sign-in";
import { labSignOut } from "@/features/lab/member-actions";
import { getLabAccess } from "@/lib/lab-access";
import { listLabFiles, type LabFile } from "@/services/lab";
import { touchLabMemberLastSeen } from "@/services/lab-members";

export const metadata = { title: "Lab", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ error?: string; left?: string }> };

/** The shared Lab: parents join with their email and can open the resources. Admins manage files in Admin → Lab. */
export default async function SharedLabPage({ searchParams }: Props) {
  const { error, left } = await searchParams;
  const access = await getLabAccess();

  let files: LabFile[] = [];
  let loadError = false;
  if (access) {
    if (access.kind === "member") await touchLabMemberLastSeen(access.member);
    try {
      files = await listLabFiles();
    } catch (err) {
      console.error("[lab] list failed", err);
      loadError = true;
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10 md:py-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Wordmark />
          <h1 className="mt-2 text-4xl">Lab</h1>
          {access?.kind === "member" && <p className="text-sm text-muted-foreground">Hello, {access.member.name}.</p>}
        </div>
        {access?.kind === "member" && (
          <form action={labSignOut}>
            <button type="submit" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        )}
      </header>

      {!access ? (
        <div className="grid gap-10 md:grid-cols-[1.3fr_1fr]">
          <section className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Learning resources for children: interactive pages, worksheets and more. Free to join for parents and
              guardians.
            </p>
            {error === "link" && (
              <p role="alert" className="text-sm text-destructive">
                That sign-in link has expired or was already used. Ask for a new one.
              </p>
            )}
            {left && <p role="status" className="text-sm">You&apos;ve left the Lab and your details were deleted.</p>}
            <h2 className="font-serif text-2xl">Join</h2>
            <LabJoinForm />
          </section>
          <section className="space-y-4">
            <h2 className="font-serif text-2xl">Already joined?</h2>
            <p className="text-sm text-muted-foreground">We&apos;ll email you a link to sign in. No password needed.</p>
            <LabSignIn />
          </section>
        </div>
      ) : loadError ? (
        <p role="alert" className="text-sm text-destructive">
          Couldn&apos;t load the Lab. Please try again later.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Open any resource below. Links open in a new tab and work for 2 hours.</p>
          <LabLibrary files={files} />
          {access.kind === "member" && <ConfirmLeave />}
        </>
      )}
    </main>
  );
}
