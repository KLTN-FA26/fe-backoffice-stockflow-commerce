import { redirect } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants/routes";

/** Chi tiết quy cách đã chuyển sang trang con của "Quy cách" — link cũ (chat, đánh dấu…) chuyển về đó. */
export default async function LegacyVariantDetailPage({
  params,
}: {
  params: Promise<{ id: string; variantId: string }>;
}) {
  const { variantId } = await params;
  redirect(ADMIN_ROUTES.variant(variantId));
}
