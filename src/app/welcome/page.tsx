import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function Welcome() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-6">
      <h1 className="text-3xl font-semibold tracking-tight">You&apos;re in.</h1>
      <p className="text-zinc-600">
        Your consent is recorded. Profile setup is the next thing we&apos;re
        building.
      </p>
      <form action="/auth/signout" method="post">
        <button className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100">
          Sign out
        </button>
      </form>
    </main>
  );
}
