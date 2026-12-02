"use client";

import { DASHBOARD_LABELS } from "@/constants/dashboard";

import { AssistantWorkQueue } from "@/features/assistant/slots";
import { useStaffChatBadge } from "@/features/chat";
import { DashboardKpis, MockDashboardPanels, RoleKpis, WorkQueues } from "@/features/dashboard";
import { SalesSection } from "@/features/reporting";
import { WarehouseFloor } from "@/features/warehouse-floor";

import { useWorkProfile } from "@/components/backoffice/work-profiles";
import { Skeleton } from "@/components/ui/skeleton";

import { useIsMock } from "@/providers/app-providers";

export default function AdminDashboardPage() {
  // Widget không có API BE chỉ có dữ liệu mẫu → không hiện khi nối BE thật; KPI đọc API thật.
  const isMock = useIsMock();
  // Số tin chat chưa đọc từ badge dùng chung của sidebar (cùng query) — truyền xuống, feature dashboard không import chat
  const unreadChats = useStaffChatBadge();
  // Hồ sơ công việc chọn theo quyền đặc trưng (§E1/§E2); `undefined` khi quyền chưa tải
  const { profile } = useWorkProfile();
  // Tổng quan sàn kho (#364) — trang chủ của hồ sơ Kho (khớp đúng hồ sơ đó), không phải của mọi ai giữ quyền xem sàn kho:
  // quản trị giữ mọi quyền nên khớp nhiều hồ sơ → trang chủ đầy đủ
  const isWarehouse = profile === "warehouse";
  return (
    // Giao diện kiểu Vercel: không tiêu đề hiển thị — breadcrumb là tên trang
    <div className="surface-soft">
      <h1 className="sr-only">{DASHBOARD_LABELS.title}</h1>
      {isWarehouse && (
        <div className="mb-6">
          <WarehouseFloor />
        </div>
      )}
      {profile === undefined ? (
        <Skeleton className="mb-6 h-40 rounded-[var(--card-radius)]" aria-busy="true" />
      ) : profile === "all" || isWarehouse ? (
        <>
          {/* L-12: việc của vai trò trước số liệu vận hành chung */}
          <RoleKpis unreadChats={unreadChats} />
          {!isWarehouse && <DashboardKpis />}
          <SalesSection />
        </>
      ) : (
        <>
          <WorkQueues profile={profile} />
          {/* Kết quả kinh doanh cho quản lý kinh doanh và kế toán (KE-HOACH §3.3, §4.3) */}
          {profile !== "sales" && <SalesSection />}
        </>
      )}
      {/* Kế hoạch v2 FE-1: việc cần xử lý của trợ lý, sau mọi khối cũ — tự ẩn khi cờ ASSISTANT_UI tắt / thiếu quyền */}
      <AssistantWorkQueue />
      {isMock && !isWarehouse && <MockDashboardPanels />}
    </div>
  );
}
