"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GRADES } from "@/lib/grades";

export type ProblemOption = {
  id: number;
  name: string;
  grade_label: string;
  area_name: string | null;
};

export async function searchProblems(query: string): Promise<ProblemOption[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const q = query.trim().slice(0, 60).replace(/[\\%_,()]/g, " ").trim();
  if (q.length < 2) return [];

  const { data } = await supabase
    .from("problems")
    .select("id, name, grade_label, area_name")
    .ilike("name", `%${q}%`)
    .order("name")
    .limit(10);
  return data ?? [];
}

export type SaveState = { error?: string } | null;

function ids(formData: FormData, key: string): number[] {
  const out = formData
    .getAll(key)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(out)];
}

export async function saveProfile(
  _prev: SaveState,
  formData: FormData,
): Promise<SaveState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const displayName = String(formData.get("display_name") ?? "").trim();
  if (!displayName) return { error: "Please choose a display name." };
  if (displayName.length > 40)
    return { error: "Display name must be 40 characters or fewer." };

  const parseGrade = (key: string) => {
    const raw = String(formData.get(key) ?? "");
    if (raw === "") return null;
    const n = Number(raw);
    return GRADES.some((g) => g.value === n) ? n : NaN;
  };
  const gradeMin = parseGrade("grade_min");
  const gradeMax = parseGrade("grade_max");
  if (Number.isNaN(gradeMin) || Number.isNaN(gradeMax))
    return { error: "Pick grades from the list." };
  if (gradeMin !== null && gradeMax !== null && gradeMin > gradeMax)
    return { error: "Your minimum grade can't be higher than your maximum." };

  const parseCm = (key: string, min: number, max: number) => {
    const raw = String(formData.get(key) ?? "").trim();
    if (raw === "") return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
  };
  const heightCm = parseCm("height_cm", 100, 250);
  const wingspanCm = parseCm("wingspan_cm", 100, 260);
  if (Number.isNaN(heightCm) || Number.isNaN(wingspanCm))
    return { error: "Enter height and wingspan in centimetres (whole numbers)." };

  let instagram: string | null = String(formData.get("instagram") ?? "")
    .trim()
    .replace(/^@/, "");
  let phone: string | null = String(formData.get("phone") ?? "").trim();
  if (!instagram) instagram = null;
  if (!phone) phone = null;
  if (!instagram && !phone)
    return { error: "Add an Instagram handle or a phone number so matches can reach you." };
  if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram))
    return { error: "That Instagram handle doesn't look right." };
  if (phone && !/^\+?[0-9 ()\-.]{7,20}$/.test(phone))
    return { error: "That phone number doesn't look right." };

  const styleIds = ids(formData, "style");
  const cragIds = ids(formData, "crag");
  const sent = ids(formData, "send");
  // Ticking a wishlist item as sent moves it to notable sends.
  const wishlist = ids(formData, "wishlist").filter((id) => !sent.includes(id));

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: displayName,
    grade_min: gradeMin,
    grade_max: gradeMax,
    height_cm: heightCm,
    wingspan_cm: wingspanCm,
  });
  if (profileError) return { error: "Couldn't save your profile. Please try again." };

  const { error: contactError } = await supabase.from("contacts").upsert({
    user_id: user.id,
    instagram_handle: instagram,
    phone,
  });
  if (contactError) return { error: "Couldn't save your contact info. Please try again." };

  // Replace the child rows. RLS limits every statement to the user's own rows.
  const failed = await Promise.all([
    supabase.from("profile_styles").delete().eq("profile_id", user.id),
    supabase.from("profile_crags").delete().eq("profile_id", user.id),
    supabase.from("wishlist_items").delete().eq("user_id", user.id),
    supabase.from("send_history").delete().eq("user_id", user.id),
  ]).then((rs) => rs.some((r) => r.error));
  if (failed) return { error: "Couldn't save your profile. Please try again." };

  const inserts = [];
  if (styleIds.length)
    inserts.push(
      supabase
        .from("profile_styles")
        .insert(styleIds.map((style_id) => ({ profile_id: user.id, style_id }))),
    );
  if (cragIds.length)
    inserts.push(
      supabase
        .from("profile_crags")
        .insert(cragIds.map((crag_id) => ({ profile_id: user.id, crag_id }))),
    );
  if (wishlist.length)
    inserts.push(
      supabase
        .from("wishlist_items")
        .insert(wishlist.map((problem_id) => ({ user_id: user.id, problem_id }))),
    );
  if (sent.length)
    inserts.push(
      supabase.from("send_history").insert(
        sent.map((problem_id) => ({
          user_id: user.id,
          problem_id,
          source: "onboarding",
        })),
      ),
    );
  const results = await Promise.all(inserts);
  if (results.some((r) => r.error))
    return { error: "Some of your picks couldn't be saved. Please try again." };

  // Saving publishes the profile (no-op if already published).
  const { error: publishError } = await supabase
    .from("profiles")
    .update({ published_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("published_at", null);
  if (publishError) return { error: "Couldn't publish your profile. Please try again." };

  redirect("/recommendations");
}
