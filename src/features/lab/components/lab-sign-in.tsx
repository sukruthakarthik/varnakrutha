"use client";

import { useActionState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CHILD_AGE_RANGES, type ChildAgeRange } from "@/types";
import { joinLab, requestLabLink, type LabFormState } from "../member-actions";

const initialState: LabFormState = { error: null };

const AGE_LABELS: Record<ChildAgeRange, string> = {
  "under-5": "Under 5",
  "5-7": "5–7",
  "8-10": "8–10",
  "11-13": "11–13",
  "14+": "14+",
};

function CheckEmail() {
  return (
    <div role="status" className="flex gap-3 rounded-sm border border-border bg-secondary p-4 text-sm">
      <MailCheck className="size-5 shrink-0 text-primary" aria-hidden />
      <p>
        Check your email for a sign-in link. It works once and expires in about an hour; open it on the device you
        want to use the Lab on. Nothing there? Look in spam, or try again in a minute.
      </p>
    </div>
  );
}

const FieldError = ({ messages }: { messages?: string[] }) =>
  messages?.[0] ? <p className="text-xs text-destructive">{messages[0]}</p> : null;

/** Join the Lab: name, email, children's age ranges, city. Parents only. */
export function LabJoinForm() {
  const [state, formAction, pending] = useActionState(joinLab, initialState);
  if (state.sent) return <CheckEmail />;
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-5">
      {/* Honeypot: hidden from people, filled in by bots. */}
      <div aria-hidden className="hidden">
        <label htmlFor="lab-company">Company</label>
        <input id="lab-company" name="company" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lab-name">Your name</Label>
        <Input id="lab-name" name="name" autoComplete="name" required maxLength={100} />
        <FieldError messages={errors.name} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lab-email">Email</Label>
        <Input id="lab-email" name="email" type="email" autoComplete="email" required maxLength={200} />
        <FieldError messages={errors.email} />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Your child&apos;s age (tick all that apply)</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {CHILD_AGE_RANGES.map((range) => (
            <label key={range} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="childAgeRanges" value={range} /> {AGE_LABELS[range]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="lab-city">City (optional)</Label>
        <Input id="lab-city" name="city" autoComplete="address-level2" maxLength={100} />
      </div>
      <div className="space-y-1">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="adult" required className="mt-1" />
          I&apos;m a parent or guardian, 18 or over. Children use the Lab through my sign-in.
        </label>
        <FieldError messages={errors.adult} />
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        Join the Lab
      </Button>
      <p className="text-xs text-muted-foreground">
        We keep your name, email, these answers and when you last visited, to run the Lab. Nothing about your
        child is collected. See the <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a>.
      </p>
    </form>
  );
}

/** For parents who already joined: emails a sign-in link. */
export function LabSignIn() {
  const [state, formAction, pending] = useActionState(requestLabLink, initialState);
  if (state.sent) return <CheckEmail />;
  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="lab-signin-email">Email</Label>
        <Input id="lab-signin-email" name="email" type="email" autoComplete="email" required maxLength={200} />
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" variant="outline" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        Email me a sign-in link
      </Button>
    </form>
  );
}
