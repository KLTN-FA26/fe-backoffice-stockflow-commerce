"use client";

import { useEffect, useRef } from "react";
import { useWatch } from "react-hook-form";
import { LoaderCircle } from "lucide-react";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";
import { toLocalIsoDate } from "@/lib/format/date";

import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { DiscardChangesButton } from "@/components/shared/DiscardChangesButton";
import { DocumentSheet } from "@/components/shared/DocumentSheet";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";
import { Button } from "@/components/ui/button";

import { SIGNER_FIELDS, TERM_FIELDS } from "../../contract-draft";
import { scheduleMissing } from "../../sales-contract-rules";
import { ContractPaymentSuggest } from "./ContractPaymentSuggest";
import { ContractSignersFields } from "./ContractSignersFields";
import { ContractStaleNotice } from "./ContractStaleNotice";
import { ContractTermsFields } from "./ContractTermsFields";
import { DeliveryScheduleEditor } from "./DeliveryScheduleEditor";
import { PaymentPlanEditor } from "./PaymentPlanEditor";
import { useContractEditor } from "./useContractEditor";
import { useEditorRequests } from "./useEditorRequests";
import { useSectionMissing } from "./useSectionMissing";

import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";
import type { ContractFieldError } from "./useContractEditor";
import type { EditorRequest } from "./useEditorRequests";

/** Một giá trị `dirtyFields` của RHF (object / mảng lồng nhau) còn ô nào đã sửa không. */
const anyDirty = (value: unknown): boolean =>
  value === true ||
  (typeof value === "object" && value !== null && Object.values(value).some(anyDirty));

/**
 * Soạn hợp đồng nháp (`PUT /orders/{id}/contract` kèm `version`) trên MỘT tờ như báo giá và đơn (chủ dự án 30/12/2026):
 * Lịch giao → Lịch thanh toán → Điều khoản → Người ký, theo thứ tự làm. Giá trị điền sẵn khi lập ghi "Gợi ý"; thiếu hay dư
 * hiện ngay ở bảng (không khoá nút); lỗi của BE (lưu hoặc gửi) gắn vào ô, con trỏ tới ô lỗi đầu tiên.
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
  /** Hợp đồng vừa lập trong phiên này: các giá trị còn là mặc định của BE → "Gợi ý". */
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
  const { isDirty, dirtyFields } = form.formState;
  const suggested = (fields: readonly (keyof typeof dirtyFields)[]) =>
    draftDefaults && !fields.some((field) => dirtyFields[field]);
  // BO-UX-5: đóng tab / tải lại trang khi còn sửa dở thì trình duyệt hỏi lại.
  useUnsavedChangesWarning(isDirty && !editor.pending);
  useEditorRequests(focus, fieldErrors, focusField, applyFieldErrors);
  const dirtyListener = useRef(onDirtyChange);
  useEffect(() => {
    dirtyListener.current = onDirtyChange;
  });
  useEffect(() => {
    dirtyListener.current?.(isDirty);
  }, [isDirty]);
  useEffect(() => () => dirtyListener.current?.(false), []);
  // "Lịch giao" đang sửa: BE (`send-readiness`) chỉ biết bản đã lưu, nên một đợt vừa thêm chưa có ngày / chưa có thùng
  // vẫn như đã đủ. Khi phần này có thay đổi chưa lưu, đếm theo các ô hiện tại (cùng những điều BE từ chối).
  const schedule = useWatch({ control: form.control, name: "deliverySchedule" });
  const scheduleStatus =
    readinessFields !== null && anyDirty(dirtyFields.deliverySchedule)
      ? scheduleMissing(order.lines, schedule ?? [], toLocalIsoDate(new Date().toISOString()))
      : missing("schedule");
  // BE cũ (chưa có điều khoản ký số) không trả `termsReview`: chỉ có hai điều khoản bắt buộc, không có người ký.
  const esignTerms = contract.termsReview != null;

  return (
    <form onSubmit={(event) => void editor.submit(event)} noValidate className="space-y-5">
      {editor.stale && <ContractStaleNotice onReload={editor.reload} />}
      <FormErrorNotice message={editor.formError} />
      <DocumentSheet label={`${ORDER_CONTRACT_LABELS.section.title} ${contract.contractNumber}`}>
        <DeliveryScheduleEditor
          state={{ suggested: suggested(["deliverySchedule"]), missing: scheduleStatus }}
          form={form}
          lines={order.lines}
          plannedBatches={contract.plannedDeliveryBatches}
          requestedBatches={contract.requestedBatchCount}
          suggestedDates={contract.suggestedDeliveryDates}
          prefilled={editor.prefilled}
          onDateRejected={editor.markDateRejected}
        />
        <PaymentPlanEditor
          state={{ suggested: suggested(["paymentPlan"]), missing: missing("payment") }}
          form={form}
          totalWithTax={contract.totals.totalAmount}
          currency={contract.totals.currency}
          customerId={order.customerId}
          creditWarned={!!contract.creditWarning}
          suggestAction={<ContractPaymentSuggest editor={editor} />}
        />
        <ContractTermsFields
          state={{ suggested: suggested(TERM_FIELDS), missing: missing("terms") }}
          form={form}
          standardTerms={contract.standardTerms}
          editable={esignTerms}
        />
        {esignTerms && (
          <ContractSignersFields
            state={{ suggested: suggested(SIGNER_FIELDS), missing: missing("signers") }}
            form={form}
            parties={contract}
          />
        )}
      </DocumentSheet>
      <FormBottomBar contentWidth>
        <DiscardChangesButton
          dirty={isDirty}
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
          {editor.pending && <LoaderCircle className="size-4 animate-spin" />}{" "}
          {CONTRACT_DRAFTING_LABELS.save}
        </Button>
      </FormBottomBar>
    </form>
  );
}
