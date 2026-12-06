import { Suspense } from "react";
import { TabNav } from "@/components/TabNav";
import { createClient } from "@/lib/supabase/server";

// Pending invites for the badge on the Notifications tab. Errors just hide it.
async function Nav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let invites = 0;
  if (user) {
    const { count } = await supabase
      .from("match_requests")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .eq("status", "pending");
    invites = count ?? 0;
  }
  return <TabNav invites={invites} />;
}

// Each page checks the session itself, since layouts don't re-render on
// client navigation (so the badge refreshes on reload or after a response).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-6 pt-8 pb-12">
      <p className="mb-4 text-xl font-semibold tracking-tight">Sendmates</p>
      <Suspense fallback={<TabNav />}>
        <Nav />
      </Suspense>
      <main className="pt-8">{children}</main>
    </div>
  );
}
