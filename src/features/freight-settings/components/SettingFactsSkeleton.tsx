import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";

import { FactGrid } from "@/components/shared/DetailPanel";
import { Skeleton } from "@/components/shared/Skeleton";

/**
 * Lần tải đầu của một panel tham số (api-conventions "Mọi trạng thái có UI": skeleton đúng shape): panel đã hiện khung và
 * tiêu đề, thân là các ô thông số giả — nhãn ngắn trên, giá trị dưới — như `CreditPositionFacts`.
 */
export function SettingFactsSkeleton({ facts }: { facts: number }) {
  return (
    <div role="status" aria-label={L.loading}>
      <FactGrid columns={3}>
        {Array.from({ length: facts }, (_, index) => (
          <div key={index} className="space-y-1">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-40 max-w-full" />
          </div>
        ))}
      </FactGrid>
    </div>
  );
}
