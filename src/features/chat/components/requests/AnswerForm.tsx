"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { CHAT_INTERNAL_REQUEST_LABELS as L } from "@/constants/labels-chat-actions";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { chatErrorMessage } from "../../mutations";
import { useAnswerInternalRequest } from "../../mutations-workspace";
import { answerInputSchema } from "../../schemas";

import type { AnswerInput } from "../../schemas";

/**
 * The person asked answers (§3.3, 1–4000 characters). The answer becomes an internal note of the conversation, authored
 * by them, and the asker is told (B6). A closed question (409 `CHAT_INTERNAL_REQUEST_CLOSED`) says so under the field.
 */
export function AnswerForm({ requestId }: { requestId: string }) {
  const answer = useAnswerInternalRequest();
  const form = useForm<AnswerInput>({
    resolver: zodResolver(answerInputSchema),
    mode: "onChange",
    defaultValues: { text: "" },
  });
  const { errors, isValid } = form.formState;
  const submit = form.handleSubmit((values) =>
    answer.mutate(
      { id: requestId, text: values.text },
      {
        onSuccess: () => form.reset({ text: "" }),
        onError: (error) => form.setError("root", { message: chatErrorMessage(error) }),
      },
    ),
  );
  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <FormField id="answer-text" label={L.answer} required error={errors.text?.message}>
        <Textarea
          {...fieldA11y("answer-text", errors.text?.message)}
          {...form.register("text")}
          rows={4}
          maxLength={CHAT_WORKSPACE_LIMITS.answerMax}
          placeholder={L.answerPlaceholder}
          className={FORM_TEXTAREA_CLASS}
        />
      </FormField>
      {errors.root?.message && (
        <p role="alert" className="text-danger text-[0.8125rem]">
          {errors.root.message}
        </p>
      )}
      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={!isValid || answer.isPending}
          className="h-(--action-h) rounded-(--action-radius) px-(--action-px)"
        >
          {L.answerSubmit}
        </Button>
      </div>
    </form>
  );
}
