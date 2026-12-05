"use client";

import { Lock, Paperclip } from "lucide-react";

import { CHAT_MENTION_LABELS } from "@/constants";
import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";

import { openLink } from "@/lib/files/open-blob";
import { formatClock } from "@/lib/format/date";
import { cn } from "@/lib/utils";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { attachmentLink } from "../../api";
import { chatErrorMessage } from "../../mutations";
import { isInternalNote } from "../../selectors";
import { mentionSegments, personInitials, shortName } from "../../selectors-workspace";
import { AttachmentPreview, isImageAttachment } from "../AttachmentPreview";
import { ChatAvatar } from "../ChatAvatar";
import { ChatCardView } from "../ChatCardView";
import { DealTag } from "../deals/DealTag";
import { MessageActions, ReplyQuote } from "../deals/MessageDealParts";
import { MoveMessageAction } from "../projects/MoveMessageAction";

import type { ChatMessage } from "../../schemas";
import type { QuoteGate } from "../ChatCardView";

function Attachments({ message }: { message: ChatMessage }) {
  const download = async (attachmentId: string) => {
    try {
      openLink((await attachmentLink(message.conversationId, attachmentId)).url);
    } catch (error) {
      toast.error(chatErrorMessage(error));
    }
  };
  return message.attachments.map((file) => (
    <div key={file.id} className="mt-1.5 space-y-1">
      {isImageAttachment(file) && (
        <AttachmentPreview conversationId={message.conversationId} file={file} />
      )}
      <Button
        variant="ghost"
        size="sm"
        type="button"
        className="text-accent-text inline-flex items-center gap-1 text-[0.8125rem] hover:underline"
        onClick={() => void download(file.id)}
      >
        <Paperclip aria-hidden className="size-3.5" /> {file.fileName}
      </Button>
    </div>
  ));
}

function Body({ message }: { message: ChatMessage }) {
  if (message.deleted)
    return <p className="text-ink-tertiary italic">{CHAT_THREAD_LABELS.deleted}</p>;
  if (!message.body) return null;
  if (!isInternalNote(message)) return <p className="whitespace-pre-line">{message.body}</p>;
  return (
    <p className="whitespace-pre-line">
      {mentionSegments(message.body).map((segment, index) =>
        segment.mention ? (
          <span key={index} className="text-accent-text font-semibold">
            {segment.text}
          </span>
        ) : (
          segment.text
        ),
      )}
    </p>
  );
}

/**
 * One message of the timeline (the mockup's `.m` / `.note` / `.doc`): the customer's on the left in grey with their
 * initials, staff replies on the right in the soft accent, internal notes on the right in yellow with a lock and the
 * words "Khách không thấy" (16 BR-07; never colour alone), cards as document cards, system lines centred.
 * Chat by deal: each carries its deal tag, the message it quotes, and on hover "Trả lời" / "Gắn vào deal";
 * `data-seq` lets the timeline scroll to a quoted message.
 */
export function MessageBubble({
  message,
  quoteGate,
}: {
  message: ChatMessage;
  quoteGate: QuoteGate;
}) {
  const time = formatClock(message.sentAt);
  if (message.card)
    return (
      <li
        data-seq={message.seq}
        className="group max-w-[min(30rem,85%)] self-start rounded-(--card-radius) @2xl/pane:ml-10"
      >
        <ChatCardView message={message} quoteGate={quoteGate} />
        <p className="text-ink-tertiary mt-1 flex items-center gap-1.5 text-[0.6875rem] tabular-nums">
          {time}
          <MessageActions message={message} />
        </p>
      </li>
    );
  if (message.senderType === "SYSTEM")
    return (
      <li
        data-seq={message.seq}
        className="border-border-default bg-bg-subtle text-ink-tertiary flex items-center gap-1.5 self-center rounded-full border px-3 py-0.5 text-xs"
      >
        <span>
          {message.body} · <span className="tabular-nums">{time}</span>
        </span>
        {message.deal && <DealTag deal={message.deal} />}
      </li>
    );
  if (isInternalNote(message))
    return (
      <li
        data-seq={message.seq}
        className="group border-warning/40 bg-warning/10 text-ink-primary max-w-[70%] self-end rounded-(--card-radius) border px-3 py-1 text-sm leading-tight"
      >
        <p className="text-warning-ink flex flex-wrap items-center gap-1.5 text-[0.6875rem] leading-4 font-semibold">
          <Lock aria-hidden className="size-3" />
          {shortName(message.senderName) ?? ""} · {CHAT_THREAD_LABELS.noteTag} ·{" "}
          <span className="tabular-nums">{time}</span>
          {message.deal && <DealTag deal={message.deal} />}
          <MessageActions message={message} />
        </p>
        {message.replyTo && <ReplyQuote quoted={message.replyTo} />}
        <Body message={message} />
        {message.mentions.length > 0 && (
          <p className="sr-only">{CHAT_MENTION_LABELS.mentionedCount(message.mentions.length)}</p>
        )}
        <Attachments message={message} />
      </li>
    );
  const incoming = message.senderType === "CUSTOMER";
  return (
    <li
      data-seq={message.seq}
      className={cn(
        "group flex max-w-[70%] gap-2.5",
        incoming ? "self-start" : "flex-row-reverse self-end",
      )}
    >
      {incoming && <ChatAvatar initials={personInitials(message.senderName)} size="sm" />}
      <div className="min-w-0">
        <p
          className={cn(
            "text-ink-tertiary flex items-center gap-1.5 text-[0.6875rem] leading-4",
            incoming ? "ml-0.5" : "mr-0.5 flex-row-reverse",
          )}
        >
          <span>
            {message.senderName ?? CHAT_THREAD_LABELS.system} ·{" "}
            <span className="tabular-nums">{time}</span>
          </span>
          {message.deal && <DealTag deal={message.deal} />}
          <MessageActions message={message} />
        </p>
        <div
          className={cn(
            "text-ink-primary rounded-(--card-radius) px-3 py-1 text-sm leading-tight",
            incoming
              ? "bg-bg-muted rounded-tl-[var(--r-sm)]"
              : "border-info/25 bg-info/10 rounded-tr-[var(--r-sm)] border",
          )}
        >
          {message.replyTo && <ReplyQuote quoted={message.replyTo} />}
          <Body message={message} />
          <Attachments message={message} />
          {incoming && <MoveMessageAction message={message} />}
        </div>
      </div>
    </li>
  );
}
