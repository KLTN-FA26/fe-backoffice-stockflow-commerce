import { Suspense } from "react";

import { CartonList } from "@/features/inventory";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Thùng hàng (LPN) trong tab "Kho" — cùng màn tra cứu thùng, chỉ thùng của kho này; chi tiết ở lại trong kho. */
export default function WarehouseCartonsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CartonList />
    </Suspense>
  );
}
