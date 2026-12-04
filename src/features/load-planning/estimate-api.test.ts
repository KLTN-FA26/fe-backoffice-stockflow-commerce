import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { apiEstimate, apiVehicleTypePage, ORDER_ID, WAREHOUSE_ID } from "./__fixtures__/estimate";
import {
  createLoadEstimate,
  getCurrentLoadEstimate,
  getLoadEstimateOrderState,
  listEstimateBatches,
  listEstimateVehicleTypes,
  toEstimateBody,
} from "./estimate-api";

afterEach(() => vi.restoreAllMocks());

const input = {
  orderId: ORDER_ID,
  warehouseId: null,
  vehicleTypeIds: ["vt-40hc"],
  selectionMode: "FEWEST_VEHICLES" as const,
};

describe("toEstimateBody", () => {
  it("đơn đã release: không gửi warehouseId (BE từ chối kho khác)", () => {
    expect(toEstimateBody(input)).toEqual({
      sources: [{ type: "ORDER", id: ORDER_ID }],
      vehicleTypeIds: ["vt-40hc"],
      selectionMode: "FEWEST_VEHICLES",
    });
  });

  it("đơn CONFIRMED (hộp thoại release): gửi kho đã chọn", () => {
    expect(toEstimateBody({ ...input, warehouseId: WAREHOUSE_ID })).toMatchObject({
      warehouseId: WAREHOUSE_ID,
    });
  });
});

describe("Ước tính theo đợt giao — HOP-DONG-API-2 §C4 LE1/LE2", () => {
  it("LE1: đợt giao đi trong nguồn (`sources[0].deliveryBatchId`)", () => {
    expect(toEstimateBody({ ...input, deliveryBatchId: "b-1" }).sources).toEqual([
      { type: "ORDER", id: ORDER_ID, deliveryBatchId: "b-1" },
    ]);
  });

  it("LE2: GET ước tính hiện hành của đợt kèm `deliveryBatchId`; cả đơn thì không", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: apiEstimate() });
    await getCurrentLoadEstimate(ORDER_ID, undefined, "b-1");
    expect(get).toHaveBeenLastCalledWith("/fulfillment/load-estimates", {
      params: { sourceType: "ORDER", sourceId: ORDER_ID, deliveryBatchId: "b-1" },
      signal: undefined,
    });
    await getCurrentLoadEstimate(ORDER_ID);
    expect(get).toHaveBeenLastCalledWith("/fulfillment/load-estimates", {
      params: { sourceType: "ORDER", sourceId: ORDER_ID },
      signal: undefined,
    });
  });

  it("các đợt giao của đơn: `GET /orders/{id}/delivery-batches`, xếp theo số đợt", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        orderId: ORDER_ID,
        batches: [
          { batchId: "b-2", seq: 2, state: "READY", lines: [] },
          { batchId: "b-1", seq: 1, state: "DELIVERED" },
        ],
      },
    });
    expect(await listEstimateBatches(ORDER_ID)).toEqual([
      { batchId: "b-1", seq: 1, state: "DELIVERED" },
      { batchId: "b-2", seq: 2, state: "READY" },
    ]);
    expect(api.get).toHaveBeenCalledWith(`/orders/${ORDER_ID}/delivery-batches`, {
      signal: undefined,
    });
  });
});

describe("estimate API", () => {
  it("POST /fulfillment/load-estimates → parse tại biên", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiEstimate() });
    const estimate = await createLoadEstimate({ ...input, warehouseId: WAREHOUSE_ID });
    expect(post).toHaveBeenCalledWith("/fulfillment/load-estimates", {
      sources: [{ type: "ORDER", id: ORDER_ID }],
      warehouseId: WAREHOUSE_ID,
      vehicleTypeIds: ["vt-40hc"],
      selectionMode: "FEWEST_VEHICLES",
    });
    expect(estimate.vehicles[0]?.code).toBe("40HC");
  });

  it("phản hồi sai hợp đồng → ném ZodError, không đưa dữ liệu hỏng vào cache", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: { ...apiEstimate(), vehicles: "nope" } });
    await expect(createLoadEstimate(input)).rejects.toThrow();
  });

  it("GET hiện hành truyền sourceType + sourceId", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: apiEstimate() });
    expect((await getCurrentLoadEstimate(ORDER_ID))?.id).toBe(apiEstimate().id);
    expect(get).toHaveBeenCalledWith("/fulfillment/load-estimates", {
      params: { sourceType: "ORDER", sourceId: ORDER_ID },
      signal: undefined,
    });
  });

  it("404 LOAD_ESTIMATE_NOT_FOUND = chưa có ước tính (null), các lỗi khác vẫn ném", async () => {
    const get = vi.spyOn(api, "get");
    get.mockRejectedValueOnce(new ApiError(404, "LOAD_ESTIMATE_NOT_FOUND", "x"));
    await expect(getCurrentLoadEstimate(ORDER_ID)).resolves.toBeNull();
    get.mockRejectedValueOnce(new ApiError(403, "FORBIDDEN", "x"));
    await expect(getCurrentLoadEstimate(ORDER_ID)).rejects.toMatchObject({ status: 403 });
  });

  it("loại xe: chỉ đang dùng (status=ACTIVE), một trang tối đa", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: apiVehicleTypePage });
    const types = await listEstimateVehicleTypes();
    expect(types).toHaveLength(2);
    expect(get).toHaveBeenCalledWith("/fulfillment/vehicle-types", {
      params: { status: "ACTIVE", page: 0, size: 200, sort: "name,asc" },
      signal: undefined,
    });
  });
});

describe("W-5 tình trạng ước tính của đơn (HOP-DONG-API-1 §C-W)", () => {
  it("GET /fulfillment/load-estimates/order-state?orderId= → parse tại biên", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { orderId: ORDER_ID, shippingWarehouseId: WAREHOUSE_ID, current: apiEstimate() },
    });
    const state = await getLoadEstimateOrderState(ORDER_ID);
    expect(get).toHaveBeenCalledWith("/fulfillment/load-estimates/order-state", {
      params: { orderId: ORDER_ID },
      signal: undefined,
    });
    expect(state.current?.id).toBe(apiEstimate().id);
  });

  it("có deliveryBatchId → hỏi tình trạng của đợt đó (HOP-DONG-API-2 §C4, E-BO10)", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { orderId: ORDER_ID, shippingWarehouseId: WAREHOUSE_ID, current: null, stale: null },
    });
    await getLoadEstimateOrderState(ORDER_ID, undefined, "b-1");
    expect(get).toHaveBeenCalledWith("/fulfillment/load-estimates/order-state", {
      params: { orderId: ORDER_ID, deliveryBatchId: "b-1" },
      signal: undefined,
    });
  });

  it("lỗi BE (409 chưa có kho xuất) được ném lại để thẻ tự quyết ẩn", async () => {
    vi.spyOn(api, "get").mockRejectedValue(
      new ApiError(409, "LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN", "x"),
    );
    await expect(getLoadEstimateOrderState(ORDER_ID)).rejects.toMatchObject({
      code: "LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN",
    });
  });
});
