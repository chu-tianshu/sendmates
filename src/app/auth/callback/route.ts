import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { CONSENT_COOKIE, CONSENT_VERSION } from "@/lib/consent";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/?error=signin`);

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/?error=signin`);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/?error=signin`);

  const cookieStore = await cookies();
  const justConsented = cookieStore.get(CONSENT_COOKIE)?.value === CONSENT_VERSION;
  cookieStore.delete(CONSENT_COOKIE);

  const { data: existing } = await supabase
    .from("consents")
    .select("id")
    .eq("user_id", user.id)
    .eq("consent_version", CONSENT_VERSION)
    .limit(1);

  if (!existing?.length) {
    if (!justConsented) {
      // No consent on record for this version and none given: no account.
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/?error=consent`);
    }
    const { error: insertError } = await supabase.from("consents").insert({
      user_id: user.id,
      consent_version: CONSENT_VERSION,
      confirmed_18_plus: true,
    });
    if (insertError) {
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/?error=signin`);
    }
  }

  return NextResponse.redirect(`${origin}/recommendations`);
}
