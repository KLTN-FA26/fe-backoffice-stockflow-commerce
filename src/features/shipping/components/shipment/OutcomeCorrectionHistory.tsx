"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { OUTCOME_EVIDENCE_LABELS } from "@/constants/labels-shipping-evidence";
import { formatDateTime } from "@/lib/format/date";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { fileTypeLabel, formatFileSize, openDownloadLink } from "../../attached-files";
import { getOutcomeEvidenceLink } from "../../outcome-evidence-api";
import { useOutcomeCorrections } from "../../outcome-evidence-hooks";
import { Section } from "../primitives";

import type { OutcomeCorrection } from "../../outcome-evidence-schemas";

const H = OUTCOME_EVIDENCE_LABELS.history;
const statusLabel = (code: string) => H.status[code] ?? code;

/**
 * Các lần quản lý kho sửa tay kết quả giao (docs 09 §4.3 bước 5) kèm file bằng chứng (✅ chốt lại 04/12/2026): trước →
 * sau, lý do, người sửa, lúc nào, từng file tải xuống được. Chưa sửa lần nào thì không hiện. Lần sửa trước quy định có
 * thể không có file. Chỉ nhân viên xem (BE `fulfillment-shipments:READ`).
 */
export function OutcomeCorrectionHistory({ shipmentId }: { shipmentId: string }) {
  const corrections = useOutcomeCorrections(shipmentId);
  if (corrections.isError) return <Notice tone="danger">{H.loadFailed}</Notice>;
  if (!corrections.data || corrections.data.length === 0) return null;
  return (
    <Section title={H.title}>
      <ol className="space-y-3 text-[0.8125rem]">
        {corrections.data.map((c) => (
          <CorrectionItem key={c.correctionId} shipmentId={shipmentId} correction={c} />
        ))}
      </ol>
    </Section>
  );
}

function CorrectionItem({
  shipmentId,
  correction: c,
}: {
  shipmentId: string;
  correction: OutcomeCorrection;
}) {
  const [failed, setFailed] = useState(false);
  const download = (file: OutcomeCorrection["files"][number]) => {
    setFailed(false);
    getOutcomeEvidenceLink(shipmentId, c.correctionId, file)
      .then(openDownloadLink)
      .catch(() => setFailed(true));
  };
  return (
    <li className="space-y-1">
      <p className="text-ink-primary">
        {H.change(statusLabel(c.fromStatus), statusLabel(c.toStatus))}
      </p>
      <p className="text-ink-secondary">
        {H.why}: {c.reason}
      </p>
      <p className="text-ink-tertiary tabular-nums">
        {formatDateTime(c.correctedAt)}
        {c.correctedByName ? ` · ${H.by(c.correctedByName)}` : ""}
      </p>
      {c.files.length === 0 ? (
        <p className="text-ink-tertiary text-xs">{H.noFiles}</p>
      ) : (
        <ul className="space-y-1">
          {c.files.map((file) => (
            <li key={file.fileId} className="flex min-w-0 items-center gap-2">
              <span className="text-ink-primary min-w-0 flex-1 truncate">{file.fileName}</span>
              <span className="text-ink-tertiary shrink-0 text-xs">
                {fileTypeLabel(file.contentType)} · {formatFileSize(file.sizeBytes)}
                {file.proofOfDelivery ? ` · ${H.proofTag}` : ""}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => download(file)}
                aria-label={H.download(file.fileName)}
              >
                <Download className="size-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {failed && <Notice tone="danger">{H.downloadFailed}</Notice>}
    </li>
  );
}
