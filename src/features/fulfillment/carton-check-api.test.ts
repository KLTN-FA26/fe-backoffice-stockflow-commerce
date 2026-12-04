import { afterEach, describe, expect, it, vi } from "vitest";

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import {
  PRINT_SET,
  QUEUE_PATH,
  allLabeledSession,
  checkedCarton,
  printedCarton,
  queueRow,
  startedSession,
} from "./__fixtures__/carton-check";
import { apiTask, bePage } from "./__fixtures__/task";
import {
  completeCartonCheck,
  displaySessionStatus,
  getCartonCheckSession,
  getScanPreview,
  labelCartons,
  listCartonCheckQueue,
  printCartonSet,
  printShippingLabels,
  removeCarton,
  reprintCartonLabel,
  startCartonCheck,
} from "./carton-check-api";

afterEach(() => vi.restoreAllMocks());

describe("hàng chờ kiểm thùng — GET /fulfillment/packing-queue", () => {
  it("gửi page (0-based) + size; không gửi status / warehouseId khi trống; đổi status sang nhãn docs", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({
      data: bePage([queueRow(), queueRow({ status: "IN_PROGRESS", startedBy: "u1" })]),
    });
    const page = await listCartonCheckQueue({});
    expect(get.mock.calls[0]?.[0]).toBe(QUEUE_PATH);
    expect(get.mock.calls[0]?.[1]).toMatchObject({
      params: { page: 0, size: PAGE_SIZE.md, status: undefined, warehouseId: undefined },
    });
    expect(page.items.map((row) => row.status)).toEqual(["Pending", "In Progress"]);
  });

  it("truyền kho + trạng thái đã lọc", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: bePage([]) });
    await listCartonCheckQueue({ page: 2, size: 50, warehouseId: "wh-1", status: "IN_PROGRESS" });
    expect(get.mock.calls[0]?.[1]).toMatchObject({
      params: { page: 2, size: 50, warehouseId: "wh-1", status: "IN_PROGRESS" },
    });
  });

  it("response theo hợp đồng cũ (packStatus / packageCount) → từ chối, không trả dữ liệu chưa validate", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: bePage([{ taskId: "t", orderId: "o", packStatus: "PACKING", packageCount: 1 }]),
    });
    await expect(listCartonCheckQueue({})).rejects.toThrow();
  });
});

describe("phiên kiểm thùng", () => {
  it("GET packing-session: đổi trạng thái phiên và thùng sang tên nguyên văn docs", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({
      data: startedSession({ cartons: [checkedCarton()] }),
    });
    const session = await getCartonCheckSession("t-1");
    expect(get.mock.calls[0]?.[0]).toBe("/fulfillment/tasks/t-1/packing-session");
    expect(session.status).toBe("In Progress");
    expect(session.cartons[0]?.status).toBe("Checked");
  });

  it("trạng thái phiên lạ → Unknown", () => {
    expect(displaySessionStatus("PACKING")).toBe("Unknown");
    expect(displaySessionStatus("COMPLETED")).toBe("Completed");
  });

  it("POST packing-start không body", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({ data: startedSession() });
    const session = await startCartonCheck("t-1");
    expect(post).toHaveBeenCalledWith("/fulfillment/tasks/t-1/packing-start");
    expect(session.status).toBe("In Progress");
  });

  it("web không còn gọi hai endpoint quét (carton-checks, carton-label-scans) — BE giữ cho mobile bản cũ", async () => {
    const api = await import("./carton-check-api");
    expect(Object.keys(api)).not.toContain("checkCarton");
    expect(Object.keys(api)).not.toContain("scanCartonLabel");
  });

  it("phiên có printSet và labelPrintedAt; BE cũ không gửi → vắng", async () => {
    vi.spyOn(api, "get")
      .mockResolvedValueOnce({
        data: startedSession({
          printSet: PRINT_SET,
          cartons: [printedCarton()],
        }),
      })
      .mockResolvedValueOnce({ data: startedSession({ cartons: [printedCarton()] }) });
    const withSet = await getCartonCheckSession("t-1");
    expect(withSet.printSet).toEqual(PRINT_SET);
    expect(withSet.cartons[0]?.labelPrintedAt).toBe("2026-10-10T03:05:00Z");
    const without = await getCartonCheckSession("t-1");
    expect(without.printSet).toBeUndefined();
  });
});

describe("In bộ mẫu in — POST print-set (BE-1)", () => {
  it("POST không body, yêu cầu Blob + Accept pdf/json; lấy tên file từ content-disposition", async () => {
    const pdf = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: pdf,
      headers: { "content-disposition": 'attachment; filename="bo-mau-in-SO-1.pdf"' },
    });
    const result = await printCartonSet("t-1");
    expect(post).toHaveBeenCalledWith("/fulfillment/tasks/t-1/print-set", undefined, {
      responseType: "blob",
      headers: { Accept: "application/pdf, application/json" },
    });
    expect(result).toEqual({ blob: pdf, fileName: "bo-mau-in-SO-1.pdf" });
  });

  it("thiếu content-disposition → tên mặc định", async () => {
    vi.spyOn(api, "post").mockResolvedValueOnce({ data: new Blob(["x"]), headers: {} });
    expect((await printCartonSet("t-1")).fileName).toBe("bo-mau-in.pdf");
  });
});

describe("Thử quét — GET scan-preview (BE-1, chỉ đọc)", () => {
  it("gửi code là query param; parse LPN / nhãn / mã lạ", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockResolvedValueOnce({
        data: {
          kind: "LABEL",
          code: "SO-1-C3-V1",
          packageNo: 3,
          scannedVersion: 1,
          currentVersion: 2,
          current: false,
          orderNumber: "SO-1",
          inThisContext: true,
        },
      })
      .mockResolvedValueOnce({ data: { kind: "UNKNOWN", code: "XYZ", inThisContext: false } });
    const label = await getScanPreview({ taskId: "t-1", code: "SO-1-C3-V1" });
    expect(get.mock.calls[0]?.[0]).toBe("/fulfillment/tasks/t-1/scan-preview");
    expect(get.mock.calls[0]?.[1]).toMatchObject({ params: { code: "SO-1-C3-V1" } });
    expect(label).toMatchObject({
      kind: "LABEL",
      scannedVersion: 1,
      currentVersion: 2,
      current: false,
    });
    expect((await getScanPreview({ taskId: "t-1", code: "XYZ" })).kind).toBe("UNKNOWN");
  });

  it("kind lạ → UNKNOWN; BE bỏ field null nên inThisContext thiếu → false", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({ data: { kind: "SHIPMENT" } });
    expect(await getScanPreview({ taskId: "t-1", code: "x" })).toMatchObject({
      kind: "UNKNOWN",
      inThisContext: false,
    });
  });
});

describe("dán nhãn, in lại, loại thùng", () => {
  it("POST carton-labels: gửi lpns được chọn; không chọn thì không body (BE phát nhãn mọi thùng chưa có)", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: allLabeledSession() });
    await labelCartons({ taskId: "t-1", lpns: ["LPN000001", "LPN000002"] });
    await labelCartons({ taskId: "t-1" });
    await labelCartons({ taskId: "t-1", lpns: [] });
    expect(post.mock.calls[0]).toEqual([
      "/fulfillment/tasks/t-1/carton-labels",
      { lpns: ["LPN000001", "LPN000002"] },
    ]);
    expect(post.mock.calls[1]).toEqual(["/fulfillment/tasks/t-1/carton-labels", undefined]);
    expect(post.mock.calls[2]).toEqual(["/fulfillment/tasks/t-1/carton-labels", undefined]);
  });

  it("POST label-reprint: LPN trong path (mã hoá), fromVersion là query param", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({ data: allLabeledSession() });
    await reprintCartonLabel({ taskId: "t-1", lpn: "LPN/01", fromVersion: 2 });
    expect(post).toHaveBeenCalledWith(
      "/fulfillment/tasks/t-1/cartons/LPN%2F01/label-reprint",
      undefined,
      { params: { fromVersion: 2 } },
    );
  });

  it("POST removal: có ghi chú thì gửi {note}, không thì không body", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: startedSession() });
    await removeCarton({ taskId: "t-1", lpn: "LPN000001", note: "móp góc" });
    await removeCarton({ taskId: "t-1", lpn: "LPN000001" });
    expect(post.mock.calls[0]).toEqual([
      "/fulfillment/tasks/t-1/cartons/LPN000001/removal",
      { note: "móp góc" },
    ]);
    expect(post.mock.calls[1]).toEqual([
      "/fulfillment/tasks/t-1/cartons/LPN000001/removal",
      undefined,
    ]);
  });
});

describe("PDF nhãn giao hàng — POST shipping-labels", () => {
  it("yêu cầu Blob + Accept pdf/json; lấy tên file từ content-disposition", async () => {
    const pdf = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: pdf,
      headers: { "content-disposition": 'attachment; filename="shipping-labels-SO-1.pdf"' },
    });
    const result = await printShippingLabels({ taskId: "t-1", lpns: ["LPN000001"] });
    expect(post).toHaveBeenCalledWith(
      "/fulfillment/tasks/t-1/shipping-labels",
      { lpns: ["LPN000001"] },
      { responseType: "blob", headers: { Accept: "application/pdf, application/json" } },
    );
    expect(result).toEqual({ blob: pdf, fileName: "shipping-labels-SO-1.pdf" });
  });

  it("thiếu content-disposition → tên mặc định; không chọn thùng → không body", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValueOnce({ data: new Blob(["x"]), headers: {} });
    const result = await printShippingLabels({ taskId: "t-1" });
    expect(post.mock.calls[0]?.[1]).toBeUndefined();
    expect(result.fileName).toBe("shipping-labels.pdf");
  });
});

describe("hoàn tất — POST packing-completion", () => {
  it("đủ thùng: gửi requestId, partial = false, không ghi chú; đổi trạng thái task sang nhãn docs", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({ pickStatus: "PICKED", packStatus: "COMPLETED", shipmentId: "s-1" }),
    });
    const task = await completeCartonCheck({ taskId: "t-1", requestId: "r-1", partial: false });
    expect(post).toHaveBeenCalledWith(`/fulfillment/tasks/t-1/packing-completion`, {
      requestId: "r-1",
      partial: false,
      note: undefined,
    });
    expect(task).toMatchObject({ packStatus: "Completed", shipmentId: "s-1" });
  });

  it("giao một phần: gửi note; phiên ở lại In Progress", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({ pickStatus: "PICKED", packStatus: "IN_PROGRESS", shipmentId: "s-2" }),
    });
    const task = await completeCartonCheck({
      taskId: "t-1",
      requestId: "r-2",
      partial: true,
      note: "Thùng hỏng đã loại",
    });
    expect(post.mock.calls[0]?.[1]).toMatchObject({ partial: true, note: "Thùng hỏng đã loại" });
    expect(task.packStatus).toBe("In Progress");
  });

  it("note chỉ gửi khi giao một phần", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({ packStatus: "COMPLETED" }),
    });
    await completeCartonCheck({ taskId: "t-1", requestId: "r-1", partial: false, note: "bỏ qua" });
    expect(post.mock.calls[0]?.[1]).toMatchObject({ note: undefined });
  });

  it("còn đợt BEFORE_DELIVERY chưa thu: câu trả lời 200 kèm paymentDue (cảnh báo, không chặn)", async () => {
    vi.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({
        packStatus: "COMPLETED",
        shipmentId: "s-1",
        paymentDue: { amountDueBeforeHandover: 2500000, currency: "VND" },
      }),
    });
    const task = await completeCartonCheck({ taskId: "t-1", requestId: "r-1", partial: false });
    expect(task.paymentDue).toEqual({ amountDueBeforeHandover: 2500000, currency: "VND" });
  });
});
