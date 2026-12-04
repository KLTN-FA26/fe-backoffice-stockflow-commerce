"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { DESIGN_QUOTE_REQUEST_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { CHAT_PROJECT_LABELS as L, quickQuoteHref } from "@/constants/chat-projects";

import { usePermissionChecker } from "@/lib/auth";
import { quickQuoteDesigns, quickQuoteDraft } from "@/lib/domain/quick-quote";
import { useCustomerDesignProjects } from "@/lib/references/customer-projects";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ProjectPicker } from "./ProjectPicker";

import type { ChatConversation } from "../../schemas";

export function QuickQuotePicker({
  conversation,
  allowed,
}: {
  conversation: ChatConversation;
  allowed: boolean;
}) {
  const can = usePermissionChecker();
  const [open, setOpen] = useState(false);
  if (
    !allowed ||
    !can(QUOTE_PERMISSIONS.create) ||
    !can(QUOTE_PERMISSIONS.viewPage) ||
    !can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read)
  )
    return null;
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {L.quick}
      </Button>
      <FormDialog open={open} onOpenChange={setOpen}>
        {open && (
          <QuickQuoteFields
            customerId={conversation.customerId}
            projectId={conversation.project?.id ?? ""}
            onClose={() => setOpen(false)}
          />
        )}
      </FormDialog>
    </>
  );
}

function QuickQuoteFields({
  customerId,
  projectId,
  onClose,
}: {
  customerId: string;
  projectId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const projects = useCustomerDesignProjects(customerId);
  const form = useForm<{ projectId: string; cartons: Record<string, string> }>({
    defaultValues: { projectId, cartons: {} },
  });
  const current = useWatch({ control: form.control, name: "projectId" });
  const quantities = useWatch({ control: form.control, name: "cartons" });
  const designs = quickQuoteDesigns(projects.data ?? [], current);
  const draft = quickQuoteDraft(customerId, current, designs, quantities);
  return (
    <FormDialogBody
      title={L.quick}
      description={L.designs}
      submitLabel={L.continue}
      canSubmit={draft.success && !projects.isFetching}
      isPending={false}
      error={null}
      onCancel={onClose}
      onSubmit={() => {
        if (draft.success) router.push(quickQuoteHref(JSON.stringify(draft.data)));
      }}
    >
      <ProjectPicker
        customerId={customerId}
        value={current}
        onChange={(id) => {
          form.setValue("projectId", id);
          form.setValue("cartons", {});
        }}
      />
      <DesignsHint
        loaded={projects.isSuccess}
        hasProjects={(projects.data ?? []).length > 0}
        picked={!!current}
        hasDesigns={designs.length > 0}
      />
      {designs.map((design) => (
        <FormField key={design.id} label={`${design.name} · ${design.customerSku}`} id={design.id}>
          <Input
            id={design.id}
            type="number"
            min={0}
            step={1}
            aria-label={`${L.cartons} · ${design.name}`}
            {...form.register(`cartons.${design.id}`)}
          />
        </FormField>
      ))}
    </FormDialogBody>
  );
}

/** Says why there is nothing to quote yet: no project at all, none picked, or no approved design. */
function DesignsHint({
  loaded,
  hasProjects,
  picked,
  hasDesigns,
}: {
  loaded: boolean;
  hasProjects: boolean;
  picked: boolean;
  hasDesigns: boolean;
}) {
  if (!loaded || hasDesigns) return null;
  const text = !hasProjects ? L.noProjects : !picked ? L.pickFirst : L.noDesigns;
  return (
    <p role="status" className="text-ink-secondary text-[0.8125rem]">
      {text}
    </p>
  );
}
