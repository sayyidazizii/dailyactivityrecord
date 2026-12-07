import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { writeAccessLog } from "@/lib/access-log";

/**
 * Link dari email (token_hash flow). Berfungsi walau dibuka di browser/perangkat lain.
 * Template email Supabase:
 *   Confirm signup : {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/feed
 *   Reset password : {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const isRecovery = type === "recovery";
  const fallback = isRecovery ? "/reset-password" : "/feed";
  const next = searchParams.get("next") ?? fallback;
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : fallback;

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) {
      await writeAccessLog(supabase, request.headers, {
        event: "login",
        detail: isRecovery ? "Link reset password" : "Verifikasi email",
      });
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=${isRecovery ? "recovery" : "verify"}`);
}
