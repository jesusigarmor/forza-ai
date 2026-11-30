import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { CoachPage } from "./coach-page";

export const metadata: Metadata = { title: "Coach" };

export default async function NewChatPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { user } = await requireUser();
  const { q } = await searchParams;
  return (
    <CoachPage
      userId={user.id}
      firstName={user.name.split(" ")[0] ?? "there"}
      id={crypto.randomUUID()}
      messages={[]}
      initialQuestion={q?.slice(0, 500)}
    />
  );
}
