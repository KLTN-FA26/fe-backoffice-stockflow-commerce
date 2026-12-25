/**
 * Soát luồng L5/L7: hai hàng việc đọc bản tóm tắt của BE — "Cần lập đơn sản xuất" = `total - awaitingShippingWarehouse`
 * (đợt chờ Sale chọn kho chưa lập được), "Đợt giao đủ hàng, chờ xuất kho" = `total`. Không gửi `page` / `size`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { fetchWorkQueue } from "./work-queue-api";
import { workQueueCards } from "./work-queues";

afterEach(() => vi.restoreAllMocks());

const rowOf = (key: string) => {
  const found = workQueueCards("operations", "2026-12-03")
    .flatMap((card) => card.rows)
    .find((row) => row.key === key);
  if (!found) throw new Error(key);
  return found;
};

describe("hàng việc đọc bản tóm tắt", () => {
  it("ba đợt gồm một lập được, một tạm giữ, một chờ kho: dashboard đếm một như tab", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        total: 3,
        awaitingShippingWarehouse: 1,
        onHold: 1,
        items: [
          { shippingWarehouseId: "wh", holdReason: null },
          { shippingWarehouseId: "wh", holdReason: "DELIVERY_FAILED" },
          { shippingWarehouseId: null, holdReason: null },
        ],
      },
    });
    await expect(fetchWorkQueue(rowOf("po-needed"))).resolves.toEqual({ count: 1 });
  });
  it("Cần lập đơn sản xuất: bỏ các đợt của đơn chưa có kho xuất", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { total: 5, awaitingShippingWarehouse: 2, truncated: false, items: [] },
    });
    await expect(fetchWorkQueue(rowOf("po-needed"))).resolves.toEqual({ count: 3 });
    expect(get).toHaveBeenCalledWith(
      "/production-schedule/short-batches",
      expect.objectContaining({ params: {} }),
    );
  });

  it("Đợt giao đủ hàng, chờ xuất kho: đúng `total`", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { total: 2, truncated: false, items: [] } });
    await expect(fetchWorkQueue(rowOf("batches-releasable"))).resolves.toEqual({ count: 2 });
  });

  it("thiếu `total` → lỗi hợp đồng, không đoán số", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { items: [] } });
    await expect(fetchWorkQueue(rowOf("batches-releasable"))).rejects.toMatchObject({
      code: "INVALID_DASHBOARD_CONTRACT",
    });
  });
});

it("drawableTotal subtracts held rows, tolerates older BE, and avoids double subtraction with full items", async () => {
  const get = vi.spyOn(api, "get");
  get.mockResolvedValue({ data: { total: 16, awaitingShippingWarehouse: 6, onHold: 2 } });
  await expect(fetchWorkQueue(rowOf("po-needed"))).resolves.toEqual({ count: 8 });
  get.mockResolvedValue({ data: { total: 16, awaitingShippingWarehouse: 6 } });
  await expect(fetchWorkQueue(rowOf("po-needed"))).resolves.toEqual({ count: 10 });
  get.mockResolvedValue({
    data: {
      total: 3,
      awaitingShippingWarehouse: 1,
      onHold: 1,
      items: [
        { shippingWarehouseId: null, holdReason: "INVENTORY" },
        { shippingWarehouseId: "wh", holdReason: null },
        { shippingWarehouseId: "wh" },
      ],
    },
  });
  await expect(fetchWorkQueue(rowOf("po-needed"))).resolves.toEqual({ count: 2 });
});

describe("hàng đếm bằng trang cỡ 1", () => {
  const quotes = () => {
    const found = workQueueCards("sales", "2026-12-21")
      .flatMap((card) => card.rows)
      .find((row) => row.key === "quote-accepted");
    if (!found) throw new Error("quote-accepted");
    return found;
  };

  it("giữ dòng đầu mà lệnh đếm đã trả về", async () => {
    const first = { id: "q-1", quoteNumber: "QT-1" };
    vi.spyOn(api, "get").mockResolvedValue({ data: { items: [first], totalElements: 4 } });
    await expect(fetchWorkQueue(quotes())).resolves.toEqual({ count: 4, first });
  });

  it("máy chủ không kèm dòng nào thì vẫn có số", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { totalElements: 4 } });
    await expect(fetchWorkQueue(quotes())).resolves.toEqual({ count: 4, first: undefined });
  });
});
