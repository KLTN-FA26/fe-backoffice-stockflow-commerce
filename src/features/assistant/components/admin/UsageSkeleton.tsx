import { USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { Skeleton } from "@/components/shared/Skeleton";

/**
 * Khung tải của trang "Thống kê trợ lý", đúng hình trang thật: hàng công cụ (ô chọn khoảng ngày + lọc), khối biểu đồ,
 * rồi bảng số liệu. Dùng cho `loading.tsx` và `Suspense` của trang.
 */
export function UsageSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={USAGE_LABELS.pageLoading}
      className="surface-soft flex flex-col gap-3"
    >
      <div className="flex gap-2">
        <Skeleton className="h-10 w-64 rounded-(--r-md)" />
        <Skeleton className="h-10 w-10 rounded-(--r-md)" />
        <Skeleton className="h-10 w-10 rounded-(--r-md)" />
      </div>
      <Skeleton className="h-80 w-full rounded-(--r-md)" />
      <Skeleton className="h-64 w-full rounded-(--r-md)" />
    </div>
  );
}
