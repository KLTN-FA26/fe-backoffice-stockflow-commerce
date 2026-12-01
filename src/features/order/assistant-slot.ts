/**
 * Order — chỗ cắm cho khối trợ lý "Vì sao đơn chưa chạy?" (kế hoạch v2 FE-4a; contract trợ lý §1.1). Trợ lý ở
 * `features/assistant`; feature không import chéo nhau (feature-architecture.md) nên màn đơn chỉ đưa ra một khe tuỳ chọn
 * và các dữ kiện của đơn — chỗ ghép (`components/backoffice/OrderDetailWithLoadEstimate`) vẽ khối. Không truyền khe → màn
 * đơn y như trước.
 */

import type { ReactNode } from "react";

export interface OrderAssistantSlotProps {
  orderId: string;
  /** Mã đơn (SO-…) — khoá của endpoint trợ lý. */
  orderNumber: string;
  /** Trạng thái hiển thị của đơn. */
  status: string;
}

export type OrderAssistantSlot = (props: OrderAssistantSlotProps) => ReactNode;
