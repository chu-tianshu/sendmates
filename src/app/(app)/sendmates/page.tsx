import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { gradeLabel } from "@/lib/grades";
import { respondToRequest, withdrawRequest } from "../actions";

export const instant = false;

type Row = {
  request_id: number;
  kind: "match" | "incoming" | "outgoing";
  profile_id: string;
  display_name: string;
  home_region: string | null;
  grade_min: number | null;
  grade_max: number | null;
  instagram_handle: string | null;
  phone: string | null;
};

const btn = "rounded-lg px-3 py-1.5 text-sm font-medium";

function Who({ r }: { r: Row }) {
  const sub = [
    r.home_region,
    r.grade_min != null && r.grade_max != null
      ? `${gradeLabel(Number(r.grade_min))}–${gradeLabel(Number(r.grade_max))}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div>
      <p className="font-semibold">{r.display_name}</p>
      {sub && <p className="text-sm text-zinc-500">{sub}</p>}
    </div>
  );
}

export default async function SendmatesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const { data, error } = await supabase.rpc("sendmates");
  const rows = (data ?? []) as Row[];
  const matches = rows.filter((r) => r.kind === "match");
  const incoming = rows.filter((r) => r.kind === "incoming");
  const outgoing = rows.filter((r) => r.kind === "outgoing");

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">Sendmates</h1>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Couldn&apos;t load your sendmates. Please try again.
        </p>
      )}

      {incoming.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Requests for you</h2>
          <ul className="space-y-3">
            {incoming.map((r) => (
              <li key={r.request_id} className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 p-4">
                <Who r={r} />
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
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">Your sendmates</h2>
        {matches.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600">
            No sendmates yet. Press Match on a recommendation to send a request.
          </p>
        ) : (
          <ul className="space-y-3">
            {matches.map((r) => (
              <li key={r.request_id} className="space-y-2 rounded-xl border border-zinc-200 p-4">
                <Who r={r} />
                <p className="text-sm text-zinc-700">
                  {r.instagram_handle || r.phone ? (
                    [
                      r.instagram_handle && `Instagram: @${r.instagram_handle.replace(/^@/, "")}`,
                      r.phone && `Phone: ${r.phone}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  ) : (
                    <span className="text-zinc-500">No contact info shared yet.</span>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {outgoing.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Requested</h2>
          <ul className="space-y-3">
            {outgoing.map((r) => (
              <li key={r.request_id} className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 p-4">
                <Who r={r} />
                <form action={withdrawRequest}>
                  <input type="hidden" name="request_id" value={r.request_id} />
                  <button className={`${btn} border border-zinc-300 hover:bg-zinc-100`}>
                    Withdraw
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
