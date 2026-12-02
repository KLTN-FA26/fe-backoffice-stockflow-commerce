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
 * Sending from the composer: a fresh `clientMessageId` per message, reused when the same one is retried after an
 * error so the BE never stores it twice (S5–S7). C-5: a mentioned colleague who cannot read the conversation is named.
 */
export function useComposerSend(
  conversationId: string,
  namesOf: (ids: readonly string[]) => string[],
) {
  const describeError = useChatFailure();
  const [clientMessageId, setClientMessageId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const sendText = useSendText();
  const sendNote = useSendNote();
  const sendFile = useSendAttachment();
  const pending = sendText.isPending || sendNote.isPending || sendFile.isPending;

  const send = (
    input: { mode: ComposerMode; text: string; file: File | null; mentions: string[] },
    onSent: () => void,
  ) => {
    const options = {
      onSuccess: () => {
        setError(null);
        setClientMessageId(crypto.randomUUID());
        onSent();
      },
      onError: (failure: unknown) => {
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

  return { send, pending, error, setError, setClientMessageId };
}
