"use client";

import { CUSTOMER_SKU_PAGE_LABELS, DESIGN_SNAPSHOT_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { printLayoutName } from "@/lib/domain/print-layout";
import { formatNumber } from "@/lib/format/number";
import { DesignSnapshotPreview } from "@/components/backoffice/DesignSnapshotPreview";
import { DetailSection } from "@/components/shared/DetailSection";
import { InlineFacts } from "@/components/shared/ObjectPage";

import type { ReactNode } from "react";
import type { CustomerSkuItem } from "../../types";

const L = CUSTOMER_SKU_PAGE_LABELS.detail;

/**
 * Bản thiết kế khách đã duyệt và cách in của nó. Các số này cố định theo bản duyệt (docs 01 §4.8, 12 §4.6), khác khối
 * "Quy cách in" ở trang quy cách vốn là cấu hình đang áp dụng. Ảnh cần `design-snapshots:READ`; thiếu thì không hỏi.
 */
export function ApprovedDesignSection({
  item,
  viewer,
}: {
  item: CustomerSkuItem;
  viewer: ReactNode;
}) {
  const canSeeDesign = useCan(DESIGN_SNAPSHOT_PERMISSIONS.read);
  const { print, designSnapshotId } = item;
  return (
    <DetailSection title={L.approved}>
      <div className="flex flex-wrap items-start gap-6">
        {canSeeDesign && designSnapshotId && (
          <div className="flex shrink-0 flex-col items-start gap-2">
            <DesignSnapshotPreview
              snapshotId={designSnapshotId}
              customerId={item.ownerCustomerId}
              name={item.name}
            />
            {viewer}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {print ? (
            <>
              <InlineFacts
                label={L.approved}
                facts={[
                  [L.method, print.methodName],
                  [L.layout, printLayoutName(print.layout, print.modelKind)],
                  [L.colours, formatNumber(print.colourCount)],
                  [L.plates, formatNumber(print.plateCount)],
                ]}
              />
              <p className="text-ink-tertiary text-xs">{L.approvedNote}</p>
            </>
          ) : (
            <p className="text-ink-tertiary text-[0.8125rem]">
              {designSnapshotId ? L.noPrint : L.noDesign}
            </p>
          )}
        </div>
      </div>
    </DetailSection>
  );
}
