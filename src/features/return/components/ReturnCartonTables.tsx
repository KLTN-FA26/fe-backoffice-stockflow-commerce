"use client";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIVING_LABELS } from "@/constants/labels-return-receiving";
import { Card } from "@/components/shared/Card";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { Button } from "@/components/ui/button";

import { cartonOpened } from "../lifecycle";
import { scanProgress } from "../selectors";

import { EMPTY, MONO } from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReturnReceipt, ReturnReceiptCarton } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;
const R = RETURN_RECEIVING_LABELS;

/**
 * WF-05 TH-4 / Q-18: thùng mở (đếm ít hơn nhãn) hiện "Đã mở · đếm 7/10" và không nhập tồn — phiếu NHÁP: "Sẽ không nhập
 * tồn"; đã xác nhận: "Không nhập tồn — huỷ". BE gửi `stockEntered` cả trên phiếu nháp (audit r2 L16: trước đây nháp đã
 * đọc là "huỷ"), nên nháp quyết theo `draft` trước. Q-4 (audit r2 returns H1): thùng nguyên của yêu cầu không hoàn tiền là
 * hàng giữ hộ khách (`heldForCustomer`), không phải tồn kho. Thiếu dữ liệu = nguyên thùng.
 */
function CountCell({ carton, draft }: { carton: ReturnReceiptCarton; draft: boolean }) {
  if (!cartonOpened(carton) && (draft || carton.stockEntered !== false))
    return carton.heldForCustomer && !draft ? (
      <span className="text-warning">{D.heldForCustomer}</span>
    ) : (
      <span className="text-ink-tertiary">{D.sealed}</span>
    );
  const stock = draft ? D.willNotStock : carton.stockEntered === false ? D.notStocked : null;
  return (
    <span className="text-warning tabular-nums">
      {D.openedState(carton.countedQuantity ?? 0, carton.quantity)}
      {stock && <span className="block text-xs">{stock}</span>}
    </span>
  );
}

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
}: {
  receipt: ReturnReceipt;
  /** Có = phiếu nháp và có quyền sửa. */
  onRemove?: (lpn: string) => void;
  removing: boolean;
  byUnits?: boolean;
}) {
  const progress = scanProgress(receipt);
  const draft = receipt.status === "DRAFT";
  const columns: ColumnDef<ReturnReceiptCarton>[] = [
    { key: "lpn", header: D.lpn, className: `min-w-36 ${MONO}`, cell: (c) => c.lpn },
    { key: "sku", header: D.sku, className: `min-w-28 ${MONO}`, cell: (c) => c.sku },
    { key: "lot", header: D.lot, className: MONO, cell: (c) => c.lotNumber ?? EMPTY },
    {
      key: "quantity",
      header: D.quantity,
      align: "right",
      className: MONO,
      cell: (c) => c.quantity,
    },
    {
      key: "count",
      header: D.countColumn,
      className: "min-w-40",
      cell: (c) => <CountCell carton={c} draft={draft} />,
    },
    { key: "condition", header: D.conditionColumn, cell: (c) => c.condition ?? EMPTY },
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
      {!byUnits && receipt.expectedCartons.length > 0 && (
        <Card className="space-y-3">
          <h2 className="text-ink-primary text-sm font-semibold">{D.expected}</h2>
          <ul className="divide-y divide-[var(--table-line)] text-[0.8125rem]">
            {receipt.expectedCartons.map((carton) => (
              <li
                key={carton.lpn}
                className="flex flex-wrap items-center justify-between gap-2 py-1.5"
              >
                <span className={MONO}>{carton.lpn}</span>
                <span className={MONO}>
                  {carton.sku} × {carton.quantity}
                </span>
                <span className={carton.scanned ? "text-positive" : "text-ink-tertiary"}>
                  {carton.scanned
                    ? D.scannedState
                    : carton.receivedEarlier
                      ? R.earlier.state
                      : D.notScanned}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
