import { z } from "zod";
import { planSchema } from "@/lib/plans";
import { getSession } from "@/server/auth/session";
import { getConversation } from "@/server/services/conversations";
import { savePlan } from "@/server/services/plans";

const bodySchema = z.object({ plan: planSchema, conversationId: z.uuid().optional() });

/** Saves a plan the coach proposed in chat (the user clicked Save on its card). */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in to save plans." }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "This plan isn't valid anymore." }, { status: 400 });
  const { plan, conversationId } = parsed.data;
  // Only link chats the user owns.
  const owned = conversationId ? await getConversation(session.user.id, conversationId) : null;
  const id = await savePlan(session.user.id, plan, owned?.id ?? null);
  return Response.json({ id });
}
