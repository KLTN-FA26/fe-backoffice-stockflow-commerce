"use client";

import { useState } from "react";

import {
  mentionNotReaderIds,
  mentionNotReaderMessage,
  useChatFailure,
  useSendAttachment,
  useSendNote,
  useSendText,
} from "../../mutations";

import type { ComposerMode } from "./ComposerTabs";

/**
 * Sending from the composer: a `clientMessageId` per mode (reply / note) and per message. Retrying the SAME text after
 * an error reuses it, so the BE never stores it twice (S5–S7); editing the text after an error makes it a new message
 * with a new id (the BE refuses an old id for other content, `CHAT_CLIENT_MESSAGE_ID_REUSED`). C-5: a mentioned
 * colleague who cannot read the conversation is named.
 */
export function useComposerSend(
  conversationId: string,
  namesOf: (ids: readonly string[]) => string[],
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
    input: { mode: ComposerMode; text: string; file: File | null; mentions: string[] },
    onSent: () => void,
  ) => {
    const clientMessageId = ids[input.mode];
    const options = {
      onSuccess: () => {
        setError(null);
        setFailedMode(null);
        renew(input.mode);
        onSent();
      },
      onError: (failure: unknown) => {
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
        { id, text: input.text, clientMessageId, mentions: input.mentions },
        options,
      );
    if (input.file)
      return sendFile.mutate(
        { id, file: input.file, caption: input.text || undefined, clientMessageId },
        options,
      );
    sendText.mutate({ id, text: input.text, clientMessageId }, options);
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
