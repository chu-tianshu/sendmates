"use server";

import { createClient } from "@/lib/supabase/server";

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
