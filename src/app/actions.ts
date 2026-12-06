"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CONSENT_COOKIE, CONSENT_VERSION } from "@/lib/consent";

// Called only from the consent form. Remembers the consent for the duration of
// the OAuth round trip, then starts Google sign-in. The auth callback writes
// the consent record once there is a user to attach it to.
export async function acceptConsentAndSignIn(formData: FormData) {
  if (formData.get("age") !== "on" || formData.get("consent") !== "on") {
    redirect("/?error=consent");
  }

  const cookieStore = await cookies();
  cookieStore.set(CONSENT_COOKIE, CONSENT_VERSION, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 30,
    path: "/",
  });

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${proto}://${host}/auth/callback` },
  });

  if (error || !data.url) redirect("/?error=signin");
  redirect(data.url);
}
