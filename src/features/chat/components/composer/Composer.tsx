"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "cn";

import { CHAT_COMPOSER_LABELS } from "@/constants";
import { CHAT_DEAL_LABELS } from "@/constants/labels-chat-deal";
import { Notice } from "@/components/shared/Notice";
import { Textarea } from "@/components/ui/textarea";

import { isInternalNote } from "../../selectors";
import { outgoingDeal } from "../../selectors-deal";
import { ComposerDealChip } from "../deals/ComposerDealChip";
import { useDealThread } from "../deals/deal-thread";
import { MentionPicker } from "../MentionPicker";
import { useComposerInsert } from "../use-composer-insert";
import { looksLikeMention, useMentionComposer } from "../use-mention-composer";

import { ComposerFooter } from "./ComposerFooter";
import { ComposerHint, ComposerTabs, ReplyMentionWarning } from "./ComposerTabs";
import { useComposerDraft } from "./use-composer-draft";
import { useComposerKeys } from "./use-composer-keys";
import { useComposerMode } from "./use-composer-mode";
import { useComposerSend } from "./use-composer-send";

import type { ReactNode } from "react";
import type { ComposerInsertRequest } from "../../assistant-slot";

/**
 * The composer card (§4.2): reply (R) or note (N); note mode restyles the WHOLE card (amber, lock, "Lưu ghi chú") so a
 * note never goes to the customer by mistake. Drafts per conversation and mode (D12.4); Ctrl/⌘+Enter sends.
 * Chat by deal: the chip above it says which deal the message joins ("Trả lời" quotes a message and takes its deal;
 * a deal filter tags the message unless "×" dropped it). Quoting a note switches to the note tab: a message the customer
 * sees never quotes a note (contract §3 `refusal.chat.replyToNote`).
 */
export function Composer({
  conversationId,
  canReply,
  canNote,
  canUseCanned = false,
  insertRequest,
  banner,
}: {
  conversationId: string;
  canReply: boolean;
  canNote: boolean;
  canUseCanned?: boolean;
  insertRequest?: ComposerInsertRequest | null;
  banner?: ReactNode;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const { draft, setDraft, clear, moveReplyToNote } = useComposerDraft(conversationId);
  const { mode, setMode, focusIn, moveToNote } = useComposerMode({
    canReply,
    canNote,
    area,
    moveReplyToNote,
  });
  const note = mode === "note";
  const text = draft[mode];
  // Any change of the text after a failed send makes it another message (a new clientMessageId)
  const setText = (value: string) => {
    setDraft(mode, value);
    sender.edited(mode);
  };
  const [file, setFile] = useState<File | null>(null);
  const hintId = useId();
  const mention = useMentionComposer({ conversationId, enabled: note, text, setText, area });
  const thread = useDealThread();
  const sender = useComposerSend(
    conversationId,
    mention.namesOf,
    () => thread?.dropTag(),
    () => thread?.dropReply(),
  );
  useComposerInsert(insertRequest, canReply, {
    setMode,
    setText: (value) => setDraft("reply", value),
    setClientMessageId: sender.setClientMessageId,
  });
  const quoted = thread?.reply ?? null;
  const quotesNote = !!quoted && isInternalNote(quoted) && !note;
  const quotedId = quoted?.id;
  const quotedIsNote = !!quoted && isInternalNote(quoted);
  // "Trả lời" puts the caret in the composer; a quoted note can only be answered by a note
  useEffect(() => {
    if (quotedId) focusIn(quotedIsNote ? "note" : mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on a new quote only
  }, [quotedId]);
  const trimmed = text.trim();
  const canSend = !sender.pending && !quotesNote && (note ? !!trimmed : !!trimmed || !!file);
  const submit = () => {
    if (!canSend) return;
    const sentMode = mode;
    const target = thread ? outgoingDeal(thread) : {};
    sender.send(
      {
        mode,
        text: trimmed,
        file: note ? null : file,
        mentions: mention.mentionIds(trimmed),
        ...target,
      },
      () => {
        clear(sentMode);
        mention.reset();
        if (sentMode === "reply") setFile(null);
        thread?.sent();
      },
    );
  };
  const { onKeyDown, insertAt } = useComposerKeys({ area, text, setText, mention, submit });
  if (!canReply && !canNote) return null;

  return (
    <div className="px-4 pt-2 pb-3 @2xl/pane:px-6">
      {banner}
      {sender.error && (
        <Notice tone="danger" className="mb-2">
          {sender.error}
        </Notice>
      )}
      <ComposerDealChip blocked={quotesNote ? CHAT_DEAL_LABELS.noteOnly : null} />
      <div
        className={cn(
          "overflow-hidden rounded-(--card-radius) border shadow-(--sh-sm) transition-colors",
          note
            ? "border-warning/40 bg-warning/10 focus-within:border-warning"
            : "border-border-strong bg-bg-surface focus-within:border-brand",
        )}
      >
        <ComposerHint id={hintId} mode={mode} />
        <Textarea
          ref={area}
          aria-label={note ? CHAT_COMPOSER_LABELS.noteField : CHAT_COMPOSER_LABELS.replyField}
          aria-describedby={hintId}
          placeholder={
            note ? CHAT_COMPOSER_LABELS.notePlaceholder : CHAT_COMPOSER_LABELS.replyPlaceholder
          }
          value={text}
          maxLength={4000}
          rows={2}
          {...mention.textareaProps}
          onKeyDown={onKeyDown}
          onChange={(event) => {
            setText(event.target.value);
            mention.track(event.target.value, event.target.selectionStart);
          }}
          className="text-ink-primary placeholder:text-ink-tertiary field-sizing-content max-h-[calc((100dvh-3.5rem)*0.4)] min-h-[2.5rem] resize-none overflow-y-auto rounded-none border-0 bg-transparent px-3.5 pt-2 pb-0.5 text-sm leading-snug shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        {mention.picking && <MentionPicker {...mention.pickerProps} />}
        {!note && canNote && looksLikeMention(text) && (
          <ReplyMentionWarning onSwitch={moveToNote} />
        )}
        <ComposerFooter
          conversationId={conversationId}
          tabs={
            <ComposerTabs mode={mode} canReply={canReply} canNote={canNote} onChange={focusIn} />
          }
          mode={mode}
          file={file}
          canUseCanned={canUseCanned && canReply}
          canSend={canSend}
          pending={sender.pending}
          onFile={(next) => {
            setFile(next);
            sender.edited("reply");
          }}
          onError={sender.setError}
          onCanned={(rendered) => {
            setDraft("reply", rendered);
            sender.setClientMessageId(crypto.randomUUID());
          }}
          onMention={insertAt}
          onSend={submit}
        />
      </div>
    </div>
  );
}
