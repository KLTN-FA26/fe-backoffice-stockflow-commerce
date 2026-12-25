/**
 * Mock bàn giao ↔ hợp đồng BE (kltn-docs 17 §4.3 bước 11, 03 §4.1) — qua axios thật và api của hai feature (parse đúng
 * hình BE): Điều phối bàn giao → kho đếm trên phiếu đó → số của Đơn sản xuất chạy theo; rút trước / sau khi kho đếm.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { getProductionOrder } from "@/features/production-order/api";
import { handOverCartons, withdrawHandover } from "@/features/production-order/handover-api";
import { confirmGoodsReceipt, getGoodsReceipt } from "@/features/receipt/api";
import { createProductionReceipt, replaceReceiptLines } from "@/features/receipt/count-api";

import { activateMockAdapter } from "./mock-adapter";
import { resetReceiptMockStore } from "./mock-routes-goods-receipts-store";
import { mockUsableAreaCodes } from "./mock-routes-warehouse-layout";

const FLOW_TIMEOUT_MS = 20_000;

beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "info").mockImplementation(() => {});
  resetReceiptMockStore();
  activateMockAdapter();
});

afterAll(() => vi.restoreAllMocks());

async function refusal(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected the call to fail");
}

/** Đơn đang in chưa nhập thùng nào, dòng đầu của nó và cách đếm `n` thùng trên một phiếu của kho nhận. */
async function printingOrder() {
  const { data } = await api.get<{ items: { id: string }[] }>("/production-orders", {
    params: { status: "IN_PRODUCTION" },
  });
  const id = data.items[0]?.id;
  if (!id) throw new Error("no IN_PRODUCTION production order in the mock");
  const line = async () => {
    const order = await getProductionOrder(id);
    const [first] = order.lines;
    if (!first) throw new Error("production order has no line");
    return { order, line: first };
  };
  const { order, line: first } = await line();
  const [locationCode] = await mockUsableAreaCodes(order.receivingWarehouseId, "RECEIVING");
  if (!locationCode) throw new Error("warehouse has no RECEIVING area");
  const count = (receiptId: string, n: number) =>
    replaceReceiptLines({
      receiptId,
      body: {
        lines: [
          {
            productionOrderLineId: first.id,
            locationCode,
            packages: Array.from({ length: n }, () => ({})),
          },
        ],
      },
    });
  const handOver = (cartons: number) =>
    handOverCartons({
      productionOrderId: id,
      lines: [{ productionOrderLineId: first.id, cartons }],
    });
  return { id, ordered: first.cartons, lineId: first.id, read: line, count, handOver };
}

const figures = ({
  line,
}: Awaited<ReturnType<Awaited<ReturnType<typeof printingOrder>>["read"]>>) => ({
  awaiting: line.awaitingReceiptCartons,
  received: line.receivedCartons,
  remaining: line.remainingCartons,
});

describe("bàn giao thùng đã in — mock ↔ hợp đồng BE", () => {
  it(
    "bàn giao 3 → chờ đếm 3; kho đếm 2 rồi xác nhận → nhập 2, thùng thiếu về lại phần còn phải làm",
    async () => {
      const { ordered, lineId, read, count, handOver } = await printingOrder();
      const receipt = await handOver(3);
      expect(figures(await read())).toEqual({ awaiting: 3, received: 0, remaining: ordered - 3 });
      expect((await read()).order.openHandovers).toEqual([
        expect.objectContaining({
          receiptNumber: receipt.number,
          lines: [{ productionOrderLineId: lineId, cartons: 3 }],
        }),
      ]);

      const over = await refusal(count(receipt.id, 4));
      expect([over.status, over.code]).toEqual([409, "RECEIPT_EXCEEDS_HANDOVER"]);
      expect(Object.keys(over.fieldErrors ?? {})).toContain("lines[0].packages");

      const counted = await count(receipt.id, 2);
      expect(counted.handover[0]).toMatchObject({ handedOverCartons: 3, countedCartons: 2 });
      expect(counted.lines[0]?.production?.remainingCartons).toBe(1);

      await confirmGoodsReceipt(receipt.id);
      expect(figures(await read())).toEqual({ awaiting: 0, received: 2, remaining: ordered - 2 });
      expect((await read()).order.openHandovers).toEqual([]);
    },
    FLOW_TIMEOUT_MS,
  );

  it(
    "nhiều hơn phần còn lại → 409 theo dòng; bàn giao trước đó vẫn giữ chỗ",
    async () => {
      const { ordered, handOver } = await printingOrder();
      await handOver(1);
      const error = await refusal(handOver(ordered));
      expect([error.status, error.code]).toEqual([409, "HANDOVER_EXCEEDS_PRODUCTION_ORDER"]);
      expect(error.fieldErrors?.["lines[0].cartons"]).toContain(
        `${ordered - 1} are left to hand over`,
      );
    },
    FLOW_TIMEOUT_MS,
  );

  it(
    "rút khi kho chưa đếm → phiếu huỷ, số về như cũ; đã đếm → HANDOVER_COUNTING_STARTED",
    async () => {
      const { ordered, read, count, handOver } = await printingOrder();
      const first = await handOver(2);
      await withdrawHandover(first.id);
      expect((await getGoodsReceipt(first.id)).status).toBe("Cancelled");
      expect(figures(await read())).toEqual({ awaiting: 0, received: 0, remaining: ordered });
      expect((await refusal(withdrawHandover(first.id))).code).toBe("INVALID_RECEIPT_TRANSITION");

      const second = await handOver(2);
      await count(second.id, 1);
      expect((await refusal(withdrawHandover(second.id))).code).toBe("HANDOVER_COUNTING_STARTED");
    },
    FLOW_TIMEOUT_MS,
  );

  it(
    "phiếu kho tự lập vẫn đếm được, chỉ trong phần chưa bàn giao; không phải bàn giao nên không rút",
    async () => {
      const { id, ordered, count, handOver } = await printingOrder();
      await handOver(1);
      const own = await createProductionReceipt({
        productionOrderId: id,
        deliveryNote: "",
        note: "",
      });
      expect(own.handover).toEqual([]);
      expect((await refusal(count(own.id, ordered))).code).toBe("RECEIPT_EXCEEDS_PRODUCTION_ORDER");
      const counted = await count(own.id, 1);
      expect(counted.lines[0]?.packages).toHaveLength(1);
      expect((await refusal(withdrawHandover(own.id))).code).toBe("GOODS_RECEIPT_NOT_FOUND");
    },
    FLOW_TIMEOUT_MS,
  );
});
