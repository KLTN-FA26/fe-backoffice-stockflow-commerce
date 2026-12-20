"use client";

import { useEffect, useRef } from "react";
import { useWatch } from "react-hook-form";
import { LoaderCircle } from "lucide-react";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";
import { toLocalIsoDate } from "@/lib/format/date";
import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { DiscardChangesButton } from "@/components/shared/DiscardChangesButton";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";
import { Button } from "@/components/ui/button";

import { ContractDraftHints } from "./ContractDraftHints";
import { ContractDraftSummary } from "./ContractDraftSummary";
import { ContractPaymentSuggest } from "./ContractPaymentSuggest";
import { ContractStaleNotice } from "./ContractStaleNotice";
import { ContractTermNumbers } from "./ContractTermNumbers";
import { ContractSignersFields, ContractTermsFields } from "./ContractTermsEditor";
import { DeliveryScheduleEditor } from "./DeliveryScheduleEditor";
import { DraftSection } from "./DraftSection";
import { PaymentPlanEditor } from "./PaymentPlanEditor";
import { useContractEditor } from "./useContractEditor";
import { useEditorRequests } from "./useEditorRequests";
import { SIGNER_FIELDS, TERM_FIELDS } from "../../contract-draft";
import { scheduleMissing } from "../../sales-contract-rules";
import { useSectionMissing } from "./useSectionMissing";

import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";
import type { ContractFieldError } from "./useContractEditor";
import type { EditorRequest } from "./useEditorRequests";

const S = CONTRACT_DRAFTING_LABELS.sections;

/** Một giá trị `dirtyFields` của RHF (object / mảng lồng nhau) còn ô nào đã sửa không. */
const anyDirty = (value: unknown): boolean =>
  value === true ||
  (typeof value === "object" && value !== null && Object.values(value).some(anyDirty));

/**
 * Soạn hợp đồng nháp (`PUT /orders/{id}/contract` kèm `version`). Kế hoạch 2 (04/12): bốn phần theo thứ tự làm — Lịch giao
 * → Thanh toán → Điều khoản → Người ký; giá trị điền sẵn khi lập ghi "gợi ý, kiểm lại"; nhắc do FE tính ở đầu (không khoá
 * nút); lỗi của BE (lưu hoặc gửi) gắn vào ô, con trỏ tới ô lỗi đầu tiên.
 */
export function ContractEditor({
  contract,
  order,
  onDone,
  onSaved,
  draftDefaults = false,
  focus = null,
  fieldErrors = null,
  readinessFields = null,
  onDirtyChange,
}: {
  contract: SalesContract;
  order: Pick<Order, "lines" | "customerId">;
  /** Đóng editor khi bỏ thay đổi. */
  onDone: () => void;
  /** Đóng editor sau khi lưu xong; không truyền thì như `onDone`. */
  onSaved?: () => void;
  /** Hợp đồng vừa lập trong phiên này: các giá trị còn là mặc định của BE → "gợi ý, kiểm lại". */
  draftDefaults?: boolean;
  /** Ô cần tới (đường dẫn `field` của BE). */
  focus?: EditorRequest<string> | null;
  /** Lỗi gắn ô của BE khi GỬI bị từ chối — gắn vào form như lỗi lưu. */
  fieldErrors?: EditorRequest<readonly ContractFieldError[]> | null;
  /** Lý do "Còn thiếu để gửi" gắn ô (đường dẫn BE + câu); `null` = BE chưa trả lời. */
  readinessFields?: readonly ContractFieldError[] | null;
  /** Form còn thay đổi chưa lưu hay không — ô "Còn thiếu để gửi" ở trên nói về bản đã lưu. */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const editor = useContractEditor({
    contract,
    orderLineIds: order.lines.map((line) => line.lineId),
    onSaved: onSaved ?? onDone,
  });
  const { form, focusField, applyFieldErrors } = editor;
  const missing = useSectionMissing(form, readinessFields);
  const dirty = form.formState.dirtyFields;
  const suggested = (fields: readonly (keyof typeof dirty)[]) =>
    draftDefaults && !fields.some((field) => dirty[field]);
  // BO-UX-5: đóng tab / tải lại trang khi còn sửa dở thì trình duyệt hỏi lại.
  useUnsavedChangesWarning(form.formState.isDirty && !editor.pending);
  useEditorRequests(focus, fieldErrors, focusField, applyFieldErrors);
  const isDirty = form.formState.isDirty;
  const dirtyListener = useRef(onDirtyChange);
  useEffect(() => {
    dirtyListener.current = onDirtyChange;
  });
  useEffect(() => {
    dirtyListener.current?.(isDirty);
  }, [isDirty]);
  useEffect(() => () => dirtyListener.current?.(false), []);
  // "Lịch giao" đang sửa: BE (`send-readiness`) chỉ biết bản đã lưu — một đợt vừa thêm chưa có ngày / chưa có thùng vẫn
  // hiện "Xong". Khi phần này có thay đổi chưa lưu, đếm theo các ô hiện tại (cùng những điều BE từ chối).
  const schedule = useWatch({ control: form.control, name: "deliverySchedule" });
  const scheduleStatus =
    readinessFields === null
      ? null
      : anyDirty(dirty.deliverySchedule)
        ? scheduleMissing(order.lines, schedule ?? [], toLocalIsoDate(new Date().toISOString()))
        : missing("schedule");

  return (
    <form onSubmit={(event) => void editor.submit(event)} noValidate className="space-y-4 pb-24">
      {editor.stale && <ContractStaleNotice onReload={editor.reload} />}
      <FormErrorNotice message={editor.formError} />
      <ContractDraftSummary form={form} contract={contract} />
      <ContractDraftHints
        form={form}
        lines={order.lines}
        totalWithTax={contract.totals.totalAmount}
        currency={contract.totals.currency}
      />
      <DraftSection
        section="schedule"
        step={1}
        title={S.schedule}
        suggested={suggested(["deliverySchedule"])}
        missing={scheduleStatus}
      >
        <DeliveryScheduleEditor
          form={form}
          lines={order.lines}
          plannedBatches={contract.plannedDeliveryBatches}
          requestedBatches={contract.requestedBatchCount}
          suggestedDates={contract.suggestedDeliveryDates}
          prefilled={editor.prefilled}
          onDateRejected={editor.markDateRejected}
        />
      </DraftSection>
      <DraftSection
        section="payment"
        step={2}
        title={S.payment}
        suggested={suggested(["paymentPlan"])}
        missing={missing("payment")}
        actions={<ContractPaymentSuggest editor={editor} />}
      >
        <PaymentPlanEditor
          form={form}
          totalWithTax={contract.totals.totalAmount}
          currency={contract.totals.currency}
          customerId={order.customerId}
        />
      </DraftSection>
      <DraftSection
        section="terms"
        step={3}
        title={S.terms}
        suggested={suggested(TERM_FIELDS)}
        missing={missing("terms")}
      >
        {contract.termsReview != null && (
          <ContractTermsFields form={form} standardTerms={contract.standardTerms} />
        )}
        <ContractTermNumbers form={form} />
      </DraftSection>
      {contract.termsReview != null && (
        <DraftSection
          section="signers"
          step={4}
          title={S.signers}
          suggested={suggested(SIGNER_FIELDS)}
          missing={missing("signers")}
        >
          <ContractSignersFields form={form} parties={contract} />
        </DraftSection>
      )}
      <FormBottomBar>
        <DiscardChangesButton
          dirty={form.formState.isDirty}
          onDiscard={onDone}
          size="sm"
          className={FORM_BAR_ACTION_CLASS.outline}
        />
        <Button
          type="submit"
          size="sm"
          className={FORM_BAR_ACTION_CLASS.primary}
          disabled={editor.pending || editor.stale}
        >
          {editor.pending && <LoaderCircle className="size-4 animate-spin" />} Lưu hợp đồng
        </Button>
      </FormBottomBar>
    </form>
  );
}
