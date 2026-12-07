import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { writeAccessLog } from "@/lib/access-log";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await writeAccessLog(supabase, request.headers, { event: "logout" });
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
