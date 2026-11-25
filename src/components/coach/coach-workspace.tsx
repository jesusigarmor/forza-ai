"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ArrowUp, Check, Loader2, MessageSquare, Plus, Sparkles, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/cn";
import { planSchema } from "@/lib/plans";
import { PlanCard } from "../plans/plan-card";
import { ToolChart } from "./tool-chart";

export type ConversationItem = { id: string; title: string };

const STARTERS = [
  "How is my training going?",
  "What should I do this week?",
  "How did I sleep this month?",
  "What are my running records?",
];

/** Coach page: past conversations on the left, the chat on the right. */
export function CoachWorkspace({
  id,
  initialMessages,
  conversations: initialConversations,
  toolLabels,
  firstName,
  initialQuestion,
}: {
  id: string;
  initialMessages: UIMessage[];
  conversations: ConversationItem[];
  toolLabels: Record<string, string>;
  firstName: string;
  initialQuestion?: string;
}) {
  const [conversations, setConversations] = useState(initialConversations);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { messages, sendMessage, status, stop, error } = useChat({
    id,
    messages: initialMessages,
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });
  const busy = status === "submitted" || status === "streaming";

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll whenever the messages change.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, status]);

  // "Ask the coach" links open a new chat with their question already sent (once, even in dev's double effects).
  const askedRef = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: run once on mount.
  useEffect(() => {
    if (askedRef.current || !initialQuestion || messages.length > 0) return;
    askedRef.current = true;
    send(initialQuestion);
  }, []);

  function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    if (messages.length === 0) {
      // A new chat gets its own URL and shows up in the list straight away.
      window.history.replaceState(null, "", `/coach/${id}`);
      setConversations((list) => [{ id, title: clean.slice(0, 60) }, ...list.filter((c) => c.id !== id)]);
    } else {
      setConversations((list) => {
        const current = list.find((c) => c.id === id);
        return current ? [current, ...list.filter((c) => c.id !== id)] : list;
      });
    }
    void sendMessage({ text: clean });
    setInput("");
    inputRef.current?.focus();
  }

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="hidden w-60 shrink-0 flex-col gap-1 border-r border-separator p-2.5 md:flex">
        <Link
          href="/coach"
          className="flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted hover:bg-hover hover:text-foreground"
        >
          <Plus className="size-4" aria-hidden="true" />
          New chat
        </Link>
        <span className="px-2.5 pt-2 pb-1 text-xs text-subtle">Recent</span>
        <nav aria-label="Conversations" className="flex min-h-0 flex-col gap-px overflow-y-auto">
          {conversations.length === 0 && <span className="px-2.5 text-xs text-subtle">No chats yet</span>}
          {conversations.map((c) => (
            <Link
              key={c.id}
              href={`/coach/${c.id}`}
              aria-current={c.id === id ? "page" : undefined}
              className={cn(
                "flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted hover:bg-hover hover:text-foreground",
                c.id === id && "bg-hover text-foreground",
              )}
            >
              <MessageSquare className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{c.title}</span>
            </Link>
          ))}
        </nav>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6 px-4 py-8">
            {messages.length === 0 ? (
              <div className="flex flex-col items-start gap-5 pt-[12vh]">
                <div className="flex flex-col gap-1">
                  <span className="flex items-center gap-2 text-xs text-muted">
                    <Sparkles className="size-3.5" aria-hidden="true" /> Coach
                  </span>
                  <h1 className="text-[26px] font-semibold tracking-[-0.02em]">How can I help, {firstName}?</h1>
                  <p className="text-sm text-muted">
                    I read your Garmin data: training load, sessions, sleep, HRV and records.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="h-8 rounded-full border border-border px-3.5 text-[13px] text-muted hover:bg-hover hover:text-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => <Message key={m.id} message={m} toolLabels={toolLabels} conversationId={id} />)
            )}
            {status === "submitted" && (
              <span className="flex items-center gap-2 text-[13px] text-muted">
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Thinking…
              </span>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-inner border border-border bg-card px-4 py-3 text-[13px] text-danger-soft"
              >
                {readError(error)}
              </p>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="mx-auto w-full max-w-[760px] px-4 pb-5"
        >
          <div className="flex items-end gap-2 rounded-[18px] border border-border-strong bg-card p-2 pl-4 focus-within:border-subtle">
            <label htmlFor="coach-input" className="sr-only">
              Message the coach
            </label>
            <textarea
              id="coach-input"
              ref={inputRef}
              value={input}
              rows={1}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask about your training, recovery or what to do next…"
              className="max-h-40 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-subtle focus-visible:outline-none"
            />
            {busy ? (
              <button
                type="button"
                onClick={() => stop()}
                aria-label="Stop"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-border-strong text-foreground hover:bg-border"
              >
                <Square className="size-3 fill-current" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                aria-label="Send"
                disabled={!input.trim()}
                className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background disabled:opacity-30"
              >
                <ArrowUp className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="pt-2 text-center text-[11px] text-subtle">
            The coach reads your synced data and can make mistakes. Not medical advice.
          </p>
        </form>
      </section>
    </div>
  );
}

function readError(error: Error) {
  try {
    const parsed = JSON.parse(error.message) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // not JSON
  }
  return error.message || "Something went wrong. Try again.";
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function Message({
  message,
  toolLabels,
  conversationId,
}: {
  message: UIMessage;
  toolLabels: Record<string, string>;
  conversationId: string;
}) {
  if (message.role === "user") {
    const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    return (
      <div className="flex justify-end">
        <p className="max-w-[80%] rounded-[18px] bg-inner px-4 py-2.5 text-sm whitespace-pre-wrap">{text}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5 text-sm leading-relaxed">
      {message.parts.map((part, i) => {
        const key = `${message.id}-${i}`;
        if (part.type === "text") return <Markdown key={key} text={part.text} />;
        if (part.type === "reasoning") {
          return part.text.trim() ? (
            <details key={key} className="text-xs text-subtle">
              <summary className="cursor-pointer select-none">Reasoning</summary>
              <p className="mt-1.5 border-l border-border pl-3 whitespace-pre-wrap">{part.text}</p>
            </details>
          ) : null;
        }
        if (part.type.startsWith("tool-") || part.type === "dynamic-tool") {
          const tool = part as { type: string; toolName?: string; state?: string; input?: unknown; output?: unknown };
          const name = tool.toolName ?? tool.type.slice(5);
          if (name === "propose_plan") {
            const plan = planSchema.safeParse(tool.input);
            if (!plan.success) return null;
            const out = typeof tool.output === "string" ? safeJson(tool.output) : tool.output;
            return (
              <PlanCard
                key={key}
                plan={plan.data}
                state={tool.state}
                ok={(out as { status?: string } | null)?.status === "ok"}
                conversationId={conversationId}
              />
            );
          }
          const done = tool.state === "output-available";
          const failed = tool.state === "output-error";
          return (
            <div key={key} className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-xs text-muted">
                {done ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : failed ? (
                  <span aria-hidden="true">!</span>
                ) : (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                )}
                {toolLabels[name] ?? name}
                {failed && " (failed)"}
              </span>
              {done && <ToolChart tool={name} output={tool.output} />}
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}

/** Coach answers: markdown styled to match the app (no colour, compact). */
function Markdown({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 text-[#e5e5e5]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p>{children}</p>,
          strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
          ul: ({ children }) => <ul className="flex list-disc flex-col gap-1 pl-5 marker:text-subtle">{children}</ul>,
          ol: ({ children }) => (
            <ol className="flex list-decimal flex-col gap-1 pl-5 marker:text-subtle">{children}</ol>
          ),
          h1: ({ children }) => <h3 className="text-base font-semibold text-foreground">{children}</h3>,
          h2: ({ children }) => <h3 className="text-base font-semibold text-foreground">{children}</h3>,
          h3: ({ children }) => <h3 className="text-sm font-semibold text-foreground">{children}</h3>,
          code: ({ children }) => <code className="rounded bg-inner px-1 py-0.5 text-[13px]">{children}</code>,
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="tabular w-full border-collapse text-[13px]">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border px-2 py-1.5 text-left text-xs text-muted">{children}</th>
          ),
          td: ({ children }) => <td className="border-b border-[#1c1c1c] px-2 py-1.5">{children}</td>,
          a: ({ children, href }) => (
            <a href={href} className="underline underline-offset-4" target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
