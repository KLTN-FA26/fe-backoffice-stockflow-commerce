import { cn } from "cn";

import { DELIVERY_FAILURE_CASE_LABELS, DELIVERY_SCHEDULE_LABELS as L } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { DOC_CELL, DOC_GROUP_CLASS } from "@/components/shared/DocumentTable";

import { BatchCartons, BatchDeadline } from "./DeliveryBatchCells";
import { DeliveryBatchPayment } from "./DeliveryBatchPayment";
import { DeliveryBatchStateBadge } from "./DeliveryBatchStateBadge";
import { WindowChangeHistory } from "./WindowChangeHistory";

import type { ReactNode } from "react";
import type { DeliveryBatch } from "../../delivery-batch-api";
import type { ScheduleColumnsShown } from "./delivery-schedule-columns";

/**
 * Một đợt giao (docs 17 §4.5, §5.5) trên một hàng của lịch giao: trạng thái do hệ thống tính (kèm lệnh xuất kho, liên kết
 * tới chuyến xe / lô giao), hạn giao HIỆU LỰC (kèm hạn theo hợp đồng khi đã dời, cờ trễ), thùng theo SKU, "Thanh toán của
 * đợt" (HOP-DONG-API-2 §C6 BS1, chỉ khi BE gửi `payment`) với việc cho giao trước ngay dưới, và nút dời hạn ở cuối hàng.
 * Lịch sử dời của đợt đứng ngay dưới hàng của nó.
 */
export function DeliveryBatchRow({
  batch,
  shows,
  riders = [],
  grantAction,
  moveAction,
  flow,
}: {
  batch: DeliveryBatch;
  shows: ScheduleColumnsShown;
  /** Phiếu nhập hàng hoàn của các ca giao kèm đợt này (D58, §2.E mục 5). */
  riders?: readonly string[];
  /** Cho giao trước / huỷ cho phép (K5): câu trả lời cho "Đang chặn bàn giao" nên đứng cùng ô. */
  grantAction: ReactNode;
  /** Nút dời hạn giao, hoặc chữ nói đợt này không dời được nữa. */
  moveAction: ReactNode;
  /** Liên kết của đợt (chuyến xe / lô giao / kế hoạch); vắng = không có đích. */
  flow?: ReactNode;
}) {
  const columnCount = 3 + Number(shows.payment) + Number(shows.move);
  return (
    <tbody className={DOC_GROUP_CLASS}>
      <tr>
        <th scope="row" className={cn(DOC_CELL.td, "text-left font-normal")}>
          <span className="text-ink-primary block font-semibold">{L.batch(batch.seq)}</span>
          <span className="mt-1 block">
            <DeliveryBatchStateBadge state={batch.state} />
          </span>
          <span className={DOC_CELL.sub}>
            {batch.releasedAt ? L.released(formatDateTime(batch.releasedAt)) : L.notReleased}
          </span>
          {riders.length > 0 && (
            <span className={DOC_CELL.sub}>
              {DELIVERY_FAILURE_CASE_LABELS.riders(riders.join(", "))}
            </span>
          )}
          {flow}
        </th>
        <td className={cn(DOC_CELL.td, "tabular-nums")}>
          <BatchDeadline batch={batch} />
        </td>
        <td className={DOC_CELL.td}>
          <BatchCartons lines={batch.lines} />
        </td>
        {shows.payment && (
          <td className={DOC_CELL.td}>
            {batch.payment && <DeliveryBatchPayment batch={batch} payment={batch.payment} />}
            <div className="mt-2 flex flex-wrap items-center gap-2 empty:hidden">{grantAction}</div>
          </td>
        )}
        {shows.move && (
          <td className={cn(DOC_CELL.td, "text-ink-tertiary text-right text-xs")}>{moveAction}</td>
        )}
      </tr>
      {batch.windowChanges.length > 0 && (
        <tr>
          <td colSpan={columnCount} className="px-4 pb-3">
            <WindowChangeHistory changes={batch.windowChanges} />
          </td>
        </tr>
      )}
    </tbody>
  );
}
