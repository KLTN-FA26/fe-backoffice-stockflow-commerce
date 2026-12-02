/**
 * Trạm kiểm thùng — chỗ cắm cho nút "Lập kế hoạch xếp xe" (WF-04 #8).
 *
 * Lô giao chờ xuất mà chưa nằm trong kế hoạch xếp xe nào là việc kế tiếp của đơn. Biết lô nào "chưa vào kế hoạch" cần
 * danh sách ứng viên của `features/load-planning`; feature không import chéo nhau (feature-architecture.md) nên trạm chỉ
 * biết một khe `planLoadSlot` do chỗ ghép (`components/backoffice/CartonCheckStationWithLpnLabels`) truyền vào. Không có
 * khe thì trạm không hiện nút (vẫn còn nút sau khi hoàn tất, có điền sẵn).
 */

import type { ReactNode } from "react";

export interface PlanLoadSlotProps {
  warehouseId: string;
  /** Lô giao của phiên đang ở trạng thái chờ xuất. */
  shipments: readonly { shipmentId: string; code: string }[];
}

/** Khe render nút lập kế hoạch xếp xe cho các lô chờ xuất của phiên; chỗ ghép trả null nếu không có gì để hiện. */
export type PlanLoadSlot = (props: PlanLoadSlotProps) => ReactNode;
