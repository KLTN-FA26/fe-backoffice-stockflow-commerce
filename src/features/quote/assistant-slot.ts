/**
 * Quote — chỗ cắm cho khối "Soát giá (trợ lý)" (kế hoạch v2 FE-4a; contract trợ lý §1.4). Feature không import chéo
 * nhau nên màn báo giá chỉ đưa ra một khe tuỳ chọn, đặt dưới phần kiểm giá cũ; chỗ ghép
 * (`components/backoffice/QuoteDetailWithAssistant`) vẽ khối. Không truyền khe → màn báo giá y như trước.
 */

import type { ReactNode } from "react";

export interface QuoteAssistantSlotProps {
  /** id báo giá của BE (khoá endpoint, không hiện lên UI). */
  quoteId: string;
  quoteNumber: string;
  /** Trạng thái báo giá của BE (DRAFT, SENT…). */
  status: string;
}

export type QuoteAssistantSlot = (props: QuoteAssistantSlotProps) => ReactNode;

export interface QuoteDetailProps {
  id: string;
  /** Khe "Soát giá (trợ lý)" (kế hoạch v2 FE-4a); không truyền → màn như cũ. */
  assistantSlot?: QuoteAssistantSlot;
}
