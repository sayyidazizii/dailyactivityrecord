import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { LOG_EVENTS, writeAccessLog, type LogEvent } from "@/lib/access-log";

export async function POST(request: NextRequest) {
  let body: { event?: string; detail?: string; path?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!LOG_EVENTS.includes(body.event as LogEvent)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const supabase = await createClient();
  await writeAccessLog(supabase, request.headers, {
    event: body.event as LogEvent,
    detail: typeof body.detail === "string" ? body.detail : null,
    path: typeof body.path === "string" ? body.path : null,
  });
  return NextResponse.json({ ok: true });
}
