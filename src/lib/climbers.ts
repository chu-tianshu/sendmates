import type { createClient } from "@/lib/supabase/server";
import type { Problem } from "@/lib/reasons";

export type Climber = {
  profile_id: string;
  bio: string | null;
  home_region: string | null;
  grade_min: number | null;
  grade_max: number | null;
  height_cm: number | null;
  wingspan_cm: number | null;
  styles: string[];
  crags: string[];
  wishlist: Problem[];
  sends: Problem[];
};

// Details by profile id. On failure the cards just don't expand.
export async function climberDetails(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[],
) {
  if (!ids.length) return new Map<string, Climber>();
  const { data } = await supabase.rpc("climber_details", { p_ids: ids });
  return new Map(((data ?? []) as Climber[]).map((c) => [c.profile_id, c]));
}
