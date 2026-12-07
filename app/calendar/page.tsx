import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import AccessLogger from "@/components/AccessLogger";
import CalendarApp from "@/components/calendar/CalendarApp";
import { getSessionProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Kalender" };

export default async function CalendarPage() {
  const { user, profile } = await getSessionProfile();
  if (!user) redirect("/login");

  return (
    <AppShell profile={profile}>
      <AccessLogger event="view_calendar" />
      <CalendarApp ownerId={user.id} editable />
    </AppShell>
  );
}
