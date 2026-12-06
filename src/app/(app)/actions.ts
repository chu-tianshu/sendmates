"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const MAX_PENDING_OUTGOING = 10;

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");
  return { supabase, user };
}

const idOf = (formData: FormData, key: string) => {
  const n = Number(formData.get(key));
  return Number.isInteger(n) && n > 0 ? n : null;
};

// "Match" button on a recommendation card.
export async function requestMatch(formData: FormData) {
  const { supabase, user } = await currentUser();
  const recipientId = String(formData.get("recipient_id") ?? "");
  if (!recipientId || recipientId === user.id) return;

  const { count } = await supabase
    .from("match_requests")
    .select("id", { count: "exact", head: true })
    .eq("requester_id", user.id)
    .eq("status", "pending");
  if ((count ?? 0) >= MAX_PENDING_OUTGOING)
    redirect("/recommendations?error=cap");

  // RLS rejects blocked recipients and duplicate pairs (unique constraint).
  const { error } = await supabase
    .from("match_requests")
    .insert({ requester_id: user.id, recipient_id: recipientId });
  if (error) redirect("/recommendations?error=request");

  revalidatePath("/recommendations");
  revalidatePath("/sendmates");
}

export async function respondToRequest(formData: FormData) {
  const { supabase } = await currentUser();
  const id = idOf(formData, "request_id");
  const accept = formData.get("decision") === "accept";
  if (!id) return;

  await supabase
    .from("match_requests")
    .update({
      status: accept ? "accepted" : "rejected",
      responded_at: new Date().toISOString(),
    })
    .eq("id", id);
  // Layout too: the Notifications tab badge lives there.
  revalidatePath("/", "layout");
}

export async function withdrawRequest(formData: FormData) {
  const { supabase } = await currentUser();
  const id = idOf(formData, "request_id");
  if (!id) return;

  await supabase
    .from("match_requests")
    .update({ status: "withdrawn", responded_at: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/sendmates");
  revalidatePath("/recommendations");
}

export async function setPublished(formData: FormData) {
  const { supabase, user } = await currentUser();
  const publish = formData.get("publish") === "1";
  await supabase
    .from("profiles")
    .update({ published_at: publish ? new Date().toISOString() : null })
    .eq("id", user.id);
  revalidatePath("/profile");
}
