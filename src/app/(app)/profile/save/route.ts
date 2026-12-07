import { createClient } from "@/lib/supabase/server";
import { GRADES } from "@/lib/grades";

// Saves (and publishes) the caller's profile. A route handler rather than a
// server action so the form can send it with `keepalive` while being left.
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || new URL(origin).host !== host)
    return Response.json({ error: "Bad request." }, { status: 403 });

  const error = await save(await request.formData());
  return Response.json({ error }, { status: error ? 400 : 200 });
}

function ids(formData: FormData, key: string): number[] {
  const out = formData
    .getAll(key)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(out)];
}

async function save(formData: FormData): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return "You're signed out.";

  const displayName = String(formData.get("display_name") ?? "").trim();
  if (!displayName) return "Please choose a display name.";
  if (displayName.length > 40)
    return "Display name must be 40 characters or fewer.";

  const parseGrade = (key: string) => {
    const raw = String(formData.get(key) ?? "");
    if (raw === "") return null;
    const n = Number(raw);
    return GRADES.some((g) => g.value === n) ? n : NaN;
  };
  const gradeMin = parseGrade("grade_min");
  const gradeMax = parseGrade("grade_max");
  if (Number.isNaN(gradeMin) || Number.isNaN(gradeMax))
    return "Pick grades from the list.";
  if (gradeMin !== null && gradeMax !== null && gradeMin > gradeMax)
    return "Your minimum grade can't be higher than your maximum.";

  const parseCm = (key: string, min: number, max: number) => {
    const raw = String(formData.get(key) ?? "").trim();
    if (raw === "") return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
  };
  const heightCm = parseCm("height_cm", 100, 250);
  const wingspanCm = parseCm("wingspan_cm", 100, 260);
  if (Number.isNaN(heightCm) || Number.isNaN(wingspanCm))
    return "Enter height and wingspan in centimetres (whole numbers).";

  let instagram: string | null = String(formData.get("instagram") ?? "")
    .trim()
    .replace(/^@/, "");
  let phone: string | null = String(formData.get("phone") ?? "").trim();
  if (!instagram) instagram = null;
  if (!phone) phone = null;
  if (!instagram && !phone)
    return "Add an Instagram handle or a phone number so matches can reach you.";
  if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram))
    return "That Instagram handle doesn't look right.";
  if (phone && !/^\+?[0-9 ()\-.]{7,20}$/.test(phone))
    return "That phone number doesn't look right.";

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
  if (profileError) return "Couldn't save your profile. Please try again.";

  const { error: contactError } = await supabase.from("contacts").upsert({
    user_id: user.id,
    instagram_handle: instagram,
    phone,
  });
  if (contactError) return "Couldn't save your contact info. Please try again.";

  // Replace the child rows. RLS limits every statement to the user's own rows.
  const failed = await Promise.all([
    supabase.from("profile_styles").delete().eq("profile_id", user.id),
    supabase.from("profile_crags").delete().eq("profile_id", user.id),
    supabase.from("wishlist_items").delete().eq("user_id", user.id),
    supabase.from("send_history").delete().eq("user_id", user.id),
  ]).then((rs) => rs.some((r) => r.error));
  if (failed) return "Couldn't save your profile. Please try again.";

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
    return "Some of your picks couldn't be saved. Please try again.";

  // Saving publishes the profile (no-op if already published).
  const { error: publishError } = await supabase
    .from("profiles")
    .update({ published_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("published_at", null);
  if (publishError) return "Couldn't publish your profile. Please try again.";

  return null;
}
