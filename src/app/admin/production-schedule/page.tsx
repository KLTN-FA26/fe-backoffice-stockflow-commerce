import { redirect } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";

/** Lịch sản xuất đã gộp vào trang Đơn sản xuất (tab) — giữ link cũ, chuyển hướng kèm query (tab, lọc, drawOrder…). */
export default async function ProductionSchedulePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    for (const item of [value ?? []].flat()) query.append(key, item);
  const tail = query.toString();
  redirect(`${ADMIN_ROUTES.productionOrders.list}${tail ? `?${tail}` : ""}`);
}
