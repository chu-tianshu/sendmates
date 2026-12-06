import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { gradeLabel } from "@/lib/grades";
import { requestMatch } from "../actions";

export const instant = false;

type Problem = { id: number; name: string; grade: string; area: string | null };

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
};

const errors: Record<string, string> = {
  cap: "You have 10 requests waiting for a reply. Withdraw one in Sendmates to send another.",
  request: "Couldn't send that request. Please try again.",
};

const names = (ps: Problem[]) =>
  ps.map((p) => `${p.name} (${p.grade})`).join(", ");

const joinNames = (xs: string[]) =>
  xs.length < 3
    ? xs.join(" and ")
    : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`;

// "Also wants to climb A (V5); also sent B (V3); loves Calico Basin; also loves Slab and Crimps."
function reasons(r: Rec) {
  const parts: string[] = [];
  if (r.shared_wishlist.length) parts.push(`also wants to climb ${names(r.shared_wishlist)}`);
  if (r.shared_sends.length) parts.push(`also sent ${names(r.shared_sends)}`);
  if (r.shared_crags.length)
    parts.push(`also loves ${joinNames(r.shared_crags)} ${r.shared_crags.length > 1 ? "crags" : "crag"}`);
  if (r.shared_styles.length) parts.push(`also loves ${joinNames(r.shared_styles)} ${r.shared_styles.length > 1 ? "styles" : "style"}`);
  if (r.grade_overlap > 0) parts.push(`climbs a similar grade range (${Math.round(r.grade_overlap * 100)}% overlap)`);
  const s = parts.join("; ");
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}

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

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Recommended climbers</h1>
        <p className="text-sm text-zinc-600">
          Ranked by shared wishlist problems first, then shared sends, then
          similar styles and grade range.
        </p>
      </header>

      {!profile.data.published_at && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your profile isn&apos;t published, so nobody can see you yet.{" "}
          <Link href="/profile" className="font-medium underline">
            Review and publish it
          </Link>
          .
        </p>
      )}

      {error && errors[error] && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {errors[error]}
        </p>
      )}
      {recs.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Couldn&apos;t load recommendations. Please try again.
        </p>
      )}

      {!recs.error && list.length === 0 && (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600">
          No matches yet. Add problems to your wishlist and notable sends, or
          pick more styles, and check back as more climbers join.
        </p>
      )}

      <ul className="space-y-4">
        {list.map((r) => (
          <li key={r.profile_id} className="space-y-3 rounded-xl border border-zinc-200 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{r.display_name}</h2>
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
              <form action={requestMatch}>
                <input type="hidden" name="recipient_id" value={r.profile_id} />
                <button className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white">
                  Match
                </button>
              </form>
            </div>

            <p className="text-sm leading-relaxed text-zinc-700">
              <span className="font-medium text-zinc-900">Why: </span>
              {reasons(r)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
