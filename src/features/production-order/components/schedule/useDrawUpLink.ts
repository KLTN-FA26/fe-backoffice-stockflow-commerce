import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import { ADMIN_ROUTES } from "@/constants";
import { isDrawableBatch } from "@/features/production-order/schedule-selectors";

import type { ShortDeliveryBatch } from "@/features/production-order/schedule-schemas";
import type { ProductionOrder } from "@/features/production-order/types";
import type { BatchQueue, DrawnOrder } from "../draw-up/panel-parts";

const sameBatch = (a: ShortDeliveryBatch, b: ShortDeliveryBatch) =>
  a.deliveryBatchId === b.deliveryBatchId;

/**
 * Panel "Lập đơn sản xuất" của lịch: mở khi người dùng bấm ở một dòng, hoặc từ link của đơn bán
 * (`?drawOrder=<đơn>&drawBatch=<đợt>`) — đúng một đợt còn thiếu khớp thì mở thẳng, rồi bỏ tham số khỏi URL khi đóng.
 * Không khớp đợt nào / nhiều đợt mà không chỉ rõ đợt: để nguyên danh sách, bỏ tham số (không đoán).
 *
 * Hàng đợi: `visible` là danh sách đợt đang hiện (đã lọc / sắp) — panel chuyển đợt trước / sau theo đúng thứ tự đó. Lập
 * xong một đợt → sang đợt kế tiếp (hoặc đợt trước nếu là đợt cuối) và báo đơn nháp vừa lập; hết đợt → mở đơn nháp. Đợt còn
 * thiếu (kho nhiều xưởng, mới giao một phần) → ở lại đợt đó.
 */
export function useDrawUpLink(
  shortBatches: readonly ShortDeliveryBatch[] | undefined,
  canDrawUp: boolean,
  visible: readonly ShortDeliveryBatch[],
) {
  const router = useRouter();
  const [picked, setPicked] = useState<ShortDeliveryBatch | null>(null);
  const [lastDrawn, setLastDrawn] = useState<DrawnOrder | null>(null);
  const [link, setLink] = useQueryStates({ drawOrder: parseAsString, drawBatch: parseAsInteger });
  const matches =
    shortBatches && link.drawOrder
      ? shortBatches.filter(
          (item) =>
            isDrawableBatch(item) &&
            item.salesOrderId === link.drawOrder &&
            (link.drawBatch === null || item.seq === link.drawBatch),
        )
      : [];
  const linked = matches.length === 1 ? (matches[0] ?? null) : null;
  const unmatched = !!shortBatches && !!link.drawOrder && !linked;
  useEffect(() => {
    if (unmatched) void setLink({ drawOrder: null, drawBatch: null });
  }, [unmatched, setLink]);

  // Lịch tải lại thì lấy số thiếu mới của đợt đang mở; đợt đã rời danh sách thì giữ bản đang xem
  const fresh = picked && shortBatches?.find((item) => sameBatch(item, picked));
  const open = fresh ?? picked ?? (canDrawUp ? linked : null);
  const index = open ? visible.findIndex((item) => sameBatch(item, open)) : -1;
  const go = (target: ShortDeliveryBatch | undefined) =>
    target
      ? () => {
          setLastDrawn(null);
          setPicked(target);
        }
      : undefined;
  const close = () => {
    setPicked(null);
    setLastDrawn(null);
    if (link.drawOrder) void setLink({ drawOrder: null, drawBatch: null });
  };
  const queue: BatchQueue | undefined =
    index < 0
      ? undefined
      : {
          position: index + 1,
          total: visible.length,
          onPrev: go(visible[index - 1]),
          onNext: go(visible[index + 1]),
        };

  const onDrawn = (created: ProductionOrder, stillShort: boolean) => {
    if (stillShort) {
      setPicked(open);
      setLastDrawn({ id: created.id, code: created.code, stillShort });
      return;
    }
    // Đợt vừa lập sẽ rời danh sách khi lịch tải lại — chọn đợt kế tiếp ngay từ danh sách hiện tại
    const next = index < 0 ? undefined : (visible[index + 1] ?? visible[index - 1]);
    if (!next) {
      close();
      router.push(ADMIN_ROUTES.productionOrders.detail(created.id));
      return;
    }
    setPicked(next);
    setLastDrawn({ id: created.id, code: created.code, stillShort });
  };

  return {
    open,
    pick: (batch: ShortDeliveryBatch) => {
      setLastDrawn(null);
      setPicked(batch);
    },
    close,
    /** Props của `BatchDetailPanel` ngoài `batch`. */
    panel: { queue, lastDrawn, onClose: close, onDrawn },
  };
}
