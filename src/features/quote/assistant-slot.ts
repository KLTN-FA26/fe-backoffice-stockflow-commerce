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

/**
 * The customer history card beside the price review (survey C6, flow step 7): the quote's customer and its lines' SKUs.
 * The composing page fills it from `features/customer-history`; the card gates itself on `sales-customer-history:READ`.
 */
export type QuoteCustomerHistorySlot = (props: {
  customerId: string;
  skus: readonly string[];
}) => ReactNode;

export interface QuoteDetailProps {
  id: string;
  /** Khe "Soát giá (trợ lý)" (kế hoạch v2 FE-4a); không truyền → màn như cũ. */
  assistantSlot?: QuoteAssistantSlot;
  /** The customer history beside the price review; nothing without it. */
  customerHistorySlot?: QuoteCustomerHistorySlot;
}
