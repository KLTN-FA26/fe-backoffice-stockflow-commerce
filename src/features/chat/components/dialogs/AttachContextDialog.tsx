"use client";

import { useState } from "react";

import { CHAT_ATTACHABLE_CONTEXTS, CHAT_CONTEXT_LABELS } from "@/constants";
import { CHAT_ATTACH_LABELS as L } from "@/constants/labels-chat-actions";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";

import { chatErrorMessage, useAttachContext } from "../../mutations";

import { DocumentPicker } from "./DocumentPicker";

import type { ChatAttachableContext } from "@/constants";
import type { ChatConversation, DocumentCandidate } from "../../schemas";

const toKind = (value: string): ChatAttachableContext | null =>
  CHAT_ATTACHABLE_CONTEXTS.find((kind) => kind === value) ?? null;

/**
 * Attach a document of the customer (S13, 16 BR-02; F17 / D12.6): all nine kinds, searched through
 * `GET /chat/customers/{id}/documents` — the customer's own (PRODUCT from the catalogue), drafts allowed.
 */
export function AttachContextDialog({
  conversation,
  open,
  onOpenChange,
}: {
  conversation: ChatConversation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const attach = useAttachContext();
  const [kind, setKind] = useState<ChatAttachableContext>("ORDER");
  const [document, setDocument] = useState<DocumentCandidate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setDocument(null);
    setError(null);
    onOpenChange(false);
  };
  return (
    <FormDialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      {open && (
        <FormDialogBody
          title={L.title}
          description={L.description}
          submitLabel={L.submit}
          canSubmit={!!document}
          isPending={attach.isPending}
          error={error}
          onCancel={close}
          onSubmit={() =>
            document &&
            attach.mutate(
              { id: conversation.id, kind, refId: document.refId },
              { onSuccess: close, onError: (failure) => setError(chatErrorMessage(failure)) },
            )
          }
        >
          <FormField id="attach-kind" label={L.kind} required>
            <Select
              value={kind}
              onValueChange={(selected) => {
                const next = toKind(selected);
                if (next) setKind(next);
                setDocument(null);
              }}
            >
              <SelectTrigger id="attach-kind" className={FORM_SELECT_CLASS}>
                <SelectValue />
              </SelectTrigger>
              <TitledSelectContent title={L.kind}>
                {CHAT_ATTACHABLE_CONTEXTS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {CHAT_CONTEXT_LABELS[value] ?? value}
                  </SelectItem>
                ))}
              </TitledSelectContent>
            </Select>
          </FormField>
          <FormField id="attach-document" label={L.document} required>
            <DocumentPicker
              key={kind}
              conversation={conversation}
              kind={kind}
              value={document}
              onChange={setDocument}
            />
          </FormField>
        </FormDialogBody>
      )}
    </FormDialog>
  );
}
