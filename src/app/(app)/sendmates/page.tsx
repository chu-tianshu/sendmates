import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { PersonLine } from "@/components/PersonLine";
import type { SendmateRow } from "@/lib/sendmates";
import { withdrawRequest } from "../actions";

export const instant = false;

type Row = SendmateRow;

function Who({ r }: { r: Row }) {
  return (
    <PersonLine
      name={r.display_name}
      region={r.home_region}
      gradeMin={r.grade_min}
      gradeMax={r.grade_max}
    />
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
      <h1 className="large-title">Sendmates</h1>

      {error && (
        <p role="alert" className="alert-error">
          Couldn&apos;t load your sendmates. Please try again.
        </p>
      )}

      {incoming.length > 0 && (
        <p className="alert-warn">
          You have {incoming.length} invite{incoming.length > 1 ? "s" : ""} waiting.{" "}
          <Link href="/notifications" className="font-medium underline">
            Review in Notifications
          </Link>
        </p>
      )}

      <section className="space-y-2">
        <h2 className="section-title">Your sendmates</h2>
        {matches.length === 0 ? (
          <p className="empty">
            No sendmates yet. Press Match on a recommendation to send a request.
          </p>
        ) : (
          <ul className="rise-in space-y-3">
            {matches.map((r) => (
              <li key={r.request_id} className="card space-y-2">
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
        <section className="space-y-2">
          <h2 className="section-title">Requested</h2>
          <ul className="rise-in space-y-3">
            {outgoing.map((r) => (
              <li key={r.request_id} className="card flex items-center justify-between gap-4">
                <Who r={r} />
                <form action={withdrawRequest}>
                  <input type="hidden" name="request_id" value={r.request_id} />
                  <button className="btn-secondary">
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
