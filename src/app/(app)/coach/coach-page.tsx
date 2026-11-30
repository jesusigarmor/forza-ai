import type { UIMessage } from "ai";
import { CoachWorkspace } from "@/components/coach/coach-workspace";
import { PageHeader } from "@/components/ui/primitives";
import { listConversations } from "@/server/services/conversations";
import { TOOL_ACTIVITY } from "@/server/tools/registry";

/** Shared by /coach (new chat) and /coach/[id]: fills the screen below the header. */
export async function CoachPage({
  userId,
  firstName,
  id,
  title,
  messages,
  initialQuestion,
}: {
  userId: string;
  firstName: string;
  id: string;
  title?: string;
  messages: UIMessage[];
  /** From "Ask the coach" links: sent as soon as the chat opens */
  initialQuestion?: string;
}) {
  const conversations = await listConversations(userId);
  return (
    <div className="flex h-dvh min-h-0 flex-col">
      <PageHeader trail={title ? ["Coach", title] : ["Coach"]} />
      <CoachWorkspace
        key={id}
        id={id}
        initialMessages={messages}
        conversations={conversations.map((c) => ({ id: c.id, title: c.title }))}
        toolLabels={TOOL_ACTIVITY}
        firstName={firstName}
        initialQuestion={initialQuestion}
      />
    </div>
  );
}
