"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  EINVOICE_LIMITS,
  EINVOICE_ROUTES,
  UNSENDABLE_REVERSAL_REASON_CODE,
} from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { ApiError } from "@/lib/api/error";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";

import { einvoiceErrorMessage, outOfDateWarnings, withdrawalRefusal } from "../errors";
import {
  useIssueEInvoice,
  useReduceFailedDelivery,
  useReopenEInvoice,
  useResubmitEInvoice,
  useVoidDraft,
  useWithdrawEInvoice,
} from "../mutations";
import { issueLooksLate, warningMessages } from "../selectors";

import { CONFIRM, LATE_REASON_LABEL, SUPPORT_REFERENCE_LABEL } from "./confirm-copy";

import type { EInvoice } from "../types";
import type { Confirmable } from "./confirm-copy";

const L = EINVOICE_LABELS.confirm;
const SUPPORT_ID = "einvoice-withdraw-support";

/** Cảnh báo đã thấy và nhãn "Lập trễ": điều Kế toán xác nhận khi bấm phát hành. */
function IssueNotes({ warnings, late }: { warnings: readonly string[]; late: boolean }) {
  return (
    <div className="space-y-2 text-[0.8125rem]">
      {warnings.length > 0 && (
        <>
          <p className="text-ink-primary font-medium">{L.warningsSeen}</p>
          <ul className="text-ink-secondary list-disc space-y-1 pl-5">
            {warnings.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      {late && <p className="text-ink-primary">{L.late}</p>}
    </div>
  );
}

/**
 * Hộp xác nhận của các thao tác ra ngoài hệ thống / phá huỷ (docs 21 §4.2). Mở lần nào dựng lại lần đó (`key` theo thao
 * tác), nên không còn chữ của lần trước.
 *
 * Phát hành tay (WF-05 F-16, Q-10): gửi kèm các cảnh báo Kế toán đã thấy (`acknowledgedWarnings`); BE kiểm lại nháp,
 * có cảnh báo mới → 409 kèm danh sách, hộp thoại hiện chúng và lần bấm sau xác nhận cả chúng. Nháp thành "lập trễ"
 * (ngày giao đã qua) → bắt buộc lý do; BE cũng có thể đòi lý do (400) — khi đó ô lý do hiện ra.
 */
export function EInvoiceConfirm({
  invoice,
  action,
  onClose,
}: {
  invoice: EInvoice;
  action: Confirmable;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  /** Cảnh báo mới BE báo ở lần phát hành trước (F-16) — lần sau xác nhận cả chúng. */
  const [newWarnings, setNewWarnings] = useState<string[]>([]);
  /** BE đòi lý do lập trễ (400 EINVOICE_LATE_ISSUE_REASON_REQUIRED) dù FE không đoán ra. */
  const [lateAsked, setLateAsked] = useState(false);
  /** NCC không xác nhận được kết quả → rút phải kèm văn bản của hỗ trợ NCC (Q-5); BE đã biết thì đòi ngay. */
  const [evidenceAsked, setEvidenceAsked] = useState(
    action === "withdraw" && invoice.withdrawalEvidenceRequired === true,
  );
  const [supportReference, setSupportReference] = useState("");
  const issue = useIssueEInvoice();
  const voidDraft = useVoidDraft();
  const resubmit = useResubmitEInvoice();
  const reopen = useReopenEInvoice();
  const withdraw = useWithdrawEInvoice();
  const reduce = useReduceFailedDelivery();
  const pending = [issue, voidDraft, resubmit, reopen, withdraw, reduce].some((m) => m.isPending);

  const copy = CONFIRM[action];
  const versioned = { id: invoice.id, version: invoice.version };
  const warnings = [...new Set([...invoice.warnings, ...newWarnings])];
  const messages = warningMessages({ ...invoice, warnings });
  const late = action === "issue" && (issueLooksLate(invoice) || lateAsked);

  const onError = (failure: unknown) => {
    setError(einvoiceErrorMessage(failure));
    const fresh = outOfDateWarnings(failure);
    if (action === "issue" && fresh.length > 0)
      setNewWarnings((seen) => [...new Set([...seen, ...fresh])]);
    if (failure instanceof ApiError && failure.code === "EINVOICE_LATE_ISSUE_REASON_REQUIRED")
      setLateAsked(true);
    if (action === "withdraw" && withdrawalRefusal(failure)?.evidenceRequired)
      setEvidenceAsked(true);
  };
  const done = { onSuccess: onClose, onError };
  const run: Record<Confirmable, (reason: string) => void> = {
    issue: (reason) =>
      issue.mutate(
        { ...versioned, acknowledgedWarnings: warnings, lateReason: late ? reason : undefined },
        done,
      ),
    resubmit: () => resubmit.mutate(versioned, done),
    reopen: () => reopen.mutate(versioned, done),
    void: (reason) => voidDraft.mutate({ ...versioned, reason }, done),
    voidUnsendable: (reason) =>
      voidDraft.mutate({ ...versioned, reason, reasonCode: UNSENDABLE_REVERSAL_REASON_CODE }, done),
    withdraw: (reason) => withdraw.mutate({ ...versioned, reason, supportReference }, done),
    reduceFailedDelivery: () =>
      reduce.mutate(versioned, {
        onSuccess: (drawn) => {
          onClose();
          // BE trả bản giảm vừa lập — mở nó để Kế toán phát hành
          if (drawn.id !== invoice.id) router.push(EINVOICE_ROUTES.detail(drawn.id));
        },
        onError,
      }),
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={copy.title}
      description={copy.description}
      confirmLabel={EINVOICE_LABELS.actions[action]}
      variant={copy.danger ? "danger" : "default"}
      requireReason={copy.reasonLabel !== undefined || late}
      reasonLabel={late ? LATE_REASON_LABEL : copy.reasonLabel}
      reasonMaxLength={EINVOICE_LIMITS.reasonMax}
      closeOnConfirm={false}
      loading={pending}
      error={error}
      confirmDisabled={evidenceAsked && supportReference.trim() === ""}
      onConfirm={(reason) => run[action](reason ?? "")}
    >
      {action === "issue" && (messages.length > 0 || late) && (
        <IssueNotes warnings={messages} late={late} />
      )}
      {action === "withdraw" && (
        <FormField
          id={SUPPORT_ID}
          label={SUPPORT_REFERENCE_LABEL}
          required={evidenceAsked}
          hint={evidenceAsked ? undefined : L.supportHint}
        >
          <Input
            {...fieldA11y(SUPPORT_ID, undefined, !evidenceAsked)}
            maxLength={EINVOICE_LIMITS.supportReferenceMax}
            value={supportReference}
            onChange={(event) => setSupportReference(event.target.value)}
            className={FORM_INPUT_CLASS}
          />
        </FormField>
      )}
    </ConfirmDialog>
  );
}
