import { receiptCreatableNow } from "../lifecycle";

import type { ReturnRequest, ReturnRow } from "../types";

/**
 * Yêu cầu chọn được làm nguồn: BE nói mở phiếu được (`receiptOpenable`, WF-05 Q-11 — kể cả hàng về muộn, nhiều phiếu một
 * yêu cầu) và chưa có phiếu nháp đang đếm (`receiptDraftOpen`, BE-23 — không mở phiếu thứ hai); BE cũ thì chỉ yêu cầu
 * chờ hàng về. Yêu cầu đang mở từ màn chi tiết đứng đầu nếu mở được.
 */
export function rmaSourceOptions(
  rows: readonly ReturnRow[],
  preselected: ReturnRequest | null,
): { value: string; label: string }[] {
  const option = (ret: Pick<ReturnRow, "id" | "rmaNumber" | "orderNumber">) => ({
    value: ret.id,
    label: `${ret.rmaNumber} · ${ret.orderNumber}`,
  });
  const options = rows.filter((row) => receiptCreatableNow(row)).map(option);
  if (
    preselected &&
    receiptCreatableNow(preselected) &&
    !options.some((o) => o.value === preselected.id)
  )
    options.unshift(option(preselected));
  return options;
}
