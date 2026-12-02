"use client";

import { DASHBOARD_LABELS } from "@/constants/dashboard";
import { WAREHOUSE_FLOOR_PERMISSIONS } from "@/constants/warehouse-floor";

import { useCan } from "@/lib/auth/components/Can";

import { AssistantWorkQueue } from "@/features/assistant/slots";
import { useStaffChatBadge } from "@/features/chat";
import { HomeWork, MockDashboardPanels, useIsAdminHome } from "@/features/dashboard";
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
  const { profile, matching, setProfile } = useWorkProfile();
  // Tổng quan sàn kho (#364) — gate theo mã quyền (không theo vai trò), dưới khối việc như các khối có sẵn khác
  const canViewFloor = useCan(WAREHOUSE_FLOOR_PERMISSIONS.viewPage);
  const isAdminHome = useIsAdminHome();
  // Kết quả kinh doanh: quản lý kinh doanh, kế toán, "Tất cả chức năng" trừ trang quản trị (KE-HOACH §3.3, §4.3)
  const showSales = !!profile && profile !== "sales" && !(profile === "all" && isAdminHome);
  return (
    // Giao diện kiểu Vercel: không tiêu đề trang hiển thị — breadcrumb là tên trang
    <div className="surface-soft">
      <h1 className="sr-only">{DASHBOARD_LABELS.title}</h1>
      {profile === undefined ? (
        <Skeleton className="mb-4 h-40 rounded-[var(--card-radius)]" aria-busy="true" />
      ) : (
        <HomeWork
          profile={profile}
          matching={matching}
          onProfileChange={setProfile}
          unreadChats={unreadChats}
          withOperationalKpis={!canViewFloor}
        />
      )}
      {showSales && <SalesSection />}
      {canViewFloor && (
        <div className="mb-6">
          <WarehouseFloor />
        </div>
      )}
      {/* Kế hoạch v2 FE-1: việc cần xử lý của trợ lý, sau mọi khối cũ — tự ẩn khi cờ ASSISTANT_UI tắt / thiếu quyền */}
      <AssistantWorkQueue />
      {isMock && !canViewFloor && <MockDashboardPanels />}
    </div>
  );
}
