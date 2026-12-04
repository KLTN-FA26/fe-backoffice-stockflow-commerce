import { redirect } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";

/**
 * Hộp yêu cầu báo giá từng bản thiết kế đã bỏ (BE PR #560): chỉ còn yêu cầu theo dự án. Thông báo in-app cũ vẫn trỏ route
 * này → chuyển hướng về `/admin/design-project-quote-requests`, giữ nguyên query (lọc trạng thái, khách…).
 */
export default async function LegacyDesignQuoteRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    for (const item of [value ?? []].flat()) query.append(key, item);
  const tail = query.toString();
  redirect(`${ADMIN_ROUTES.designProjectQuoteRequests.list}${tail ? `?${tail}` : ""}`);
}
