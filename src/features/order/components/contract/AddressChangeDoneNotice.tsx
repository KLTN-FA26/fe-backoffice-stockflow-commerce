"use client";

import { ADDRESS_CHANGE_LABELS as L } from "@/constants/labels-address-change";
import { BUSINESS_DOCUMENT_PATHS } from "@/lib/api/business-documents";
import { DocumentDownloadButton } from "@/components/backoffice/DocumentDownloadButton";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

/**
 * After a change on a signed contract (E-BO6): the change is written into the contract's appendix (PL01, drawn on
 * demand) — offer it right here with the existing contract paper download (gated inside on its own permission). Its
 * surcharge waits for the Accountant (HOP-DONG-API-L6 §E), said in one line.
 */
export function AddressChangeDoneNotice({
  orderId,
  onDismiss,
}: {
  orderId: string;
  onDismiss: () => void;
}) {
  return (
    <Notice tone="positive" live className="mt-1.5">
      <div className="space-y-1.5">
        <p className="font-medium">{L.done.title}</p>
        <p className="text-ink-secondary text-xs">{L.done.surchargePending}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-ink-secondary text-xs">{L.done.appendix}</span>
          <DocumentDownloadButton
            kind="contractAppendix"
            path={BUSINESS_DOCUMENT_PATHS.contractAppendix(orderId)}
            size="xs"
          />
          <Button type="button" variant="ghost" size="sm" className="h-7" onClick={onDismiss}>
            {L.done.dismiss}
          </Button>
        </div>
      </div>
    </Notice>
  );
}
