import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PersonLine } from "@/components/PersonLine";
import type { SendmateRow } from "@/lib/sendmates";
import { respondToRequest } from "../actions";

export const instant = false;

const RECENT_MS = 14 * 24 * 60 * 60 * 1000;
const btn = "rounded-lg px-3 py-1.5 text-sm font-medium";

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const { data, error } = await supabase.rpc("sendmates");
  const rows = (data ?? []) as SendmateRow[];
  const invites = rows.filter((r) => r.kind === "incoming");
  // Requests I sent that were accepted recently. Rejections are never shown.
  const accepted = rows.filter(
    (r) =>
      r.kind === "match" &&
      r.i_requested &&
      // eslint-disable-next-line react-hooks/purity
      Date.now() - new Date(r.created_at).getTime() < RECENT_MS,
  );

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Couldn&apos;t load your notifications. Please try again.
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">Invites to connect</h2>
        {invites.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600">
            No pending invites.
          </p>
        ) : (
          <ul className="space-y-3">
            {invites.map((r) => (
              <li key={r.request_id} className="space-y-3 rounded-xl border border-zinc-200 p-4">
                <div className="flex items-center justify-between gap-4">
                  <PersonLine
                    name={r.display_name}
                    region={r.home_region}
                    gradeMin={r.grade_min}
                    gradeMax={r.grade_max}
                  />
                  <div className="flex gap-2">
                    <form action={respondToRequest}>
                      <input type="hidden" name="request_id" value={r.request_id} />
                      <input type="hidden" name="decision" value="accept" />
                      <button className={`${btn} bg-zinc-900 text-white`}>Accept</button>
                    </form>
                    <form action={respondToRequest}>
                      <input type="hidden" name="request_id" value={r.request_id} />
                      <input type="hidden" name="decision" value="reject" />
                      <button className={`${btn} border border-zinc-300 hover:bg-zinc-100`}>
                        Reject
                      </button>
                    </form>
                  </div>
                </div>
                <p className="text-xs text-zinc-500">
                  Accepting shares your Instagram/phone with each other.
                  Rejecting is silent: they won&apos;t be told.
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {accepted.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Accepted</h2>
          <ul className="space-y-2">
            {accepted.map((r) => (
              <li key={r.request_id} className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">
                <strong>{r.display_name}</strong> accepted your request.{" "}
                <Link href="/sendmates" className="font-medium underline">
                  See their contact info
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
