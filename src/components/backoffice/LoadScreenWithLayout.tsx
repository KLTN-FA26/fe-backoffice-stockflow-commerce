"use client";

import { LoadScreen } from "@/features/shipping/components/LoadScreen";

import { renderLoadLayout } from "./LoadLayoutThumbnail";

/**
 * Chỗ ghép màn chuyến xe với sơ đồ xếp xe (`load-planning`): `features/shipping` không import chéo `features/load-planning`
 * (feature-architecture.md), nên đây — một component client ở lớp ghép, được `page.tsx` dùng — đưa ảnh nhỏ + số liệu sơ đồ vào
 * khe `layoutSlot` của khối "Xe của kế hoạch xếp xe". Khe là hàm nên không truyền thẳng từ Server Component của `page.tsx` được.
 */
export function LoadScreenWithLayout({ id }: { id: string }) {
  return <LoadScreen id={id} layoutSlot={renderLoadLayout} />;
}
