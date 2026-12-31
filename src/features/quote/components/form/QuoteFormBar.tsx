"use client";

import { LoaderCircle, Send } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { SalesOwnerAccessNote } from "@/components/backoffice/SalesOwnerNotes";
import { DiscardChangesButton } from "@/components/shared/DiscardChangesButton";
import { Button } from "@/components/ui/button";

import type { SalesOwnerAccess } from "@/lib/references/sales-owner-access";

const S = QUOTE_FORM_LABELS.summary;

/** Thanh dưới dính của form báo giá: Huỷ thay đổi · Lưu · Lưu và gửi (gửi cần bản đã lưu — mở hộp gửi ở trang báo giá). */
export function QuoteFormBar({
  editing,
  dirty,
  canSend,
  locked,
  pending,
  needsApproval,
  owner,
  onDiscard,
  onSubmitAndSend,
}: {
  editing: boolean;
  dirty: boolean;
  canSend: boolean;
  locked: boolean;
  pending: boolean;
  needsApproval: boolean;
  owner: SalesOwnerAccess;
  onDiscard: () => void;
  onSubmitAndSend: () => void;
}) {
  // BR-S12: khách có người phụ trách khác → không lưu / gửi được (BE 409 CUSTOMER_OWNED_BY_OTHER_SALES). UI-only.
  const ownerBlocked = owner.blockedReason ?? null;
  return (
    <FormBottomBar
      contentWidth
      note={<SalesOwnerAccessNote access={owner} id="quote-owner-blocked" />}
    >
      <DiscardChangesButton
        dirty={dirty}
        onDiscard={onDiscard}
        size="sm"
        className={FORM_BAR_ACTION_CLASS.outline}
      />
      <Button
        type="submit"
        size="sm"
        variant={canSend ? "outline" : "default"}
        disabled={locked}
        title={ownerBlocked ?? undefined}
        aria-describedby={ownerBlocked ? "quote-owner-blocked" : undefined}
        className={canSend ? FORM_BAR_ACTION_CLASS.outline : FORM_BAR_ACTION_CLASS.primary}
      >
        {pending && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
        {editing ? "Lưu báo giá" : "Lưu nháp"}
      </Button>
      {canSend && (
        <Button
          type="button"
          size="sm"
          disabled={locked}
          title={ownerBlocked ?? undefined}
          onClick={onSubmitAndSend}
          className={FORM_BAR_ACTION_CLASS.primary}
        >
          <Send className="size-3.5" aria-hidden="true" />
          {needsApproval ? S.saveAndSendForApproval : S.saveAndSend}
        </Button>
      )}
    </FormBottomBar>
  );
}
