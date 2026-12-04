/**
 * Seed "đi lại" của mock trên trình duyệt (vòng kiểm 3, mục "Chưa kiểm được trong mock"): những ca chỉ dựng được bằng
 * cả chuỗi lệnh — không đặt trong seed của store, vì test của store đếm và ký đúng các đơn seed này.
 *
 * - Báo giá bổ sung QT-20261120-9001-BS1 đang mở trên đơn SO-20261120-900001 (hợp đồng đã gửi khách, chưa ký): đơn hiện
 *   "đang có báo giá bổ sung", việc ký hợp đồng bị chặn tới khi bổ sung xong. Báo giá gốc được gắn dự án "Ly logo xanh
 *   2026" — seed BE cũ không có dự án, nhưng báo giá bổ sung chỉ mở được trên báo giá dự án (QUOTE_LEGACY_NO_MERGE).
 *
 * - Yêu cầu gộp đang chờ (vòng kiểm 3): khách xin gộp yêu cầu chi nhánh của dự án "Ly logo xanh 2026" vào báo giá
 *   QT-20261120-9001 (thẻ của nó trong hội thoại dự án, `mock-chat-seed-projects`); gộp thì vào QT-20261120-9001-BS1.
 *
 * Gọi một lần từ `AppProviders` sau `activateMockAdapter()`; gọi lại không đổi gì (requestId cố định).
 */

import { PROJECT_MERGE_ASK } from "./mock-chat-seed-projects";
import { addMockMergeAsk, findMergeAsk } from "./mock-quote-amendment-store";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { openMockSupplement } from "./mock-quote-supplement";
import { mockQuotes } from "./mock-quote-store";

const SUPPLEMENT_BASE_NUMBER = "QT-20261120-9001";
const SUPPLEMENT_REQUEST_ID = "5e8f1a2b-3c4d-4e5f-8a9b-0c1d2e3f4b01";

export function seedDemoWalkthrough(): void {
  const base = mockQuotes().find((quote) => quote.quoteNumber === SUPPLEMENT_BASE_NUMBER);
  if (!base) return;
  base.projectId ??= MOCK_PROJECT_XANH;
  try {
    openMockSupplement(base.id, { requestId: SUPPLEMENT_REQUEST_ID });
  } catch {
    // The order moved on (a supplement is refused once the contract is signed): nothing to seed
  }
  if (!findMergeAsk(PROJECT_MERGE_ASK.requestId))
    addMockMergeAsk({
      requestId: PROJECT_MERGE_ASK.requestId,
      quoteId: base.id,
      requestedAt: new Date(Date.now() - 38 * 60_000).toISOString(),
      lines: PROJECT_MERGE_ASK.lines.map((line) => ({ ...line })),
    });
}
