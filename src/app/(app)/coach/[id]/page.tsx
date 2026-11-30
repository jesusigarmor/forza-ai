import type { UIMessage } from "ai";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { getConversation, getMessages } from "@/server/services/conversations";
import { CoachPage } from "../coach-page";

export const metadata: Metadata = { title: "Coach" };

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const conversation = await getConversation(user.id, id);
  // A just-created chat may not be saved yet; treat an unknown id as a new chat with that id.
  const messages = conversation ? await getMessages(id) : [];
  return (
    <CoachPage
      userId={user.id}
      firstName={user.name.split(" ")[0] ?? "there"}
      id={id}
      title={conversation?.title}
      messages={messages as UIMessage[]}
    />
  );
}
