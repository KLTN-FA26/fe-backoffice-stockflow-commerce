"use client";

import { useState } from "react";

import { CHAT_DEAL_LABELS } from "@/constants/labels-chat-deal";
import { ApiError } from "@/lib/api/error";

import {
  mentionNotReaderIds,
  mentionNotReaderMessage,
  useChatFailure,
  useSendAttachment,
  useSendNote,
  useSendText,
} from "../../mutations";

import type { DealTarget } from "../../api";
import type { ComposerMode } from "./ComposerTabs";

/**
 * Sending from the composer: a `clientMessageId` per mode (reply / note) and per message. Retrying the SAME text after
 * an error reuses it, so the BE never stores it twice (S5–S7); editing the text after an error makes it a new message
 * with a new id (the BE refuses an old id for other content, `CHAT_CLIENT_MESSAGE_ID_REUSED`). C-5: a mentioned
 * colleague who cannot read the conversation is named. Chat by deal: a send refused because its deal is no longer valid
 * (`CHAT_DEAL_NOT_FOUND`) must not lose the message — the text stays, `onDealGone` drops the composer's tag, and the
 * next click sends it untagged under a new id (it is another message now). Likewise a reply whose quoted message is no
 * longer there (`CHAT_MESSAGE_NOT_FOUND`, e.g. moved to another conversation): the text stays, `onReplyGone` drops the
 * quote, and the next click sends it as a plain message — a message is never stuck behind a quote it cannot carry.
 */
const CHAT_DEAL_ERROR_CODE_GONE = "CHAT_DEAL_NOT_FOUND";
const CHAT_REPLY_ERROR_CODE_GONE = "CHAT_MESSAGE_NOT_FOUND";

export function useComposerSend(
  conversationId: string,
  namesOf: (ids: readonly string[]) => string[],
  onDealGone?: () => void,
  onReplyGone?: () => void,
) {
  const describeError = useChatFailure();
  const [ids, setIds] = useState<Record<ComposerMode, string>>(() => ({
    reply: crypto.randomUUID(),
    note: crypto.randomUUID(),
  }));
  const [failedMode, setFailedMode] = useState<ComposerMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const renew = (mode: ComposerMode) =>
    setIds((current) => ({ ...current, [mode]: crypto.randomUUID() }));
  const sendText = useSendText();
  const sendNote = useSendNote();
  const sendFile = useSendAttachment();
  const pending = sendText.isPending || sendNote.isPending || sendFile.isPending;

  const send = (
    input: { mode: ComposerMode; text: string; file: File | null; mentions: string[] } & DealTarget,
    onSent: () => void,
  ) => {
    // Chat by deal (contract §3): the quoted message and the deal travel with every kind of send
    const deal = { replyToId: input.replyToId ?? null, deal: input.deal ?? null };
    const clientMessageId = ids[input.mode];
    const options = {
      onSuccess: () => {
        setError(null);
        setFailedMode(null);
        renew(input.mode);
        onSent();
      },
      onError: (failure: unknown) => {
        if (
          input.deal &&
          failure instanceof ApiError &&
          failure.code === CHAT_DEAL_ERROR_CODE_GONE
        ) {
          setFailedMode(null);
          renew(input.mode);
          setError(CHAT_DEAL_LABELS.dealGone);
          onDealGone?.();
          return;
        }
        if (
          input.replyToId &&
          failure instanceof ApiError &&
          failure.code === CHAT_REPLY_ERROR_CODE_GONE
        ) {
          setFailedMode(null);
          renew(input.mode);
          setError(CHAT_DEAL_LABELS.replyGone);
          onReplyGone?.();
          return;
        }
        setFailedMode(input.mode);
        const notReaders = mentionNotReaderIds(failure);
        setError(
          notReaders ? mentionNotReaderMessage(namesOf(notReaders)) : describeError(failure),
        );
      },
    };
    const id = conversationId;
    if (input.mode === "note")
      return sendNote.mutate(
        { id, text: input.text, clientMessageId, mentions: input.mentions, ...deal },
        options,
      );
    if (input.file)
      return sendFile.mutate(
        { id, file: input.file, caption: input.text || undefined, clientMessageId, ...deal },
        options,
      );
    sendText.mutate({ id, text: input.text, clientMessageId, ...deal }, options);
  };

  return {
    send,
    pending,
    error,
    setError,
    /** The text of `mode` changed: after a failed send it is another message now, with a new id. */
    edited: (mode: ComposerMode) => {
      if (failedMode !== mode) return;
      setFailedMode(null);
      renew(mode);
    },
    /** A reply replaced from outside (canned response, the assistant's insert) is a new message. */
    setClientMessageId: (id: string) => setIds((current) => ({ ...current, reply: id })),
  };
}
