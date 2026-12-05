"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { cn } from "cn";
import { Reply, Tag } from "lucide-react";

import { CHAT_DEAL_DESIGN_KEY, CHAT_DEAL_LABELS as L } from "@/constants/labels-chat-deal";
import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { ApiError } from "@/lib/api/error";

import { toast } from "@/components/shared/Toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { useChatFailure, useTagMessageDeal } from "../../mutations";
import { chatKeys } from "../../queries";
import { dealName, mayQuote, quotedText } from "../../selectors-deal";
import { useDealThread } from "./deal-thread";

import type { ChatMessage, ChatReplyTo } from "../../schemas";

const CHAT_MESSAGE_ALREADY_TAGGED = "CHAT_MESSAGE_ALREADY_TAGGED";

const ACTION =
  "text-accent-text focus-visible:ring-border-strong inline-flex items-center gap-1 rounded-(--r-sm) px-1 text-[0.6875rem] leading-4 font-medium opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none hover:underline data-[state=open]:opacity-100";

/**
 * The quoted message inside a reply (contract §2 `replyTo`): who and what, one line. A click scrolls to it (older pages
 * load until it is there).
 */
export function ReplyQuote({ quoted }: { quoted: ChatReplyTo }) {
  const thread = useDealThread();
  const who = quoted.cardKind ? null : (quoted.senderName ?? CHAT_THREAD_LABELS.system);
  return (
    <button
      type="button"
      aria-label={L.jumpTo}
      onClick={() => thread?.jumpTo(quoted.seq)}
      className="border-border-strong bg-bg-subtle text-ink-secondary hover:text-ink-primary mb-1 block w-full max-w-full truncate rounded-r-[var(--r-sm)] border-l-2 px-2 py-0.5 text-left text-xs"
    >
      {who && <span className="text-ink-primary font-semibold">{who}: </span>}
      {quotedText(quoted)}
    </button>
  );
}

/**
 * The hover actions of a message (the mockup's `.act`): "Trả lời" — the reply joins the quoted message's deal — and,
 * on a deal-less person's message, "Gắn vào deal" (tag later, adds the label only). Shown on hover or keyboard focus.
 */
export function MessageActions({
  message,
  className,
}: {
  message: ChatMessage;
  className?: string;
}) {
  const thread = useDealThread();
  if (!thread) return null;
  const quote = thread.canQuote && mayQuote(message);
  const tag = thread.mayTag(message);
  if (!quote && !tag) return null;
  return (
    <span className={cn("inline-flex items-center", className)}>
      {quote && (
        <button
          type="button"
          className={ACTION}
          aria-label={L.replyAria(message.senderName ?? CHAT_THREAD_LABELS.system)}
          onClick={() => thread.quote(message)}
        >
          <Reply aria-hidden className="size-3" />
          {L.reply}
        </button>
      )}
      {tag && <TagPicker message={message} />}
    </span>
  );
}

/**
 * "Gắn vào deal": pick one of the conversation's deals, or "Thiết kế". A message already tagged (409
 * `CHAT_MESSAGE_ALREADY_TAGGED`: a push showed it as the customer sees it, without a deal not sent yet) is not an
 * error to show: the action goes and the thread is read again, which brings the deal it has.
 */
function TagPicker({ message }: { message: ChatMessage }) {
  const thread = useDealThread();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [alreadyTagged, setAlreadyTagged] = useState(false);
  const describe = useChatFailure();
  const mutation = useTagMessageDeal({
    onSuccess: () => toast.success(L.tagged),
    onError: (error) => {
      if (error instanceof ApiError && error.code === CHAT_MESSAGE_ALREADY_TAGGED) {
        setAlreadyTagged(true);
        void queryClient.invalidateQueries({ queryKey: chatKeys.messages(message.conversationId) });
        void queryClient.invalidateQueries({ queryKey: chatKeys.deals(message.conversationId) });
        return;
      }
      toast.error(describe(error));
    },
  });
  if (!thread || alreadyTagged) return null;
  const choose = (deal: string) => {
    setOpen(false);
    mutation.mutate({ id: message.conversationId, messageId: message.id, deal });
  };
  const options = [
    ...thread.deals.map((deal) => ({ key: deal.key, name: dealName(deal), mono: true })),
    { key: CHAT_DEAL_DESIGN_KEY, name: L.design, mono: false },
  ];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={ACTION} disabled={mutation.isPending}>
          <Tag aria-hidden className="size-3" />
          {L.tag}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-1">
        <ul aria-label={L.tag} className="flex flex-col gap-0.5">
          {options.map((option) => (
            <li key={option.key}>
              <button
                type="button"
                onClick={() => choose(option.key)}
                className={cn(
                  "hover:bg-bg-muted focus-visible:bg-bg-muted text-ink-primary w-full truncate rounded-(--r-sm) px-2.5 py-1.5 text-left text-[0.8125rem] focus-visible:outline-none",
                  option.mono && "font-[family-name:var(--font-mono)] text-xs",
                )}
              >
                {option.name}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
