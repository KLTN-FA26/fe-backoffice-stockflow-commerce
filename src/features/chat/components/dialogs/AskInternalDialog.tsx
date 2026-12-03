"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { CHAT_CONTEXT_LABELS } from "@/constants";
import { CHAT_ASK_INTERNAL_LABELS as L } from "@/constants/labels-chat-actions";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
import { CheckboxField } from "@/components/shared/CheckboxField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Textarea } from "@/components/ui/textarea";

import { useChatFailure } from "../../mutations";
import { useAskInternal } from "../../mutations-workspace";
import { askInternalInputSchema } from "../../schemas";

import { ConsulteeCombobox } from "./ConsulteeCombobox";

import type { AskInternalInput, ChatConversation, Consultee } from "../../schemas";

/** SelectItem takes no empty value: "no document" is this key. */
const NO_CONTEXT = "__none__";

function AskForm({
  conversation,
  onClose,
}: {
  conversation: ChatConversation;
  onClose: () => void;
}) {
  const ask = useAskInternal();
  const failure = useChatFailure();
  const [person, setPerson] = useState<Consultee | null>(null);
  const form = useForm<AskInternalInput>({
    resolver: zodResolver(askInternalInputSchema),
    mode: "onChange",
    defaultValues: { assigneeId: "", question: "", contextId: "", wait: true },
  });
  const { errors } = form.formState;
  const submit = form.handleSubmit((values) =>
    ask.mutate(
      {
        id: conversation.id,
        assigneeId: values.assigneeId,
        question: values.question,
        contextId: values.contextId || undefined,
        wait: values.wait,
      },
      {
        onSuccess: onClose,
        onError: (error) => form.setError("root", { message: failure(error) }),
      },
    ),
  );
  return (
    <FormDialogBody
      title={L.title}
      description={L.description}
      submitLabel={L.submit}
      canSubmit={form.formState.isValid}
      isPending={ask.isPending}
      error={errors.root?.message ?? null}
      onCancel={onClose}
      onSubmit={() => void submit()}
    >
      <FormField id="ask-person" label={L.person} required error={errors.assigneeId?.message}>
        <ConsulteeCombobox
          id="ask-person"
          value={person}
          error={errors.assigneeId?.message}
          onChange={(next) => {
            setPerson(next);
            form.setValue("assigneeId", next?.id ?? "", { shouldValidate: true });
          }}
        />
      </FormField>
      <FormField id="ask-question" label={L.question} required error={errors.question?.message}>
        <Textarea
          {...fieldA11y("ask-question", errors.question?.message)}
          {...form.register("question")}
          rows={4}
          maxLength={CHAT_WORKSPACE_LIMITS.questionMax}
          placeholder={L.questionPlaceholder}
          className={FORM_TEXTAREA_CLASS}
        />
      </FormField>
      {conversation.contexts.length > 0 && (
        <FormField id="ask-context" label={L.context}>
          <Controller
            control={form.control}
            name="contextId"
            render={({ field }) => (
              <Select
                value={field.value || NO_CONTEXT}
                onValueChange={(next) => field.onChange(next === NO_CONTEXT ? "" : next)}
              >
                <SelectTrigger id="ask-context" className={FORM_SELECT_CLASS}>
                  <SelectValue />
                </SelectTrigger>
                <TitledSelectContent title={L.context}>
                  <SelectItem value={NO_CONTEXT}>{L.contextNone}</SelectItem>
                  {conversation.contexts.map((context) => (
                    <SelectItem key={context.id} value={context.id}>
                      {`${CHAT_CONTEXT_LABELS[context.kind] ?? ""} ${context.label ?? ""}`.trim()}
                    </SelectItem>
                  ))}
                </TitledSelectContent>
              </Select>
            )}
          />
        </FormField>
      )}
      <CheckboxField control={form.control} name="wait" label={L.wait} />
    </FormDialogBody>
  );
}

/** D4 "Hỏi bộ phận khác…": a question to one named colleague, who reads the question only (16 BR-16). */
export function AskInternalDialog({
  conversation,
  open,
  onOpenChange,
}: {
  conversation: ChatConversation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open && <AskForm conversation={conversation} onClose={() => onOpenChange(false)} />}
    </FormDialog>
  );
}
