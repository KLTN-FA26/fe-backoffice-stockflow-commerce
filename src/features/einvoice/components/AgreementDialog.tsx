"use client";

import { useState } from "react";

import { EINVOICE_LIMITS } from "@/constants/einvoice";
import { FilePickerField } from "@/components/shared/FilePickerField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField } from "@/components/shared/FormField";
import { DatePicker } from "@/components/shared/DatePicker";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";

import { einvoiceErrorMessage } from "../errors";
import { agreementInputSchema } from "../input-schemas";
import { isSystemDrawn } from "../lifecycle";
import { useAttachAgreement } from "../mutations";

import type { EInvoice } from "../types";

function AgreementForm({ invoice, onClose }: { invoice: EInvoice; onClose: () => void }) {
  const [number, setNumber] = useState(invoice.agreement?.number ?? "");
  const [date, setDate] = useState(invoice.agreement?.date ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const attach = useAttachAgreement();
  const submit = () => {
    const parsed = agreementInputSchema.safeParse({ number, date, file });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dữ liệu chưa hợp lệ");
      return;
    }
    setError(null);
    attach.mutate(
      { id: invoice.id, version: invoice.version, ...parsed.data },
      { onSuccess: onClose, onError: (failure) => setError(einvoiceErrorMessage(failure)) },
    );
  };
  return (
    <FormDialogBody
      title="Gắn văn bản thoả thuận"
      description={
        isSystemDrawn(invoice)
          ? "Văn bản chứng minh giao thất bại, chỉ cần khi cơ quan thuế hoặc nhà cung cấp hỏi. Gắn lại thì thay văn bản cũ."
          : "Cần văn bản thoả thuận với bên mua trước khi phát hành. Gắn lại thì thay văn bản cũ."
      }
      submitLabel="Gắn văn bản"
      canSubmit
      isPending={attach.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={submit}
    >
      <FormField id="agreement-number" label="Số văn bản" required>
        <Input
          id="agreement-number"
          autoFocus
          maxLength={EINVOICE_LIMITS.agreementNumberMax}
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          className={FORM_INPUT_CLASS}
        />
      </FormField>
      <FormField id="agreement-date" label="Ngày ký" required>
        <DatePicker quickKind="past" id="agreement-date" value={date} onChange={setDate} />
      </FormField>
      <FormField id="agreement-file" label="Tệp PDF đã ký" required>
        <FilePickerField
          id="agreement-file"
          accept="application/pdf"
          fileName={file?.name}
          onChange={setFile}
        />
      </FormField>
    </FormDialogBody>
  );
}

/** Gắn thoả thuận cho nháp điều chỉnh / thay thế vì sai sót (BE `PUT /einvoices/{id}/agreement`). */
export function AgreementDialog({
  invoice,
  onClose,
}: {
  invoice: EInvoice | null;
  onClose: () => void;
}) {
  return (
    <FormDialog open={invoice !== null} onOpenChange={(open) => !open && onClose()}>
      {invoice && <AgreementForm invoice={invoice} onClose={onClose} />}
    </FormDialog>
  );
}
