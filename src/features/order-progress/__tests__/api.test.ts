import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { getProductionProgress, toProgressQuery } from "../api";
import { progressResponse, progressRow } from "../__fixtures__/progress";

afterEach(() => vi.restoreAllMocks());

describe("GET /production-progress (HOP-DONG-API-1 §C-G G-1)", () => {
  it("tham số đi nguyên tên BE; giá trị rỗng / tắt không gửi", () => {
    expect(toProgressQuery({ view: "AT_RISK", responsibleToMe: true, page: 0, size: 15 })).toEqual({
      view: "AT_RISK",
      responsibleToMe: true,
      customerId: undefined,
      salesOrderId: undefined,
      page: 0,
      size: 15,
    });
    expect(
      toProgressQuery({
        responsibleToMe: false,
        customerId: "",
        salesOrderId: "so-1",
        page: 2,
        size: 50,
      }),
    ).toMatchObject({ view: undefined, responsibleToMe: undefined, salesOrderId: "so-1", page: 2 });
  });

  it("parse tại biên: trang + orderCount; trường null bị BE bỏ khỏi JSON (Sale chưa có, đơn sản xuất, vòng mẫu) → không vỡ", async () => {
    const bare = progressRow({
      salesOwnerId: undefined,
      salesOwnerName: undefined,
      shippingWarehouseId: undefined,
      shippingWarehouseName: undefined,
      productionOrder: undefined,
      sampleRound: undefined,
      alerts: [{ type: "SOMETHING_NEW", since: "2026-11-26T03:00:00Z" }],
    });
    vi.spyOn(api, "get").mockResolvedValue({ data: progressResponse([progressRow(), bare], 1) });
    const page = await getProductionProgress({ page: 0, size: 15 });
    expect(page.totalElements).toBe(2);
    expect(page.orderCount).toBe(1);
    expect(page.items[1]?.productionOrder ?? null).toBeNull();
    expect(page.items[1]?.alerts[0]?.type).toBe("UNKNOWN");
    expect(page.items[0]?.sampleRound?.freeRoundsExceeded).toBe(true);
  });
});
