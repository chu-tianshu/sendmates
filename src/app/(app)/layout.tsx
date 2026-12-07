import { Suspense } from "react";
import { SaveToast } from "@/components/SaveToast";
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
    <>
      <Suspense fallback={<TabNav />}>
        <Nav />
      </Suspense>
      <div className="mx-auto w-full max-w-2xl px-5 pt-5 pb-24">
        <main className="page-in">{children}</main>
      </div>
      <SaveToast />
    </>
  );
}
