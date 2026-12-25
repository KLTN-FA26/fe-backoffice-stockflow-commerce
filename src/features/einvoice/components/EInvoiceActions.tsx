"use client";

import { useState } from "react";
import {
  Ban,
  FileCode2,
  FileDown,
  FileMinus2,
  FilePenLine,
  FileText,
  FileWarning,
  Mail,
  Paperclip,
  Pencil,
  RefreshCw,
  Replace,
  RotateCcw,
  SearchCheck,
  Send,
  SendToBack,
  Undo2,
} from "lucide-react";

import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { BUSINESS_DOCUMENT_PATHS } from "@/lib/api/business-documents";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useDocumentDownload } from "@/components/backoffice/useDocumentDownload";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { einvoiceErrorMessage } from "../errors";
import { einvoiceHeaderActions, isIrreversible } from "../header-actions";
import { agreementDraftAvailable, allowedEInvoiceActions } from "../lifecycle";
import { useReconcileEInvoice, useRefreshBuyer } from "../mutations";
import { useCorrections } from "../queries";

import { EInvoiceActionDialogs } from "./EInvoiceActionDialogs";
import { useFileDownload } from "./useFileDownload";
import { useResendEmail } from "./useResendEmail";

import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import type { EInvoiceHeaderAction } from "../header-actions";
import type { EInvoice } from "../types";
import type { EInvoiceDialog } from "./EInvoiceActionDialogs";

const A = EINVOICE_LABELS.actions;

const ICONS: Record<EInvoiceHeaderAction, LucideIcon> = {
  issue: Send,
  reconcile: SearchCheck,
  reopen: RotateCcw,
  revise: Pencil,
  refreshBuyer: RefreshCw,
  agreementDraft: FileText,
  attachAgreement: Paperclip,
  downloadPdf: FileDown,
  downloadXml: FileCode2,
  resendEmail: Mail,
  adjust: FilePenLine,
  replace: Replace,
  reduceFailedDelivery: FileMinus2,
  recordExternalReduction: FileMinus2,
  notifyError: FileWarning,
  recordPortalResult: SearchCheck,
  resubmit: SendToBack,
  withdraw: Undo2,
  void: Ban,
  voidUnsendable: Ban,
};

/**
 * Thao tác của hoá đơn: theo `allowedEInvoiceActions` (trạng thái + quyền + điều chỉnh / thay thế đã có), gom vào một nút
 * chính và nút mũi tên (`einvoiceHeaderActions`). Thao tác phá huỷ / ra ngoài hệ thống phải xác nhận; điều chỉnh / thay thế /
 * thoả thuận / ghi từ cổng NCC mở hộp thoại riêng (docs 21 §4.4; WF-05 Q-8).
 *
 * A menu item is gone once pressed, so what it came to (a refused file, the address an e-mail went to) is said under the
 * button. While the corrections cannot be read, what depends on them stays in the list, locked, with the reason: gone
 * without a word it would read as "not allowed".
 */
export function EInvoiceActions({ invoice }: { invoice: EInvoice }) {
  const can = usePermissionChecker();
  const issued = invoice.status === "ISSUED";
  const corrections = useCorrections(issued ? invoice.id : null);
  const allowed = allowedEInvoiceActions(invoice, can, issued ? corrections.data : undefined);
  const locked =
    issued && corrections.isError && !corrections.data
      ? allowedEInvoiceActions(invoice, can, []).filter((action) => !allowed.includes(action))
      : [];
  const [open, setOpen] = useState<EInvoiceDialog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const files = useFileDownload(invoice.id);
  const agreement = useDocumentDownload(
    "einvoiceAgreementDraft",
    BUSINESS_DOCUMENT_PATHS.einvoiceAgreementDraft(invoice.id),
  );
  const email = useResendEmail({ einvoiceId: invoice.id, invoiceLabel: invoice.code });
  const refresh = useRefreshBuyer();
  const reconcile = useReconcileEInvoice();
  const onError = (failure: unknown) => setError(einvoiceErrorMessage(failure));

  const behaviour = (
    action: EInvoiceHeaderAction,
  ): Pick<ComponentProps<typeof ActionTrigger>, "onClick" | "loading" | "disabled" | "hint"> => {
    switch (action) {
      case "refreshBuyer":
        return {
          onClick: () => {
            setError(null);
            refresh.mutate({ id: invoice.id, version: invoice.version }, { onError });
          },
          loading: refresh.isPending,
        };
      case "reconcile":
        return {
          onClick: () => {
            setError(null);
            reconcile.mutate({ id: invoice.id }, { onError });
          },
          loading: reconcile.isPending,
        };
      case "downloadPdf":
      case "downloadXml": {
        const kind = action === "downloadPdf" ? "PDF" : "XML";
        return {
          onClick: () => void files.download(kind),
          loading: files.busy === kind,
          disabled: files.busy !== null,
        };
      }
      case "agreementDraft":
        return { onClick: () => void agreement.run(), loading: agreement.busy };
      case "resendEmail":
        return { onClick: email.start, loading: email.busy };
      default:
        return locked.some((one) => one === action)
          ? { disabled: true, hint: A.correctionsUnread }
          : {
              onClick: () => {
                setError(null);
                setOpen(action);
              },
            };
    }
  };
  const trigger = (action: EInvoiceHeaderAction) => (
    <ActionTrigger
      key={action}
      icon={ICONS[action]}
      label={action === "agreementDraft" ? agreement.label : A[action]}
      danger={isIrreversible(action)}
      {...behaviour(action)}
    />
  );

  const { main, others } = einvoiceHeaderActions(
    invoice.status,
    [...allowed, ...locked],
    agreement.allowed && agreementDraftAvailable(invoice),
  );
  const failures = [error, files.error, agreement.error, email.error].filter(
    (text) => text !== null,
  );
  return (
    <>
      {(main || others.length > 0) && (
        <ObjectActions
          split
          quiet={main?.quiet}
          busy={files.busy === "XML" || agreement.busy || email.busy || refresh.isPending}
          menuLabel={A.more}
          hasMenu={others.length > 0}
          primary={main && trigger(main.action)}
        >
          {others.map(trigger)}
        </ObjectActions>
      )}
      {failures.map((text) => (
        <p
          key={text}
          role="alert"
          className="text-danger max-w-[28rem] text-[0.8125rem] lg:text-right"
        >
          {text}
        </p>
      ))}
      {email.sent && (
        <p
          role="status"
          className="text-ink-secondary max-w-[28rem] text-[0.8125rem] lg:text-right"
        >
          {email.sent}
        </p>
      )}
      {email.dialog}
      <EInvoiceActionDialogs invoice={invoice} open={open} onClose={() => setOpen(null)} />
    </>
  );
}
