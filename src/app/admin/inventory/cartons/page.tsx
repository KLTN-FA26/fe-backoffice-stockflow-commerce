import { Suspense } from "react";
import { redirect } from "next/navigation";

import { INVENTORY_ROUTES } from "@/constants/inventory";

import { CartonList } from "@/features/inventory";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Thùng hàng (LPN) — tra cứu mọi thùng (docs 20 §4.1). Trang chỉ ghép; quyền do `CartonList` kiểm. */
export default async function CartonsPage({
  searchParams,
}: {
  searchParams: Promise<{ lpn?: string | string[] }>;
}) {
  // Link cũ `?lpn=` (chi tiết từng là panel trên danh sách) → trang chi tiết
  const { lpn } = await searchParams;
  if (typeof lpn === "string" && lpn) redirect(INVENTORY_ROUTES.carton(lpn));
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CartonList />
    </Suspense>
  );
}
