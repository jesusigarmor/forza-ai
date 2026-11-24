import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db/client";
import { conversation, message } from "../db/schema";

export type StoredMessage = { id: string; role: "user" | "assistant" | "system"; parts: unknown[] };

export async function listConversations(userId: string, limit = 50) {
  return getDb()
    .select({ id: conversation.id, title: conversation.title, updatedAt: conversation.updatedAt })
    .from(conversation)
    .where(eq(conversation.userId, userId))
    .orderBy(desc(conversation.updatedAt))
    .limit(limit);
}

export async function getConversation(userId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(conversation)
    .where(and(eq(conversation.id, id), eq(conversation.userId, userId)));
  return row ?? null;
}

export async function getMessages(conversationId: string): Promise<StoredMessage[]> {
  return getDb()
    .select({ id: message.id, role: message.role, parts: message.parts })
    .from(message)
    .where(eq(message.conversationId, conversationId))
    .orderBy(asc(message.position));
}

/** Creates the conversation on its first message. Returns false when the id belongs to someone else. */
export async function ensureConversation(userId: string, id: string, firstText: string): Promise<boolean> {
  const existing = await getDb()
    .select({ userId: conversation.userId })
    .from(conversation)
    .where(eq(conversation.id, id));
  if (existing[0]) return existing[0].userId === userId;
  const title = firstText.replace(/\s+/g, " ").trim().slice(0, 60) || "New chat";
  await getDb().insert(conversation).values({ id, userId, title }).onConflictDoNothing();
  return true;
}

/** Appends a message (ignored if already saved) and bumps the conversation to the top of the list. */
export async function appendMessage(conversationId: string, m: StoredMessage) {
  const db = getDb();
  await db
    .insert(message)
    .values({
      id: m.id,
      conversationId,
      role: m.role,
      parts: m.parts,
      position: sql`(select coalesce(max(${message.position}), -1) + 1 from ${message} where ${message.conversationId} = ${conversationId})`,
    })
    .onConflictDoNothing();
  await db.update(conversation).set({ updatedAt: new Date() }).where(eq(conversation.id, conversationId));
}

export async function deleteConversation(userId: string, id: string) {
  await getDb()
    .delete(conversation)
    .where(and(eq(conversation.id, id), eq(conversation.userId, userId)));
}
