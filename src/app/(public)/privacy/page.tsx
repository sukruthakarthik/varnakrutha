import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/common/section-heading";
import { defaultOpenGraph, siteConfig } from "@/lib/site";
import { getCurrentArtist } from "@/services";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${siteConfig.name} collects, uses and protects the details you share through this website.`,
  alternates: { canonical: "/privacy" },
  openGraph: { ...defaultOpenGraph, url: "/privacy", title: `Privacy Policy | ${siteConfig.name}` },
};

const LAST_UPDATED = "30 November 2026";

export default async function PrivacyPage() {
  const artist = await getCurrentArtist();
  const contact = siteConfig.contactEmail ? (
    <a href={`mailto:${siteConfig.contactEmail}`} className="underline underline-offset-4 hover:text-primary">
      {siteConfig.contactEmail}
    </a>
  ) : (
    <Link href="/contact" className="underline underline-offset-4 hover:text-primary">
      the contact form
    </Link>
  );

  return (
    <div className="container-page max-w-3xl space-y-10 py-16 md:py-20">
      <SectionHeading as="h1" eyebrow="Your data" title="Privacy Policy" description={`Last updated ${LAST_UPDATED}`} />

      <div className="space-y-8 leading-relaxed text-foreground/85 [&_h2]:mb-3 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        <section>
          <h2>Who we are</h2>
          <p>
            {siteConfig.name} is an online gallery of original paintings, run by {artist.name} (&ldquo;we&rdquo;,
            &ldquo;us&rdquo;). We are responsible for the personal data you share here.
          </p>
        </section>

        <section>
          <h2>What we collect</h2>
          <p>When you send a message through the contact or enquiry form, we collect:</p>
          <ul>
            <li>your name and email address</li>
            <li>your phone number, if you choose to give it</li>
            <li>the subject and message you write, and the artwork you asked about</li>
          </ul>
          <p className="mt-3">
            When an artist applies to be featured, we also collect their city, the links they share to their
            work, and what they write about themselves.
          </p>
          <p className="mt-3">
            When you buy or reserve a painting, we also collect your delivery address and keep a record of the
            order and its payment (amount, date and payment reference). We never see or store your card or bank
            details: online payments are handled by our payment provider.
          </p>
          <p className="mt-3">
            When a parent or guardian joins the Lab (our learning resources for children), we collect their name,
            email address, the age ranges of their children they choose to tick, their city if they give it, when
            they joined and when they last visited. We do not collect any details about children, and children
            do not have their own accounts. Signing in sets a cookie that keeps you signed in; it is not used for
            tracking.
          </p>
          <p className="mt-3">
            We do not use advertising or tracking cookies. Browsing the gallery does not require you to share
            any personal details.
          </p>
        </section>

        <section>
          <h2>How we use it</h2>
          <p>
            Only to reply to your message and, if you go ahead, to arrange a purchase, commission or
            delivery. When you buy a featured artist&apos;s painting, we share your name, contact details and
            delivery address with that artist after your payment, so they can deliver it. Artist applications are used only to review the application and reply to the artist. Lab details are used only to run the Lab, send you sign-in links, and see who uses it so we can decide what to add. We do not sell your details, share them for marketing, or add you to a mailing list.
          </p>
        </section>

        <section>
          <h2>Where it is stored</h2>
          <p>
            Messages and orders are stored securely with our database provider, Supabase. The website is hosted
            by Vercel. Online payments are processed by Razorpay, when enabled. These providers process data on our behalf and only as needed to run the site.
          </p>
        </section>

        <section>
          <h2>How long we keep it</h2>
          <p>
            We keep your message only as long as needed to respond and to keep records of any sale, and then
            delete it. Order and payment records are kept for as long as tax law requires (typically eight
            years). Artist applications that are not accepted are deleted once they have been answered. Lab details
            are kept while you are a member; choose &ldquo;Leave the Lab&rdquo; on the Lab page to delete them at
            any time.
          </p>
          <p>
            Messages and applications we identify as spam or abuse are kept for up to 12 months, and the email
            address they came from is added to a block list, so we can stop repeat spam. If you think your
            address was blocked by mistake, contact us and we will remove it.
          </p>
        </section>

        <section>
          <h2>Your rights</h2>
          <p>
            Under India&rsquo;s Digital Personal Data Protection Act, 2023, you can ask us to access, correct
            or delete your personal data, or withdraw your consent, at any time. Contact us at {contact} and we
            will respond promptly.
          </p>
        </section>

        <section>
          <h2>Changes</h2>
          <p>If we change this policy, we will update it on this page with a new date.</p>
        </section>
      </div>
    </div>
  );
}
