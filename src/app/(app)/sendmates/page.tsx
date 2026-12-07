import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { PersonLine } from "@/components/PersonLine";
import { ClimberDetails } from "@/components/ClimberDetails";
import { ExpandableCard } from "@/components/ExpandableCard";
import { climberDetails } from "@/lib/climbers";
import { reasons, type Shared } from "@/lib/reasons";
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

  // If the reasons fail to load, the list still shows, just without them.
  const [{ data, error }, shared] = await Promise.all([
    supabase.rpc("sendmates"),
    supabase.rpc("sendmate_reasons"),
  ]);
  const why = new Map(
    ((shared.data ?? []) as (Shared & { profile_id: string })[]).map((s) => [
      s.profile_id,
      reasons(s),
    ]),
  );
  const rows = (data ?? []) as Row[];
  const matches = rows.filter((r) => r.kind === "match");
  const incoming = rows.filter((r) => r.kind === "incoming");
  const outgoing = rows.filter((r) => r.kind === "outgoing");
  const details = await climberDetails(supabase, rows.map((r) => r.profile_id));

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
              <ExpandableCard
                key={r.request_id}
                details={
                  details.has(r.profile_id) && <ClimberDetails c={details.get(r.profile_id)!} />
                }
              >
                <Who r={r} />
                {why.get(r.profile_id) && (
                  <p className="rounded-xl bg-zinc-50 px-3 py-2.5 text-sm leading-relaxed text-zinc-700">
                    <span className="font-medium text-accent">Why: </span>
                    {why.get(r.profile_id)}
                  </p>
                )}
                {r.instagram_handle || r.phone ? (
                  <div className="flex flex-wrap gap-2">
                    {r.instagram_handle && (
                      <a
                        href={`https://instagram.com/${r.instagram_handle.replace(/^@/, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-tint"
                      >
                        Instagram @{r.instagram_handle.replace(/^@/, "")}
                      </a>
                    )}
                    {r.phone && (
                      <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} className="btn-tint">
                        {r.phone}
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-zinc-500">No contact info shared yet.</p>
                )}
              </ExpandableCard>
            ))}
          </ul>
        )}
      </section>

      {outgoing.length > 0 && (
        <section className="space-y-2">
          <h2 className="section-title">Requested</h2>
          <ul className="rise-in space-y-3">
            {outgoing.map((r) => (
              <ExpandableCard
                key={r.request_id}
                details={
                  details.has(r.profile_id) && <ClimberDetails c={details.get(r.profile_id)!} />
                }
              >
                <div className="flex items-center justify-between gap-4">
                  <Who r={r} />
                  <form action={withdrawRequest}>
                    <input type="hidden" name="request_id" value={r.request_id} />
                    <button className="btn-secondary">
                      Withdraw
                    </button>
                  </form>
                </div>
              </ExpandableCard>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
