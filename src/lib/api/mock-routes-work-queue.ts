/**
 * Hàng chờ của trang "Việc của bạn" (HOP-DONG-API-1 §E2) mà mock chưa dựng dữ liệu — trả rỗng đúng hình dạng BE thay vì
 * 404, để thẻ hiện "0" như danh sách (rỗng) mà nó mở, không hiện lỗi. Chỉ dùng khi USE_MOCK=true.
 *
 * Đăng ký TRƯỚC module đơn: `/orders/contract-credit-reviews` và `/orders/delivery-failures/count` là segment tĩnh, sẽ bị
 * `/orders/:id/...` nuốt nếu đăng ký sau. Ngày bận / ngày trống để trình diễn bố cục: xem `mock-work-day.ts`.
 */
import { WORK_QUEUE_API as API } from "@/constants/dashboard";

import { paginatePage, registerMockRoute } from "./mock-adapter";
import { ok } from "./mock-route-utils";
import { registerContractCreditMockRoutes } from "./mock-routes-contract-credit";
import { registerOrderFlowMockRoutes } from "./mock-routes-order-flow";
import { registerProjectQuoteRequestMockRoutes } from "./mock-routes-project-quote-requests";
import { registerSalesWorkHomeMockRoutes } from "./mock-routes-sales-work-home";

import type { AxiosRequestConfig } from "axios";

function emptyPage(config: AxiosRequestConfig) {
  const params = new URLSearchParams(config.url?.split("?")[1] ?? "");
  const page = Math.max(0, Number(params.get("page")) || 0);
  const size = Math.max(1, Number(params.get("size")) || 20);
  return ok(paginatePage([], page, size));
}

export function registerWorkQueueMockRoutes(): void {
  // Yêu cầu báo giá theo dự án (docs 12 §4.8, flow audit 2026-12-03 §3): vài yêu cầu seed của hai khách WF-02
  registerProjectQuoteRequestMockRoutes();
  // Mock chưa có hợp đồng chờ kế toán duyệt tín dụng (15 §4.3)
  registerContractCreditMockRoutes();
  // Cùng nguồn với danh sách ca giao thất bại của mock (luôn rỗng — `mock-routes-order-delivery-failures`)
  registerMockRoute("GET", API.deliveryFailureCount, () => ok({ count: 0 }));
  // Mock chưa có lượt duyệt thiết kế theo dự án (docs 12 §4.10) — hàng chờ của Sale và của Điều phối sản xuất
  registerMockRoute("GET", API.designSalesReviews, emptyPage);
  registerMockRoute("GET", API.designReviewRounds, emptyPage);
  // Soát luồng L5/L7: đợt thiếu hàng (Điều phối) và đợt chờ xuất kho (Quản lý kho) — dữ liệu thật của mock đơn
  registerOrderFlowMockRoutes();
  // HOP-DONG-API-A §3: thời gian chờ của hàng việc Sale + yêu cầu xin giá đang chờ bên trong
  registerSalesWorkHomeMockRoutes();
}
