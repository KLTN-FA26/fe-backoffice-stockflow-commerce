"use client";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIVING_LABELS } from "@/constants/labels-return-receiving";
import { formatNumber } from "@/lib/format/number";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";

import { scanProgress } from "../selectors";

import { CartonDestinationCell, useQuarantineAreaCodes } from "./CartonDestinationCell";
import { EMPTY, MONO } from "./primitives";
import { CountCell } from "./ReturnCartonCountCell";
import { ExpectedCartonsCard } from "./ExpectedCartonsCard";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReturnReceipt, ReturnReceiptCarton } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;
const R = RETURN_RECEIVING_LABELS;

/**
 * Thùng đã quét (gỡ được khi phiếu nháp) và thùng của nguồn để đối chiếu (docs 03 §4.2 bước 11). `byUnits` (phiếu của yêu
 * cầu trả hàng, BE có `returnProgress`): tiến độ là số lượng SKU ở thẻ "Hàng được duyệt trả", không phải "x / y thùng" —
 * thùng của chuyến chỉ là ứng viên, nên không liệt kê lại như danh sách phải đủ. Chuyến hoàn về (RTO) giữ đối chiếu thùng.
 */
export function ReturnCartonTables({
  receipt,
  onRemove,
  removing,
  byUnits = false,
  destinationEditable = false,
}: {
  receipt: ReturnReceipt;
  /** Có = phiếu nháp và có quyền sửa. */
  onRemove?: (lpn: string) => void;
  removing: boolean;
  byUnits?: boolean;
  /** Phiếu nháp + quyền sửa: chọn nơi nhập từng thùng (lô giao hoàn về khu xuất). */
  destinationEditable?: boolean;
}) {
  const progress = scanProgress(receipt);
  const draft = receipt.status === "DRAFT";
  // WF-05 (chốt 03/12/2026): lô giao hoàn về khu xuất — mỗi thùng về khu xuất hay vào khu cách ly kho chọn
  const perCarton = receipt.returnsToDispatchOrigin === true;
  const quarantineAreas = useQuarantineAreaCodes(
    receipt.warehouseId,
    perCarton && destinationEditable,
  );
  const columns: ColumnDef<ReturnReceiptCarton>[] = [
    {
      key: "lpn",
      header: D.lpn,
      className: "min-w-36",
      cell: (c) => <span className={CELL.sku}>{c.lpn}</span>,
    },
    {
      key: "sku",
      header: D.sku,
      className: "min-w-28",
      cell: (c) => <span className={CELL.sku}>{c.sku}</span>,
    },
    { key: "lot", header: D.lot, className: MONO, cell: (c) => c.lotNumber ?? EMPTY },
    {
      key: "quantity",
      header: D.quantity,
      align: "right",
      cell: (c) => <span className={CELL.number}>{formatNumber(c.quantity)}</span>,
    },
    {
      key: "count",
      header: D.countColumn,
      className: "min-w-40",
      cell: (c) => <CountCell carton={c} draft={draft} />,
    },
    { key: "condition", header: D.conditionColumn, cell: (c) => c.condition ?? EMPTY },
    ...(perCarton
      ? [
          {
            key: "destination",
            header: D.destinationColumn,
            className: "min-w-48",
            cell: (c: ReturnReceiptCarton) => (
              <CartonDestinationCell
                receiptId={receipt.id}
                carton={c}
                quarantineAreas={quarantineAreas}
                editable={draft && destinationEditable}
              />
            ),
          },
        ]
      : []),
    ...(onRemove
      ? [
          {
            key: "actions",
            header: D.remove,
            align: "right" as const,
            cell: (c: ReturnReceiptCarton) => (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={removing}
                aria-label={`${D.remove} ${c.lpn}`}
                onClick={() => onRemove(c.lpn)}
              >
                {D.remove}
              </Button>
            ),
          },
        ]
      : []),
  ];
  return (
    <>
      {/* Bảng tự có khung — mục `bare`, không bọc thêm card (backoffice-erp-ui B14) */}
      <DetailSection
        bare
        title={D.scanned}
        actions={
          <span className="text-ink-secondary text-[0.8125rem]">
            {byUnits
              ? R.recorded.count(progress.scanned)
              : D.progress(progress.scanned, progress.expected)}
          </span>
        }
      >
        <DataTable
          data={receipt.cartons}
          columns={columns}
          rowKey={(c) => c.lpn}
          stickyHeader
          emptyState={<p className="text-ink-tertiary text-[0.8125rem]">{D.noCartons}</p>}
        />
        {!byUnits && progress.missing.length > 0 && draft && (
          <p className="text-ink-tertiary mt-2 text-xs">{D.shortNote}</p>
        )}
        {!byUnits && progress.earlier > 0 && (
          <p className="text-ink-tertiary mt-2 text-xs">{R.earlier.note(progress.earlier)}</p>
        )}
      </DetailSection>
      {!byUnits && <ExpectedCartonsCard receipt={receipt} />}
    </>
  );
}
