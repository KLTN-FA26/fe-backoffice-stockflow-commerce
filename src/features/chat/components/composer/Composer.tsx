"use client";

import { useId, useRef, useState } from "react";
import { cn } from "cn";

import { CHAT_COMPOSER_LABELS } from "@/constants";
import { Notice } from "@/components/shared/Notice";
import { Textarea } from "@/components/ui/textarea";

import { MentionPicker } from "../MentionPicker";
import { useChatShortcuts } from "../use-chat-shortcuts";
import { useComposerInsert } from "../use-composer-insert";
import { looksLikeMention, useMentionComposer } from "../use-mention-composer";

import { ComposerFooter } from "./ComposerFooter";
import { ComposerHint, ComposerTabs, ReplyMentionWarning } from "./ComposerTabs";
import { useComposerDraft } from "./use-composer-draft";
import { useComposerKeys } from "./use-composer-keys";
import { useComposerSend } from "./use-composer-send";

import type { ReactNode } from "react";
import type { ComposerInsertRequest } from "../../assistant-slot";
import type { ComposerMode } from "./ComposerTabs";

/**
 * The composer card (§4.2, the mockup's `.cbox`): "Trả lời khách (R)" or "Ghi chú nội bộ (N)". Note mode restyles
 * the WHOLE card (amber border and background, lock, "Lưu ghi chú") so a note is never sent to the customer by
 * mistake; drafts are kept per conversation and per mode (D12.4); Ctrl/⌘+Enter sends, Esc leaves the field.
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
  /** Shown above the field when the viewer may not reply (take over, claim, ended…). */
  banner?: ReactNode;
}) {
  const [chosen, setMode] = useState<ComposerMode>(canReply ? "reply" : "note");
  // Lost the right to reply meanwhile (another agent took it) → note mode, never a reply by mistake
  const mode: ComposerMode = chosen === "reply" && !canReply ? "note" : chosen;
  const note = mode === "note";
  const { draft, setDraft, clear } = useComposerDraft(conversationId);
  const text = draft[mode];
  const setText = (value: string) => setDraft(mode, value);
  const [file, setFile] = useState<File | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const mention = useMentionComposer({ conversationId, enabled: note, text, setText, area });
  const sender = useComposerSend(conversationId, mention.namesOf);
  useComposerInsert(insertRequest, canReply, {
    setMode,
    setText: (value) => setDraft("reply", value),
    setClientMessageId: sender.setClientMessageId,
  });
  const focusIn = (next: ComposerMode) => {
    if ((next === "reply" && !canReply) || (next === "note" && !canNote)) return;
    setMode(next);
    requestAnimationFrame(() => area.current?.focus());
  };
  // BO-UX-43: a reply that @mentions someone was meant as a note — the text moves to the note, never left to be sent
  const moveToNote = () => {
    setDraft(
      "note",
      draft.note
        ? `${draft.note}
${draft.reply}`
        : draft.reply,
    );
    setDraft("reply", "");
    focusIn("note");
  };
  useChatShortcuts({ reply: () => focusIn("reply"), note: () => focusIn("note") });
  const trimmed = text.trim();
  const canSend = !sender.pending && (note ? !!trimmed : !!trimmed || !!file);
  const submit = () => {
    if (!canSend) return;
    const sentMode = mode;
    sender.send(
      { mode, text: trimmed, file: note ? null : file, mentions: mention.mentionIds(trimmed) },
      () => {
        clear(sentMode);
        mention.reset();
        if (sentMode === "reply") setFile(null);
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
      <div
        className={cn(
          "overflow-hidden rounded-[0.875rem] border shadow-(--sh-sm) transition-colors",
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
          className="text-ink-primary placeholder:text-ink-tertiary field-sizing-content max-h-[calc((100dvh-3.5rem)*0.4)] min-h-[3.25rem] resize-none overflow-y-auto rounded-none border-0 bg-transparent px-3.5 pt-2.5 pb-1 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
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
          onFile={setFile}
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
