import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";
import type { ProblemOption } from "./actions";
import { setPublished } from "../actions";

export const instant = false;

const problemCols = "id, name, grade_label, area_name";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const [{ saved }, styles, crags, profile, picked, pickedCrags, wished, sent, contact] = await Promise.all([
    searchParams,
    supabase.from("styles").select("id, label").order("id"),
    supabase.from("crags").select("id, region, name").order("region").order("name"),
    supabase
      .from("profiles")
      .select("display_name, published_at, grade_min, grade_max, height_cm, wingspan_cm")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("profile_styles").select("style_id").eq("profile_id", user.id),
    supabase.from("profile_crags").select("crag_id").eq("profile_id", user.id),
    supabase
      .from("wishlist_items")
      .select(`problems(${problemCols})`)
      .eq("user_id", user.id)
      .order("added_at"),
    supabase
      .from("send_history")
      .select(`problems(${problemCols})`)
      .eq("user_id", user.id)
      .order("id"),
    supabase
      .from("contacts")
      .select("instagram_handle, phone")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const problems = (rows: { problems: unknown }[] | null) =>
    (rows ?? []).map((r) => r.problems as ProblemOption).filter(Boolean);

  const p = profile.data;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          {p ? "Your profile" : "Create your profile"}
        </h1>
        <p className="text-zinc-600">
          Your profile isn&apos;t discoverable until you review and publish it.
        </p>
      </header>

      {saved && (
        <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
          Profile saved.
        </p>
      )}

      {p && (
        <form
          action={setPublished}
          className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 p-4"
        >
          <p className="text-sm text-zinc-700">
            {p.published_at
              ? "Your profile is published: other signed-in climbers can find you."
              : "Your profile is not published yet. Save it first, then publish to appear in other climbers' recommendations."}
          </p>
          <input type="hidden" name="publish" value={p.published_at ? "0" : "1"} />
          <button
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium ${
              p.published_at ? "border border-zinc-300 hover:bg-zinc-100" : "bg-zinc-900 text-white"
            }`}
          >
            {p.published_at ? "Unpublish" : "Publish"}
          </button>
        </form>
      )}

      <ProfileForm
        styles={styles.data ?? []}
        crags={crags.data ?? []}
        initial={{
          displayName: p?.display_name ?? "",
          styleIds: (picked.data ?? []).map((r) => r.style_id),
          gradeMin: p?.grade_min != null ? Number(p.grade_min) : null,
          gradeMax: p?.grade_max != null ? Number(p.grade_max) : null,
          heightCm: p?.height_cm ?? null,
          wingspanCm: p?.wingspan_cm ?? null,
          cragIds: (pickedCrags.data ?? []).map((r) => r.crag_id),
          wishlist: problems(wished.data),
          sends: problems(sent.data),
          instagram: contact.data?.instagram_handle ?? "",
          phone: contact.data?.phone ?? "",
        }}
      />

      <form action="/auth/signout" method="post">
        <button className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100">
          Sign out
        </button>
      </form>
    </div>
  );
}
