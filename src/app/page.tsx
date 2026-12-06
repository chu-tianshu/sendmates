import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConsentForm } from "@/components/ConsentForm";
import { SampleProfileCard } from "@/components/SampleProfileCard";

export const instant = false;

const errors: Record<string, string> = {
  consent: "You need to agree before we can create or open your account.",
  signin: "Sign-in didn't complete. Please try again.",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/welcome");

  const { error } = await searchParams;

  return (
    <main className="mx-auto max-w-2xl space-y-8 px-6 py-12">
      <header className="space-y-2">
        <h1 className="text-4xl font-semibold tracking-tight">Sendmates</h1>
        <p className="text-lg text-zinc-600">
          Find outdoor boulderers who want to climb the same boulders you do,
          then connect and take it offline.
        </p>
      </header>

      {error && errors[error] && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {errors[error]}
        </p>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Before you sign in, please read this</h2>
        <p className="text-zinc-700">
          Sendmates works by making climbers discoverable to each other.{" "}
          <strong>There are no private profiles.</strong> If you continue, your
          profile will be visible to other signed-in climbers.
        </p>

        <SampleProfileCard />

        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-lg bg-zinc-50 p-4">
            <h3 className="mb-2 font-semibold">Other signed-in climbers can see</h3>
            <ul className="list-disc space-y-1 pl-5 text-zinc-700">
              <li>Your display name and avatar</li>
              <li>Your bio and general home region</li>
              <li>Your grade range and style preferences</li>
              <li>Your wishlist of boulder problems</li>
              <li>Your send history, only if you choose to share it</li>
            </ul>
          </div>
          <div className="rounded-lg bg-zinc-50 p-4">
            <h3 className="mb-2 font-semibold">Never shown to others</h3>
            <ul className="list-disc space-y-1 pl-5 text-zinc-700">
              <li>Your Google email or account</li>
              <li>Your exact address or location</li>
              <li>When you were last active</li>
              <li>Who viewed your profile</li>
              <li>Whether you rejected or ignored a request</li>
            </ul>
          </div>
        </div>

        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Your Instagram handle or phone number</strong> is shared only
          with climbers you both agree to match with. No one else can see it.
        </p>

        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-600">
          <li>You can edit or remove anything, or delete your account and all your data, at any time.</li>
          <li>Meeting people for outdoor climbing carries real risk. Use judgment, and you can block or report anyone.</li>
          <li>Your profile is not discoverable until you review and publish it.</li>
        </ul>
      </section>

      <ConsentForm />
    </main>
  );
}
