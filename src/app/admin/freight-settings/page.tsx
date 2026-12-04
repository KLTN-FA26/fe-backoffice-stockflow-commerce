import { Suspense } from "react";

import { FreightSettingsPage } from "@/features/freight-settings";

import { GoongMapKey } from "@/components/backoffice/GoongMapKey";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Tham số vận chuyển (VC-13, VC-14) — quyền đọc từng khối do `FreightSettingsPage` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <GoongMapKey>
        <FreightSettingsPage />
      </GoongMapKey>
    </Suspense>
  );
}
