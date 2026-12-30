"use client";

import { useState } from "react";

import { ORDER_DELIVERY_DOCUMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { Alert } from "@/components/shared/Alert";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { DocumentTable } from "@/components/shared/DocumentTable";

import { getDeliveryDocumentLink } from "../delivery-documents-api";
import { useOrderDeliveryDocuments } from "../delivery-documents-queries";

import { ShipmentPapers } from "./delivery/ShipmentPapers";

import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { DeliveryDocumentKind } from "../delivery-documents-api";

const D = UI_LABELS.shipping.afterHandover.documents;

const COLUMNS: DocumentTableColumn[] = [
  { key: "shipment", label: D.shipment, width: "w-52" },
  { key: "kind", label: D.kind, width: "w-80" },
  { key: "file", label: D.file },
];

/**
 * File vận đơn và biên bản giao nhận (POD) của đơn để Sale gửi khách khi khách xin qua chat (docs 09 §2, §7 dòng 16).
 * Chỉ hiện khi có quyền `fulfillment-delivery-documents:READ` — UI-only, Backend phải re-check; khách không thấy (BR-05).
 * Link tải lấy mỗi lần bấm, không lưu.
 */
export function OrderDeliveryDocuments({ orderId }: { orderId: string }) {
  const canRead = useCan(ORDER_DELIVERY_DOCUMENT_PERMISSIONS.read);
  const query = useOrderDeliveryDocuments(orderId, { enabled: canRead });
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!canRead || query.isPending) return null;

  const download = async (kind: DeliveryDocumentKind, fileId: string) => {
    setError(null);
    setOpening(fileId);
    try {
      window.open(
        await getDeliveryDocumentLink(orderId, kind, fileId),
        "_blank",
        "noopener,noreferrer",
      );
    } catch {
      setError(D.downloadFailed);
    } finally {
      setOpening(null);
    }
  };
  const shipments = query.data ?? [];
  const hasFiles = shipments.some(
    (s) => s.podFiles.length > 0 || s.vehicles.some((v) => v.waybillFiles.length > 0),
  );
  const failed = query.isError ? D.loadFailed : error;

  return (
    <DetailPanel flush title={D.title} description={hasFiles || failed ? D.hint : D.empty}>
      {(failed || hasFiles) && (
        <>
          {failed && (
            <div className="p-4">
              <Alert tone="danger">{failed}</Alert>
            </div>
          )}
          {hasFiles && (
            <DocumentTable caption={D.title} columns={COLUMNS} minWidth="min-w-[48rem]">
              {shipments.map((shipment) => (
                <ShipmentPapers
                  key={shipment.shipmentId}
                  shipment={shipment}
                  opening={opening}
                  onDownload={(kind, fileId) => void download(kind, fileId)}
                />
              ))}
            </DocumentTable>
          )}
        </>
      )}
    </DetailPanel>
  );
}
