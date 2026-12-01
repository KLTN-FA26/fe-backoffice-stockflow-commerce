import { redirect } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";

/** Link cũ của "Hồ sơ hàng tồn" — đã gộp vào Tổng quan tồn kho (2026-12). */
export default function LegacyInventoryItemsPage() {
  redirect(ADMIN_ROUTES.inventoryItems.list);
}
