"use client";

import { CartonWhereToLook } from "@/features/assistant/components/slots";
import { CartonList } from "@/features/inventory";

import type { CartonExtraSlot } from "@/features/inventory/carton-extra-slot";

/**
 * Chỗ ghép danh sách thùng với "Nên tìm ở đâu" của trợ lý ở đầu panel chi tiết thùng (kế hoạch v2 FE-4b, contract trợ lý
 * §3.2). Hai feature không import chéo nhau (feature-architecture.md), nên đây là nơi duy nhất biết cả hai. Khối tự ẩn
 * khi cờ `ASSISTANT_UI` tắt hoặc thiếu `inventory-stock-packages:READ`.
 */
const renderWhereToLook: CartonExtraSlot = (lpn) => <CartonWhereToLook lpn={lpn} />;

export function CartonListWithAssistant() {
  return <CartonList extraSlot={renderWhereToLook} />;
}
