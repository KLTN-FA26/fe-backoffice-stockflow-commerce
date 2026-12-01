/**
 * Order — chỗ cắm cho khối trợ lý "Vì sao đơn chưa chạy?" (kế hoạch v2 FE-4a; contract trợ lý §1.1). Trợ lý ở
 * `features/assistant`; feature không import chéo nhau (feature-architecture.md) nên màn đơn chỉ đưa ra một khe tuỳ chọn
 * và các dữ kiện của đơn — chỗ ghép (`components/backoffice/OrderDetailWithLoadEstimate`) vẽ khối. Không truyền khe → màn
 * đơn y như trước.
 */

import type { ReactNode } from "react";

export interface OrderAssistantSlotProps {
  /** Mã đơn (SO-…) — khoá của endpoint trợ lý. */
  orderNumber: string;
  /** Tiền tệ của đơn (`OrderResponse.currency`) — số tiền trong khối hiện theo tiền tệ này. */
  currency: string;
}

export type OrderAssistantSlot = (props: OrderAssistantSlotProps) => ReactNode;
