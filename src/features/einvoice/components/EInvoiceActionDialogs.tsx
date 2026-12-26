"use client";

import { AgreementDialog } from "./AgreementDialog";
import { CONFIRM } from "./confirm-copy";
import { CorrectionDialog } from "./CorrectionDialog";
import { EInvoiceConfirm } from "./EInvoiceConfirm";
import { ErrorNoticeDialog } from "./ErrorNoticeDialog";
import { ExternalReductionDialog } from "./ExternalReductionDialog";
import { PortalResultDialog } from "./PortalResultDialog";
import { ReviseDraftDialog } from "./ReviseDraftDialog";

import type { EInvoiceHeaderAction } from "../header-actions";
import type { EInvoice } from "../types";
import type { Confirmable } from "./confirm-copy";

/** The actions that open a dialog; the others run at once. */
export type EInvoiceDialog = Exclude<
  EInvoiceHeaderAction,
  "refreshBuyer" | "reconcile" | "downloadPdf" | "downloadXml" | "agreementDraft" | "resendEmail"
>;

const isConfirmable = (dialog: EInvoiceDialog): dialog is Confirmable => dialog in CONFIRM;

/** Hộp thoại của các thao tác trên hoá đơn: xác nhận, sửa nháp, điều chỉnh / thay thế, thoả thuận, ghi từ cổng NCC. */
export function EInvoiceActionDialogs({
  invoice,
  open,
  onClose,
}: {
  invoice: EInvoice;
  open: EInvoiceDialog | null;
  onClose: () => void;
}) {
  const shown = (dialog: EInvoiceDialog) => (open === dialog ? invoice : null);
  return (
    <>
      {open && isConfirmable(open) && (
        <EInvoiceConfirm key={open} invoice={invoice} action={open} onClose={onClose} />
      )}
      <ReviseDraftDialog invoice={shown("revise")} onClose={onClose} />
      <CorrectionDialog
        invoice={invoice}
        mode={open === "adjust" || open === "replace" ? open : null}
        onClose={onClose}
      />
      <AgreementDialog invoice={shown("attachAgreement")} onClose={onClose} />
      <ErrorNoticeDialog invoice={shown("notifyError")} onClose={onClose} />
      <PortalResultDialog invoice={shown("recordPortalResult")} onClose={onClose} />
      <ExternalReductionDialog invoice={shown("recordExternalReduction")} onClose={onClose} />
    </>
  );
}
