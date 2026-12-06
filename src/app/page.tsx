import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConsentForm } from "@/components/ConsentForm";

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
  if (user) redirect("/recommendations");

  const { error } = await searchParams;

  return (
    <main className="mx-auto max-w-2xl space-y-8 px-6 py-12">
      <header className="space-y-2">
        <h1 className="text-4xl font-semibold tracking-tight">Sendmates</h1>
        <p className="text-lg text-zinc-600">
          Find and connect with like-minded boulderers, share pads, spray beta, and hop on the send train.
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

        <div className="space-y-4">
          <div className="rounded-xl border-2 border-green-600 bg-green-50 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-green-900">
              <span aria-hidden>✓</span> What other signed-in climbers CAN see
            </h3>
            <ul className="space-y-1.5 text-green-950">
              <li>Your display name and avatar</li>
              <li>Your bio and general home region</li>
              <li>Your grade range, style preferences and favorite crags</li>
              <li>Your wishlist of boulder problems</li>
              <li>Your height and wingspan</li>
              <li>Your notable sends</li>
            </ul>
          </div>

          <div className="rounded-xl border-2 border-amber-500 bg-amber-50 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-amber-900">
              <span aria-hidden>🔒</span> Seen ONLY with your approval
            </h3>
            <ul className="space-y-1.5 text-amber-950">
              <li>Your Instagram handle</li>
              <li>Your phone number</li>
            </ul>
            <p className="mt-3 text-sm font-medium text-amber-900">
              Shared only with a climber when you both agree to match. Nobody
              else ever sees them.
            </p>
          </div>

          <div className="rounded-xl border-2 border-red-600 bg-red-50 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-red-900">
              <span aria-hidden>✕</span> NEVER shown to anyone
            </h3>
            <ul className="space-y-1.5 text-red-950">
              <li>Your Google email or account</li>
              <li>Your exact address or location</li>
              <li>When you were last active</li>
              <li>Who viewed your profile</li>
              <li>Whether you rejected or ignored a request</li>
            </ul>
          </div>
        </div>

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
