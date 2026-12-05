"use client";

import { DASHBOARD_LABELS } from "@/constants/dashboard";

import { AssistantWorkQueue } from "@/features/assistant/slots";
import { useStaffChatBadge } from "@/features/chat";
import { HomeWork, useHomeView } from "@/features/dashboard";
import { FinanceHomeBlocks, SalesSection } from "@/features/reporting";
import { WarehouseFloor } from "@/features/warehouse-floor";

import { useWorkProfile } from "@/components/backoffice/work-profiles";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminDashboardPage() {
  // Vòng kiểm 3 (S4): trang chủ chỉ có khối đọc API thật, theo quyền. Các widget mẫu kho cũ (cảnh báo lấy / đóng gói /
  // di chuyển, chuyển kho, QC, hoạt động vận đơn giao lẻ, hiệu suất kho kiểu honeycombing) là tính năng đã bỏ ở BE — đã gỡ.
  // Số tin chat chưa đọc từ badge dùng chung của sidebar (cùng query) — truyền xuống, feature dashboard không import chat
  const unreadChats = useStaffChatBadge();
  // Hồ sơ công việc chọn theo quyền đặc trưng (§E1/§E2); `undefined` khi quyền chưa tải
  const { profile, matching } = useWorkProfile();
  const view = useHomeView(profile, matching);
  const { home } = view;
  // Tổng quan sàn kho (#364) — của hồ sơ Kho (khớp đúng hồ sơ đó), không phải của mọi ai giữ quyền xem sàn kho:
  // quản trị giữ mọi quyền nên khớp nhiều hồ sơ → trang chủ đầy đủ. Dưới khối việc như các khối có sẵn khác.
  const isWarehouse = profile === "warehouse";
  // Kết quả kinh doanh (Doanh số): chỉ trang của quản lý kinh doanh. Kế toán đã chuyển khối này sang Tổng quan tài chính
  // (duyệt 05/12/2026); trang chủ Kế toán có phần tiền của nó (`FinanceHomeBlocks`). Không phải việc của kho / sản xuất.
  const showSales = home === "sales-lead";
  return (
    // Giao diện kiểu Vercel: không tiêu đề trang hiển thị — breadcrumb là tên trang
    <div className="surface-soft">
      <h1 className="sr-only">{DASHBOARD_LABELS.title}</h1>
      {home === undefined ? (
        <Skeleton className="mb-4 h-40 rounded-[var(--card-radius)]" aria-busy="true" />
      ) : (
        <HomeWork
          view={{ ...view, home }}
          unreadChats={unreadChats}
          withOperationalKpis={!isWarehouse}
          aboveCards={home === "finance" ? <FinanceHomeBlocks /> : undefined}
        />
      )}
      {showSales && <SalesSection />}
      {isWarehouse && (
        <div className="mb-6">
          <WarehouseFloor />
        </div>
      )}
      {/* Kế hoạch v2 FE-1: việc cần xử lý của trợ lý, sau mọi khối cũ — tự ẩn khi cờ ASSISTANT_UI tắt / thiếu quyền */}
      <AssistantWorkQueue />
    </div>
  );
}
