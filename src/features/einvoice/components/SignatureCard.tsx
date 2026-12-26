"use client";

import { useId, useState } from "react";

import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { EINVOICE_LABELS, SIGNATURE_STATUS_LABELS } from "@/constants/labels-einvoice";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FilePickerField } from "@/components/shared/FilePickerField";
import { FormField } from "@/components/shared/FormField";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { Button } from "@/components/ui/button";

import { einvoiceErrorMessage } from "../errors";
import { useCheckSignature } from "../mutations";
import { useSignature } from "../queries";

import { InfoRow } from "./primitives";

import type { EInvoiceSignature } from "../types";

const S = EINVOICE_LABELS.signatureCheck;
const FILE_ID = "signature-check-file";
const GRID = "grid grid-cols-[minmax(140px,auto)_1fr] gap-x-4 gap-y-2 text-[0.8125rem]";
const yesNo = (value: boolean | null | undefined) => (value == null ? "—" : value ? "Có" : "Không");

function SignatureResult({ signature }: { signature: EInvoiceSignature }) {
  return (
    <dl className={GRID}>
      <InfoRow label="Kết quả">
        <span className={signature.valid ? "font-medium" : "text-danger font-medium"}>
          {SIGNATURE_STATUS_LABELS[signature.status]}
        </span>
      </InfoRow>
      <InfoRow label="Người ký">
        {signature.signer ?? "—"}
        {signature.signerTaxCode ? ` (MST ${signature.signerTaxCode})` : ""}
      </InfoRow>
      {signature.issuer && <InfoRow label="Tổ chức cấp chứng thư">{signature.issuer}</InfoRow>}
      {signature.signingTime && (
        <InfoRow label="Ký lúc">{formatDateTime(signature.signingTime)}</InfoRow>
      )}
      <InfoRow label="Chứng thư còn hiệu lực khi ký">
        {yesNo(signature.certificateValidAtSigning)}
      </InfoRow>
      <InfoRow label="Bên mua ký">{yesNo(signature.buyerSigned)}</InfoRow>
      {signature.chainChecked === false && (
        <InfoRow label="Lưu ý">
          Chưa đối chiếu chứng thư với tổ chức chứng thực; mã của cơ quan thuế cho biết cơ quan thuế
          đã nhận hoá đơn.
        </InfoRow>
      )}
    </dl>
  );
}

function CheckError({ failure }: { failure: unknown }) {
  return (
    <p role="alert" className="text-danger text-[0.8125rem]">
      {einvoiceErrorMessage(failure)}
    </p>
  );
}

/** Kiểm một tệp XML bất kỳ (bản khách gửi lại, bản nghi bị sửa): việc hiếm nên đóng sẵn. */
function OtherFileCheck() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const check = useCheckSignature();
  const panelId = useId();
  return (
    <div>
      <MoreToggle label={S.otherFile} open={open} onOpenChange={setOpen} controls={panelId} />
      <div id={panelId} hidden={!open} className="space-y-3 pt-3">
        <div className="flex flex-wrap items-end gap-2">
          <FormField id={FILE_ID} label={S.fileLabel} hint={S.otherFileHint}>
            <FilePickerField
              id={FILE_ID}
              accept=".xml,application/xml,text/xml"
              fileName={file?.name}
              onChange={setFile}
            />
          </FormField>
          <Button
            size="sm"
            variant="outline"
            disabled={!file || check.isPending}
            onClick={() => file && check.mutate(file)}
          >
            {S.checkFile}
          </Button>
        </div>
        {check.isError && <CheckError failure={check.error} />}
        {check.data && <SignatureResult signature={check.data} />}
      </div>
    </div>
  );
}

/**
 * Chữ ký số của bên bán trên XML (BO-09; BE `GET /einvoices/{id}/signature`, `POST /einvoices/signature-checks`):
 * Kế toán kiểm khi cảnh báo SIGNATURE_INVALID báo, hoặc kiểm một tệp XML bất kỳ (bản khách gửi lại). Chỉ gọi khi bấm —
 * mỗi lần kiểm phải tải XML từ kho lưu trữ.
 */
export function SignatureCard({ id }: { id: string }) {
  const canRead = useCan(EINVOICE_PERMISSIONS.read);
  const [asked, setAsked] = useState(false);
  const own = useSignature(id, asked && canRead);
  if (!canRead) return null;
  return (
    <DetailPanel
      title={EINVOICE_LABELS.detail.signature}
      actions={
        <Button
          size="sm"
          variant="outline"
          disabled={own.isFetching}
          onClick={() => (asked ? void own.refetch() : setAsked(true))}
        >
          {S.check}
        </Button>
      }
    >
      <div className="space-y-4">
        {asked && own.isPending && (
          <p className="text-ink-tertiary text-[0.8125rem]">{S.checking}</p>
        )}
        {own.isError && <CheckError failure={own.error} />}
        {own.data && <SignatureResult signature={own.data} />}
        <OtherFileCheck />
      </div>
    </DetailPanel>
  );
}
