import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { gradeLabel } from "@/lib/grades";
import { ClimberDetails } from "@/components/ClimberDetails";
import { ExpandableCard } from "@/components/ExpandableCard";
import { climberDetails } from "@/lib/climbers";
import { reasons, type Problem } from "@/lib/reasons";
import { requestMatch } from "../actions";

export const instant = false;

type Rec = {
  profile_id: string;
  display_name: string;
  bio: string | null;
  home_region: string | null;
  grade_min: number | null;
  grade_max: number | null;
  height_cm: number | null;
  wingspan_cm: number | null;
  score: number;
  shared_wishlist: Problem[];
  shared_sends: Problem[];
  shared_styles: string[];
  shared_crags: string[];
  style_similarity: number;
  grade_overlap: number;
  requested: boolean;
};

const errors: Record<string, string> = {
  cap: "You have 10 requests waiting for a reply. Withdraw one in Sendmates to send another.",
  request: "Couldn't send that request. Please try again.",
};

export default async function RecommendationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  // Rebuild my cached list if it is missing or older than 10 minutes (the
  // hourly job refreshes everyone else's). A failure just serves the old list.
  await supabase.rpc("refresh_my_recommendations");

  const [{ error }, profile, recs] = await Promise.all([
    searchParams,
    supabase
      .from("profiles")
      .select("published_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("recommendations"),
  ]);
  if (!profile.data) redirect("/profile");

  const list = (recs.data ?? []) as Rec[];
  const details = await climberDetails(supabase, list.map((r) => r.profile_id));

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="large-title">Recommended</h1>
        <p className="text-sm text-zinc-500">
          Ranked by shared wishlist problems first, then shared sends, then
          similar styles and grade range.
        </p>
      </header>

      {!profile.data.published_at && (
        <p className="alert-warn">
          Your profile isn&apos;t published, so nobody can see you yet.{" "}
          <Link href="/profile" className="font-medium underline">
            Open it to publish
          </Link>
          .
        </p>
      )}

      {error && errors[error] && (
        <p role="alert" className="alert-error">
          {errors[error]}
        </p>
      )}
      {recs.error && (
        <p role="alert" className="alert-error">
          Couldn&apos;t load recommendations. Please try again.
        </p>
      )}

      {!recs.error && list.length === 0 && (
        <p className="empty">
          No matches yet. Add problems to your wishlist and notable sends, or
          pick more styles, and check back as more climbers join.
        </p>
      )}

      <ul className="rise-in space-y-3">
        {list.map((r) => (
          <ExpandableCard
            key={r.profile_id}
            details={
              details.has(r.profile_id) && <ClimberDetails c={details.get(r.profile_id)!} />
            }
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{r.display_name}</h2>
                <p className="text-sm text-zinc-500">
                  {[
                    r.home_region,
                    r.grade_min != null && r.grade_max != null
                      ? `${gradeLabel(Number(r.grade_min))}–${gradeLabel(Number(r.grade_max))}`
                      : null,
                    r.height_cm ? `${r.height_cm} cm` : null,
                    r.wingspan_cm ? `${r.wingspan_cm} cm span` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {r.requested ? (
                <span className="btn-secondary pointer-events-none !text-zinc-500" aria-disabled>
                  Requested
                </span>
              ) : (
                <form action={requestMatch}>
                  <input type="hidden" name="recipient_id" value={r.profile_id} />
                  <button className="btn-primary">Match</button>
                </form>
              )}
            </div>

            <p className="rounded-xl bg-zinc-50 px-3 py-2.5 text-sm leading-relaxed text-zinc-700">
              <span className="font-medium text-accent">Why: </span>
              {reasons(r)}
            </p>
          </ExpandableCard>
        ))}
      </ul>
    </div>
  );
}
