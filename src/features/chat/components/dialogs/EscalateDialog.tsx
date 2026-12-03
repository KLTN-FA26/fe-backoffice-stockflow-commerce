"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";

import { CHAT_ESCALATE_LABELS as L } from "@/constants/labels-chat-actions";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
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

import { chatErrorMessage, useChatFailure } from "../../mutations";
import { useEscalate } from "../../mutations-workspace";
import { useSupervisors } from "../../queries-workspace";
import { escalateInputSchema } from "../../schemas";

import type { EscalateInput, Supervisor } from "../../schemas";

function EscalateForm({
  conversationId,
  supervisors,
  onClose,
}: {
  conversationId: string;
  supervisors: Supervisor[];
  onClose: () => void;
}) {
  const escalate = useEscalate();
  const failure = useChatFailure();
  // D6.1: one supervisor preselected (online first, as the BE lists them)
  const form = useForm<EscalateInput>({
    resolver: zodResolver(escalateInputSchema),
    mode: "onChange",
    defaultValues: { targetUserId: supervisors[0]?.userId ?? "", reason: "" },
  });
  const targetUserId = useWatch({ control: form.control, name: "targetUserId" });
  const target = supervisors.find((s) => s.userId === targetUserId);
  const submit = form.handleSubmit((values) =>
    escalate.mutate(
      {
        id: conversationId,
        status: "ESCALATED",
        reason: values.reason,
        targetUserId: values.targetUserId,
      },
      {
        onSuccess: onClose,
        onError: (error) => form.setError("root", { message: failure(error) }),
      },
    ),
  );
  const { errors } = form.formState;
  return (
    <FormDialogBody
      title={L.title}
      description={L.description(target?.name ?? null)}
      submitLabel={L.submit}
      canSubmit={form.formState.isValid}
      isPending={escalate.isPending}
      error={errors.root?.message ?? null}
      onCancel={onClose}
      onSubmit={() => void submit()}
    >
      <FormField
        id="escalate-target"
        label={L.target}
        required
        error={errors.targetUserId?.message}
      >
        <Controller
          control={form.control}
          name="targetUserId"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                {...fieldA11y("escalate-target", errors.targetUserId?.message)}
                className={FORM_SELECT_CLASS}
              >
                <SelectValue placeholder={L.targetPlaceholder} />
              </SelectTrigger>
              <TitledSelectContent title={L.target}>
                {supervisors.map((s) => (
                  <SelectItem key={s.userId} value={s.userId}>
                    {s.online ? `${s.name} · ${L.online}` : s.name}
                  </SelectItem>
                ))}
              </TitledSelectContent>
            </Select>
          )}
        />
      </FormField>
      <FormField id="escalate-reason" label={L.reason} required error={errors.reason?.message}>
        <Textarea
          {...fieldA11y("escalate-reason", errors.reason?.message)}
          {...form.register("reason")}
          rows={3}
          maxLength={CHAT_WORKSPACE_LIMITS.escalationReasonMax}
          placeholder={L.reasonPlaceholder}
          className={FORM_TEXTAREA_CLASS}
        />
      </FormField>
    </FormDialogBody>
  );
}

/** D6: "Chuyển quản lý…" — names the supervisor who will take it (`GET /chat/supervisors`) and says why. */
export function EscalateDialog({
  conversationId,
  open,
  onOpenChange,
}: {
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const supervisors = useSupervisors(open);
  const close = () => onOpenChange(false);
  const list = supervisors.data;
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open &&
        (list && list.length > 0 ? (
          <EscalateForm conversationId={conversationId} supervisors={list} onClose={close} />
        ) : (
          // Loading, failed, or nobody to escalate to: the same frame, nothing to submit
          <FormDialogBody
            title={L.title}
            description={list ? L.noSupervisor : L.description(null)}
            submitLabel={L.submit}
            canSubmit={false}
            isPending={supervisors.isPending}
            error={supervisors.isError ? chatErrorMessage(supervisors.error) : null}
            onCancel={close}
            onSubmit={close}
          />
        ))}
    </FormDialog>
  );
}
