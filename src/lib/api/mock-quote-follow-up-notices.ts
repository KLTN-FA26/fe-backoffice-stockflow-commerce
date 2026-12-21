/**
 * Thông báo theo dõi báo giá (HOP-DONG-API-A §2) — CHỈ mock, CHỈ khi URL có `?mockDay=busy` (ngày bận trình diễn của
 * `mock-work-day.ts`). Seed mock không có báo giá SENT nào nên không suy ra được thông báo thật; ba dòng dưới là bản
 * trình diễn nhãn / icon / link (ASSUMPTION: không phải dữ liệu nghiệp vụ). Hình dạng, câu chữ, nhóm, mức và link chép
 * từ BE (`QuoteValidityNotificationListener`, `QuoteFollowUpService`).
 */
import { ADMIN_ROUTES } from "@/constants/routes";

import { mockQuotes } from "./mock-quote-store";
import { mockWorkDay } from "./mock-work-day";

import type { Notification } from "@/features/notification/types";

const HOUR = 3_600_000;

export function demoQuoteFollowUpNotices(now = Date.now()): Notification[] {
  const quote = mockWorkDay() === "busy" ? mockQuotes()[0] : undefined;
  if (!quote) return [];
  const number = quote.quoteNumber;
  const at = (hoursAgo: number) => new Date(now - hoursAgo * HOUR).toISOString();
  const base = {
    severity: "WARN" as const,
    link: ADMIN_ROUTES.quotes.detail(quote.id),
    sourceType: "QUOTE",
    sourceId: quote.id,
    read: false,
  };
  return [
    {
      ...base,
      id: "6f1d2c3b-0a00-4e00-8a00-000000000a01",
      category: "SALES_FOLLOW_UP",
      title: `Báo giá ${number} đã gửi 3 ngày, khách chưa trả lời`,
      body: `Báo giá ${number} gửi khách 3 ngày trước, khách chưa chấp nhận hay yêu cầu sửa. Nên gọi cho khách.`,
      dedupeKey: `quote-unanswered:${quote.id}:r${quote.revision}`,
      createdAt: at(1),
    },
    {
      ...base,
      id: "6f1d2c3b-0a00-4e00-8a00-000000000a02",
      category: "QUOTE",
      title: `Báo giá ${number} sắp hết hiệu lực, khách chưa trả lời`,
      body: `Báo giá ${number} sắp hết hiệu lực. Hệ thống đã nhắc khách. Nên gọi cho khách nếu còn theo đơn này.`,
      dedupeKey: `quote:${quote.id}:expiring:r${quote.revision}`,
      createdAt: at(2),
    },
    {
      ...base,
      id: "6f1d2c3b-0a00-4e00-8a00-000000000a03",
      category: "QUOTE",
      title: `Báo giá ${number} đã hết hiệu lực, khách chưa trả lời`,
      body: `Báo giá ${number} đã hết hiệu lực mà khách chưa trả lời. Nếu khách vẫn cần hàng, hãy lập báo giá mới.`,
      dedupeKey: `quote:${quote.id}:expired:r${quote.revision}`,
      createdAt: at(3),
    },
  ];
}
