import { connection } from "next/server";

import { GoongMapKeyProvider } from "@/providers/goong-map-key";

import type { ReactNode } from "react";

/**
 * Server component: đọc `GOONG_MAPTILES_KEY` lúc request (`connection()` — không nhúng lúc build, đổi key không cần
 * build lại) rồi đưa key xuống bản đồ phía client. Không có key → không có bản đồ. Đặt trong `<Suspense>` của trang.
 */
export async function GoongMapKey({ children }: { children: ReactNode }) {
  await connection();
  const key = process.env.GOONG_MAPTILES_KEY?.trim() ?? "";
  return <GoongMapKeyProvider value={key}>{children}</GoongMapKeyProvider>;
}
