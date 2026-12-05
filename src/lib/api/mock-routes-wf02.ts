/**
 * Mock route WF-02 (plan WF02-FE-plan, BE origin/develop): báo giá theo thùng, hợp đồng của đơn, chat của Sale.
 * Dữ liệu lấy theo seed demo của BE (`src/main/resources/db/demo/V20261124000500__demo_chat.sql`,
 * `V20261124000600__demo_wf02.sql`, `V20261203000100__demo_wf02_ds02b_overdue_customer.sql`), không bịa.
 */
import { registerBusinessDocumentMockRoutes } from "./mock-routes-business-documents";
import { registerChatMockRoutes } from "./mock-routes-chat";
import { registerContractEsignMockRoutes } from "./mock-routes-contract-esign";
import { registerContractListMockRoutes } from "./mock-routes-contract-list";
import { registerContractMockRoutes } from "./mock-routes-contracts";
import { registerCustomerProjectsMockRoutes } from "./mock-routes-customer-projects";
import { registerLegalProfileMockRoutes } from "./mock-routes-legal-profile";
import { registerQuoteAmendmentMockRoutes } from "./mock-routes-quote-amendments";
import { registerQuoteFreightMockRoutes } from "./mock-routes-quote-freight";
import { registerQuoteWarehouseAvailabilityMockRoutes } from "./mock-routes-quote-warehouse-availability";
import { registerQuoteMockRoutes } from "./mock-routes-quotes";

export function registerWf02MockRoutes(): void {
  // Giấy tờ WF-05 (BE feat/business-documents): đăng ký ở đây vì nhóm này chạy trước module đơn / thanh toán / hoá đơn
  registerBusinessDocumentMockRoutes();
  registerQuoteMockRoutes();
  // Sổ địa chỉ giao của khách (HOP-DONG-API shipping-fee §3.3; không còn ước tính ngân sách vận chuyển).
  registerQuoteFreightMockRoutes();
  // Gợi ý kho trên form báo giá (quyết định chủ dự án 2026-12-06).
  registerQuoteWarehouseAvailabilityMockRoutes();
  registerContractMockRoutes();
  registerContractEsignMockRoutes();
  registerContractListMockRoutes();
  // Gộp vào báo giá + báo giá bổ sung (flow audit 2026-12-03 §4, §6): bọc lại route báo giá / gửi hợp đồng ở trên.
  registerQuoteAmendmentMockRoutes();
  registerLegalProfileMockRoutes();
  registerChatMockRoutes();
  registerCustomerProjectsMockRoutes();
}
