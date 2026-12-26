"use client";

import { ReceiptText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  ADMIN_ROUTES,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
} from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { usePermissionChecker } from "@/lib/auth";
import { quickQuoteDesigns, quickQuoteDraft } from "@/lib/domain/quick-quote";
import { useCustomerDesignProjects } from "@/lib/references/customer-projects";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { ProjectPicker } from "./ProjectPicker";
import { QuickQuoteDesignRow } from "./QuickQuoteDesignRow";

import type { ChatConversation } from "../../schemas";

/**
 * The thread's quote gate plus what the quick quote needs: a quote is drawn from a pricing request only (HOP-DONG-API
 * 18/12 §6.8), so it opens the request create screen (create + its page) with the designs picked (read projects).
 */
export function useCanQuickQuote(allowed: boolean) {
  const can = usePermissionChecker();
  return (
    allowed &&
    can(PRICING_REQUEST_PERMISSIONS.create) &&
    can(PRICING_REQUEST_PERMISSIONS.viewPage) &&
    can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read)
  );
}

/**
 * "Lập báo giá" button + dialog. The thread header passes `open`/`onOpenChange` so its ⋯ menu (narrow pane) opens the
 * same dialog; without them the button keeps its own state.
 */
export function QuickQuotePicker({
  conversation,
  allowed,
  open: openProp,
  onOpenChange,
  className,
}: {
  conversation: ChatConversation;
  allowed: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  const canQuote = useCanQuickQuote(allowed);
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  if (!canQuote) return null;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={className}
        aria-label={L.quick}
        onClick={() => setOpen(true)}
      >
        <ReceiptText aria-hidden className="size-3.5" />
        {L.quickShort}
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
      description={L.quickHint}
      submitLabel={L.continue}
      canSubmit={draft.success && !projects.isFetching}
      isPending={false}
      error={null}
      onCancel={onClose}
      onSubmit={() => {
        if (draft.success)
          router.push(
            ADMIN_ROUTES.pricingRequests.create({
              customerId: draft.data.customerId,
              skus: draft.data.lines.map((line) => line.sku),
              cartons: draft.data.lines.map((line) => line.cartons),
            }),
          );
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
      {designs.length > 0 && (
        <ul className="divide-y divide-(--table-line)">
          {designs.map((design) => (
            <QuickQuoteDesignRow
              key={design.id}
              design={design}
              field={form.register(`cartons.${design.id}`)}
            />
          ))}
        </ul>
      )}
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
