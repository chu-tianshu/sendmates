import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";
import type { ProblemOption } from "./actions";

export const instant = false;

const problemCols = "id, name, grade_label, area_name";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const [styles, crags, profile, picked, pickedCrags, wished, sent, contact] = await Promise.all([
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
        <h1 className="large-title">
          {p ? "Your profile" : "Create your profile"}
        </h1>
        <p className="text-sm text-zinc-500">
          Changes save when you leave this page, and make your profile visible to other signed-in climbers.
        </p>
      </header>

      <ProfileForm
        needsPublish={!!p && !p.published_at}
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
        <button className="btn-secondary btn-block !text-red-600">
          Sign out
        </button>
      </form>
    </div>
  );
}
