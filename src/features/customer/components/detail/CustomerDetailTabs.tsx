"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_HISTORY_PERMISSIONS,
  CUSTOMER_LEGAL_PROFILE_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  ORDER_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { CUSTOMER_RELATED_LABELS } from "@/constants/labels-customer-related";
import { CUSTOMER_HISTORY_LABELS } from "@/constants/labels-customer-history";
import { CUSTOMER_CREDIT_LABELS } from "@/constants/labels-payment-credit";
import { SALES_OWNER_LABELS } from "@/constants/labels-sales-owner";
import { PAYMENT_SCHEDULE_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants/permissions";
import { SALES_OWNER_PERMISSIONS } from "@/constants/sales-owner";
import { useSalesOwnerDetail } from "@/lib/references/sales-owner";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";
import { canResendInvitation, canViewInvitation } from "@/features/customer/lifecycle";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { CreditProfileCard } from "./CreditProfileCard";
import { CustomerOrdersTab, CustomerQuotesTab } from "./CustomerDocumentsTab";
import { ContactsSection } from "./ContactsSection";
import { CustomerProjectsTab } from "./CustomerProjectsTab";
import { CUSTOMER_DOCUMENTS_COPY } from "./documents-copy";
import { InvitationCard } from "./InvitationCard";
import { LegalProfileCard } from "./LegalProfileCard";
import { PAYMENT_SCHEDULE_COPY } from "./payment-schedule-copy";
import { PaymentScheduleCard } from "./PaymentScheduleCard";
import { SalesOwnerHistoryTab } from "./SalesOwnerHistoryTab";
import { StatusHistoryCard } from "./StatusHistoryCard";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Customer } from "@/features/customer/types";

const TABS = [
  "profile",
  "payment-schedule",
  // HOP-DONG-API-B §B5: chứng từ theo luồng bán — dự án → yêu cầu báo giá → yêu cầu xin giá → báo giá → hợp đồng → đơn
  "projects",
  "quote-requests",
  "pricing-requests",
  "quotes",
  "contracts",
  "orders",
  "sales-history",
  "credits",
  "portal",
  "history",
  "owners",
] as const;
type TabKey = (typeof TABS)[number];
const MORE_TABS: readonly TabKey[] = ["credits", "portal", "history", "owners"];
type Slot = (customerId: string) => ReactNode;
export interface CustomerRelatedSlots {
  quoteRequests?: Slot;
  pricingRequests?: Slot;
  contracts?: Slot;
}
const LABEL: Record<TabKey, string> = {
  // Pháp lý và công nợ ít dữ liệu, cùng là hồ sơ thương mại → chung một tab (mặc định, để link "sửa pháp lý / công nợ"
  // từ trang khác mở đúng chỗ)
  profile: "Pháp lý & công nợ",
  "payment-schedule": PAYMENT_SCHEDULE_COPY.tab,
  projects: CUSTOMER_RELATED_LABELS.projects.tab,
  "quote-requests": CUSTOMER_RELATED_LABELS.quoteRequests.tab,
  "pricing-requests": CUSTOMER_RELATED_LABELS.pricingRequests.tab,
  quotes: CUSTOMER_DOCUMENTS_COPY.quotes.tab,
  contracts: CUSTOMER_RELATED_LABELS.contracts.tab,
  orders: CUSTOMER_DOCUMENTS_COPY.orders.tab,
  "sales-history": CUSTOMER_HISTORY_LABELS.tab,
  credits: CUSTOMER_CREDIT_LABELS.tab,
  portal: "Lời mời portal",
  history: "Lịch sử trạng thái",
  owners: SALES_OWNER_LABELS.history.tab,
};

/**
 * Nhóm của khách gom thành tab dưới bảng SKU riêng (backoffice-erp-ui B12) — tab đang chọn trên URL `?tab=`: pháp lý &
 * công nợ, báo giá và đơn của khách (bảng, link sang từng chứng từ), lời mời portal, lịch sử trạng thái. Tab không có
 * quyền xem thì ẩn.
 */
export function CustomerDetailTabs({
  customer,
  can,
  creditsSlot,
  salesHistorySlot,
  relatedSlots = {},
}: {
  customer: Customer;
  can: (permission: PermissionCode) => boolean;
  /** P8 (docs 15 §5.6): khoản trừ của khách — do chỗ ghép truyền vào (feature không import chéo `features/payment`). */
  creditsSlot?: (customerId: string) => ReactNode;
  /** B3.2: lịch sử bán của khách (`features/customer-history`) — do chỗ ghép truyền vào, như `creditsSlot`. */
  salesHistorySlot?: (customerId: string) => ReactNode;
  /**
   * HOP-DONG-API-B §B5: bảng của feature khác lọc theo khách (yêu cầu báo giá, yêu cầu xin giá, hợp đồng) — do chỗ ghép
   * truyền vào, như `creditsSlot` (feature không import chéo).
   */
  relatedSlots?: CustomerRelatedSlots;
}) {
  // Tab không có quyền xem thì ẩn (B12). Báo giá / đơn của khách: BE `GET /quotes`, `GET /orders` lọc `customerId`.
  // Lịch sử phụ trách: cần `customer-sales-owners:READ`; BE chưa có endpoint (`null`) → ẩn tab.
  const canReadOwner = can(SALES_OWNER_PERMISSIONS.read);
  const owner = useSalesOwnerDetail(customer.customerId, canReadOwner);
  // Dự án và hai loại yêu cầu: BE chỉ trả cho người được làm với khách (BR-S12) — khách của Sale khác thì 404 hoặc danh
  // sách rỗng, nên ẩn tab thay vì báo lỗi hay "chưa có yêu cầu".
  const { mayAct } = useSalesOwnerAccess(customer.customerId);
  const visible: Record<TabKey, boolean> = {
    profile: true,
    // HOP-DONG-API-1 §E4: lịch thanh toán mặc định — `customer-payment-schedules:READ` (UI-only, BE kiểm lại)
    "payment-schedule": can(PAYMENT_SCHEDULE_PERMISSIONS.read),
    // B5: mỗi tab cần quyền đọc của chính danh sách đó (UI-only, BE kiểm lại và giữ phạm vi dữ liệu của nó)
    projects: mayAct && can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read),
    "quote-requests":
      mayAct && !!relatedSlots.quoteRequests && can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read),
    "pricing-requests":
      mayAct && !!relatedSlots.pricingRequests && can(PRICING_REQUEST_PERMISSIONS.read),
    quotes: can(QUOTE_PERMISSIONS.read),
    contracts: !!relatedSlots.contracts && can(SALES_CONTRACT_PERMISSIONS.read),
    orders: can(ORDER_PERMISSIONS.read),
    // B3.2: `sales-customer-history:READ` (Sale khách mình, QLKD, Kế toán, Admin; V20270420002410). UI-only, BE kiểm lại.
    "sales-history": !!salesHistorySlot && can(CUSTOMER_HISTORY_PERMISSIONS.read),
    // P8: đọc khoản trừ = `payment-refunds:READ` (Kế toán, Sale, QLKD — hợp đồng API P8 §I). UI-only, BE kiểm lại.
    credits: !!creditsSlot && can(PAYMENT_REFUND_PERMISSIONS.read),
    portal: canViewInvitation(can),
    history: true,
    owners: canReadOwner && owner.data != null,
  };
  const tabs = TABS.filter((key) => visible[key]);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS));
  // Link sửa pháp lý / công nợ (`?legalProfile=edit`, `?creditProfile=edit`) cần thẻ đó đang dựng → tab hồ sơ
  const [legalEdit] = useQueryState("legalProfile", parseAsString);
  const [creditEdit] = useQueryState("creditProfile", parseAsString);
  // Khách chờ kích hoạt: việc tiếp theo là lời mời portal → mở tab đó trước
  const fallback: TabKey =
    customer.status === "PENDING_ACTIVATION" && !legalEdit && !creditEdit && tabs.includes("portal")
      ? "portal"
      : "profile";
  const current: TabKey = tab && tabs.includes(tab) ? tab : fallback;
  return (
    <>
      <PageTabs
        tabs={tabs.map((value) => ({ value, label: LABEL[value] }))}
        value={current}
        onChange={(next) => void setTab(next === fallback ? null : next)}
        idPrefix="customer-detail"
        ariaLabel="Thông tin khách hàng"
        // 13 tab không vừa 1440 px: khoản trừ, lời mời và hai lịch sử ít mở → nút "Thêm"
        more={MORE_TABS}
      />
      <PageTabPanel idPrefix="customer-detail" value={current}>
        {current === "profile" && (
          <div className="space-y-5">
            {/* B2: người liên hệ — đọc `customer-customers:READ`, ghi `customer-customers:UPDATE` (UI-only, BE kiểm lại) */}
            <ContactsSection
              customerId={customer.customerId}
              canRead={can(CUSTOMER_PERMISSIONS.read)}
              canUpdate={can(CUSTOMER_PERMISSIONS.update)}
            />
            {/* Sửa hồ sơ pháp lý: `customer-legal-profiles:UPDATE` — Kế toán không còn mã này (QUYET-DINH F1), vẫn đọc được */}
            <LegalProfileCard
              customerId={customer.customerId}
              customer={customer}
              canRead={can(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.read)}
              canUpdate={can(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.update)}
            />
            <CreditProfileCard
              customerId={customer.customerId}
              canRead={can(CREDIT_PROFILE_PERMISSIONS.read)}
              canApprove={can(CREDIT_PROFILE_PERMISSIONS.approve)}
            />
          </div>
        )}
        {current === "payment-schedule" && <PaymentScheduleCard customerId={customer.customerId} />}
        {current === "projects" && <CustomerProjectsTab customerId={customer.customerId} />}
        {current === "quote-requests" && relatedSlots.quoteRequests?.(customer.customerId)}
        {current === "pricing-requests" && relatedSlots.pricingRequests?.(customer.customerId)}
        {current === "quotes" && <CustomerQuotesTab customerId={customer.customerId} />}
        {current === "contracts" && relatedSlots.contracts?.(customer.customerId)}
        {current === "orders" && <CustomerOrdersTab customerId={customer.customerId} />}
        {current === "sales-history" && salesHistorySlot?.(customer.customerId)}
        {current === "credits" && creditsSlot?.(customer.customerId)}
        {current === "portal" && (
          <InvitationCard
            customerId={customer.customerId}
            canRead={canViewInvitation(can)}
            canResend={canResendInvitation(customer.status, can)}
          />
        )}
        {current === "history" && <StatusHistoryCard customerId={customer.customerId} />}
        {current === "owners" && <SalesOwnerHistoryTab customerId={customer.customerId} />}
      </PageTabPanel>
    </>
  );
}
