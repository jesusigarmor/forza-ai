import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { CoachPage } from "./coach-page";

export const metadata: Metadata = { title: "Coach" };

export default async function NewChatPage() {
  const { user } = await requireUser();
  return (
    <CoachPage userId={user.id} firstName={user.name.split(" ")[0] ?? "there"} id={crypto.randomUUID()} messages={[]} />
  );
}
