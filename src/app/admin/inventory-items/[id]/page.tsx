import { redirect } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";

/** Link cũ của chi tiết "Hồ sơ hàng tồn" — đã gộp vào Tổng quan tồn kho (2026-12). */
export default async function LegacyInventoryItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(ADMIN_ROUTES.inventoryItems.detail(decodeURIComponent(id)));
}
