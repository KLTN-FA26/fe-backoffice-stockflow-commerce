/**
 * Contract test: mock adapter phải nói đúng hợp đồng + hành vi BE `CartonCheckController` (4C-6, docs 08) để
 * `carton-check-api.ts` (zod parse) chạy y hệt trên mock và BE thật. BE-1 (04/12/2026): kiểm thùng không quét — in bộ mẫu in
 * rồi "Đã kiểm thùng"; "Thử quét" chỉ đọc.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetFulfillmentMockStore } from "@/lib/api/mock-routes-fulfillment-store";
import { setMockUnmeasuredSkus } from "@/lib/api/mock-routes-carton-check-store";
import { backendOrderStatusOf, resetOrderMockStore } from "@/lib/api/mock-routes-orders";
import { useAuthStore } from "@/lib/auth/auth-store";

import { pickAllOpenLines } from "./__fixtures__/pick-all-lines";
import { completePicking, listFulfillmentTasks } from "./api";
import {
  completeCartonCheck,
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
import { putBackLine, listPutBacks } from "./put-back-api";

import type { RoleName } from "@/lib/auth";
import type { CartonCheckSession } from "./carton-check-types";

const USERS = {
  manager: { userId: "USER-ADMIN-01", roles: ["Warehouse Manager"] },
  /** Người được gán lấy hàng ORD-2026-0017 — cũng là người bắt đầu kiểm thùng trong test. */
  starter: { userId: "USER-WH-02", roles: ["Warehouse Staff"] },
  otherStaff: { userId: "USER-WH-01", roles: ["Warehouse Staff"] },
  qc: { userId: "USER-QC-01", roles: ["QC Staff"] },
} satisfies Record<string, { userId: string; roles: RoleName[] }>;

function actAs(user: { userId: string; roles: RoleName[] }) {
  useAuthStore.setState({
    user: {
      ...user,
      username: "t@t.vn",
      fullName: "Test",
      email: "t@t.vn",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
}

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "info").mockImplementation(() => {});
  resetOrderMockStore();
  resetFulfillmentMockStore();
  activateMockAdapter();
});

// Mỗi test bắt đầu từ seed nguyên vẹn (store giữ trạng thái phiên giữa các lần gọi)
beforeEach(() => {
  resetOrderMockStore();
  resetFulfillmentMockStore();
});

afterAll(() => vi.restoreAllMocks());

/** Adapter mock trễ ~350ms/lần gọi (Math.random ghim 0.5). */
const FLOW_TIMEOUT_MS = 120_000;
const ORDER_ID = "ORD-2026-0017";

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
  throw new Error("expected the call to fail");
}

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`seed thiếu ${what}`);
  return value;
}

const carton = (session: CartonCheckSession, index: number) =>
  required(session.cartons[index], `thùng #${index + 1}`);

describe("kiểm thùng mock ↔ hợp đồng BE 4C-6 + BE-1 (in bộ mẫu in, Thử quét)", () => {
  it(
    "luồng đủ: chưa lấy xong → hàng chờ → bắt đầu → phát nhãn → chưa in bộ mẫu in thì chưa Đã kiểm thùng → in bộ mẫu in → Thử quét → in lại → loại thùng → Đã kiểm thùng một phần",
    async () => {
      actAs(USERS.manager);
      const task = required(
        (await listFulfillmentTasks({ size: 200 })).items.find((t) => t.orderId === ORDER_ID),
        `task của ${ORDER_ID}`,
      );
      const id = task.taskId;

      // Chưa lấy xong → chưa bắt đầu được (BE `PACKING_NOT_READY`, docs 08 BR-01)
      actAs(USERS.starter);
      expect(await codeOf(startCartonCheck(id))).toBe("PACKING_NOT_READY");
      await pickAllOpenLines(id);
      expect((await completePicking(id)).pickStatus).toBe("Picked");

      // Hàng chờ: đơn vừa lấy xong, Pending, chưa ai bắt đầu; lọc trạng thái; trạng thái lạ → 400; kho ngoài phạm vi → 403
      const queue = await listCartonCheckQueue({});
      const row = required(
        queue.items.find((r) => r.taskId === id),
        "hàng của task",
      );
      expect(row).toMatchObject({
        status: "Pending",
        checkedCount: 0,
        labeledCount: 0,
        shipmentCount: 0,
      });
      expect(row.cartonCount).toBeGreaterThan(1);
      expect(row.startedBy).toBeUndefined();
      expect(queue.items.every((r) => ["Pending", "In Progress"].includes(r.status))).toBe(true);
      expect(await codeOf(listCartonCheckQueue({ status: "NOPE" }))).toBe("UNSUPPORTED_PARAMETER");
      expect(await codeOf(listCartonCheckQueue({ warehouseId: "WH-HCM-01" }))).toBe(
        "OUT_OF_DATA_SCOPE",
      );

      // Đọc phiên trước khi bắt đầu: mọi thùng To Check, chưa có bộ mẫu in (`printSet` null); chưa phát nhãn / in được
      const pending = await getCartonCheckSession(id);
      expect(pending).toMatchObject({ status: "Pending", orderLocked: false, printSet: null });
      expect(pending.cartons.every((c) => c.status === "To Check" && c.labelVersion === 0)).toBe(
        true,
      );
      const first = carton(pending, 0);
      const second = carton(pending, 1);
      expect(await codeOf(labelCartons({ taskId: id }))).toBe("PACK_STATE_CONFLICT");
      expect(await codeOf(printCartonSet(id))).toBe("PACK_STATE_CONFLICT");

      // Bắt đầu: người khác → 409 PACKING_TAKEN, quản lý kho thì không (BR-06); gọi lại → như cũ
      const started = await startCartonCheck(id);
      expect(started).toMatchObject({ status: "In Progress", startedBy: USERS.starter.userId });
      actAs(USERS.otherStaff);
      expect(await codeOf(startCartonCheck(id))).toBe("PACKING_TAKEN");
      actAs(USERS.manager);
      expect((await startCartonCheck(id)).startedBy).toBe(USERS.starter.userId);
      actAs(USERS.starter);

      // Phát nhãn: thiếu quy cách thùng → 422 nêu SKU, cả loạt không phát (BR-07); đủ → v1 cho MỌI thùng chưa loại, thùng
      // vẫn To Check và CHƯA in (`needsReprint`, không `labelPrintedAt`)
      setMockUnmeasuredSkus([first.sku]);
      const unmeasured = await labelCartons({ taskId: id }).catch((error: unknown) => error);
      expect(unmeasured).toBeInstanceOf(ApiError);
      expect((unmeasured as ApiError).code).toBe("CARTON_SPEC_UNMEASURED");
      expect((unmeasured as ApiError).fieldErrorList?.map((f) => f.message)).toEqual([first.sku]);
      setMockUnmeasuredSkus([]);
      expect((await getCartonCheckSession(id)).labelsToPrint).toBe(pending.cartons.length);
      const issued = await labelCartons({ taskId: id });
      expect(carton(issued, 0)).toMatchObject({
        status: "To Check",
        labelVersion: 1,
        needsReprint: true,
        lengthCm: 40,
        widthCm: 30,
        heightCm: 25,
        weightKg: 6.5,
        dimWeightKg: 5, // D × R × C / 6000 (BR-09)
      });
      expect(carton(issued, 0).labelPrintedAt).toBeUndefined();
      expect(issued.printSet).toBeNull();
      expect(issued.labelsToPrint).toBe(0);
      const firstCode = required(
        carton(issued, 0).labelBarcode ?? undefined,
        "mã nhãn của thùng 1",
      );
      expect(firstCode).toMatch(/-C1-V1$/);
      // Gửi lại → không đổi gì
      expect(carton(await labelCartons({ taskId: id }), 0).labelVersion).toBe(1);

      // "Đã kiểm thùng" bị chặn tới khi in bộ mẫu in (BE `PACK_PRINT_SET_NOT_PRINTED`)
      expect(
        await codeOf(
          completeCartonCheck({
            taskId: id,
            requestId: "00000000-0000-4000-8000-000000000001",
            partial: false,
          }),
        ),
      ).toBe("PACK_PRINT_SET_NOT_PRINTED");

      // In bộ mẫu in: cần packing:UPDATE (QC chỉ đọc → 403), KHÔNG kiểm người bắt đầu (NV khác in được); một PDF
      actAs(USERS.qc);
      expect(await codeOf(printCartonSet(id))).toBe("FORBIDDEN");
      actAs(USERS.otherStaff);
      const set = await printCartonSet(id);
      expect(set.blob.type).toBe("application/pdf");
      expect(set.fileName).toBe("bo-mau-in-ORD-2026-0017.pdf");
      expect(await set.blob.text()).toContain("%PDF-1.4");
      actAs(USERS.starter);
      const printed = await getCartonCheckSession(id);
      expect(printed.printSet).toMatchObject({ count: pending.cartons.length });
      expect(printed.printSet?.printedByName).toBeTruthy();
      expect(printed.cartons.every((c) => !c.needsReprint && !!c.labelPrintedAt)).toBe(true);
      expect(printed.cartons.every((c) => c.status === "To Check")).toBe(true);

      // Thử quét: chỉ đọc. LPN, nhãn mới nhất (mã thiếu -V cũng vậy), mã lạ; mã trống / quá dài → 400; phiên không đổi
      const before = JSON.stringify(await getCartonCheckSession(id));
      expect(await getScanPreview({ taskId: id, code: first.lpn.toLowerCase() })).toMatchObject({
        kind: "LPN",
        lpn: first.lpn,
        packageNo: 1,
        orderNumber: ORDER_ID,
        inThisContext: true,
      });
      expect(await getScanPreview({ taskId: id, code: firstCode })).toMatchObject({
        kind: "LABEL",
        scannedVersion: 1,
        currentVersion: 1,
        current: true,
        packageNo: 1,
        inThisContext: true,
      });
      expect(
        (await getScanPreview({ taskId: id, code: firstCode.replace(/-V1$/, "") })).current,
      ).toBe(true);
      expect(await getScanPreview({ taskId: id, code: "LPN-CUA-DON-KHAC" })).toMatchObject({
        kind: "UNKNOWN",
        inThisContext: false,
      });
      expect(
        await getScanPreview({ taskId: id, code: firstCode.replace(/-V1$/, "-V9") }),
      ).toMatchObject({
        kind: "UNKNOWN",
      });
      expect(await codeOf(getScanPreview({ taskId: id, code: "   " }))).toBe("VALIDATION_FAILED");
      expect(await codeOf(getScanPreview({ taskId: id, code: "L".repeat(65) }))).toBe(
        "VALIDATION_FAILED",
      );
      expect(JSON.stringify(await getCartonCheckSession(id))).toBe(before);

      // PDF nhãn lẻ: thùng lạ → 409; thùng đã có nhãn → PDF 100 × 150 mm mỗi thùng
      expect(await codeOf(printShippingLabels({ taskId: id, lpns: ["LPN-LA"] }))).toBe(
        "CARTON_NOT_IN_TASK",
      );
      const pdf = await printShippingLabels({ taskId: id, lpns: [first.lpn] });
      expect(pdf.blob.type).toBe("application/pdf");
      expect(pdf.fileName).toBe("shipping-labels-ORD-2026-0017.pdf");
      expect(await pdf.blob.text()).toContain("%PDF-1.4");
      expect((await printShippingLabels({ taskId: id })).blob.size).toBeGreaterThan(0);
      // Điều phối / QC chỉ đọc: in PDF cần packing:READ
      actAs(USERS.qc);
      expect(await codeOf(printShippingLabels({ taskId: id }))).toBe("FORBIDDEN");
      actAs(USERS.starter);

      // In lại: phiên bản +1, thùng "Cần in lại nhãn" (không quét lại); gửi lại với fromVersion cũ → giữ nguyên
      const reprinted = await reprintCartonLabel({
        taskId: id,
        lpn: first.lpn,
        fromVersion: 1,
        reason: "TORN",
      });
      expect(carton(reprinted, 0)).toMatchObject({ labelVersion: 2, needsReprint: true });
      const retried = await reprintCartonLabel({ taskId: id, lpn: first.lpn, fromVersion: 1 });
      expect(carton(retried, 0).labelVersion).toBe(2);
      expect(
        await codeOf(
          reprintCartonLabel({ taskId: id, lpn: first.lpn, fromVersion: 2, reason: "X" as never }),
        ),
      ).toBe("VALIDATION_FAILED");
      actAs(USERS.otherStaff);
      expect(await codeOf(reprintCartonLabel({ taskId: id, lpn: first.lpn, fromVersion: 2 }))).toBe(
        "PACKING_TAKEN",
      );
      actAs(USERS.starter);
      // Thử quét nhãn cũ v1: không phải mới nhất, kèm phiên bản mới nhất
      expect(await getScanPreview({ taskId: id, code: firstCode })).toMatchObject({
        kind: "LABEL",
        scannedVersion: 1,
        currentVersion: 2,
        current: false,
      });
      // Còn thùng cần in lại nhãn → 409 LABEL_REPRINT_NEEDED (nêu từng thùng)
      const notPrinted = await completeCartonCheck({
        taskId: id,
        requestId: "00000000-0000-4000-8000-000000000002",
        partial: false,
      }).catch((error: unknown) => error);
      expect((notPrinted as ApiError).code).toBe("LABEL_REPRINT_NEEDED");
      // In nhãn lẻ ghi lần in → thùng hết "Cần in lại nhãn"
      await printShippingLabels({ taskId: id, lpns: [first.lpn] });
      const reprintDone = await getCartonCheckSession(id);
      expect(carton(reprintDone, 0)).toMatchObject({ labelVersion: 2, needsReprint: false });

      // Loại thùng hư hỏng (thùng thứ hai): Removed, ghi chú; gửi lại → như cũ; thùng lạ → 409
      const removed = await removeCarton({ taskId: id, lpn: second.lpn, note: "Móp góc" });
      expect(carton(removed, 1)).toMatchObject({
        status: "Removed",
        removalReason: "DAMAGED",
        removalNote: "Móp góc",
      });
      expect(carton(await removeCarton({ taskId: id, lpn: second.lpn }), 1).status).toBe("Removed");
      expect(await codeOf(removeCarton({ taskId: id, lpn: "LPN-LA" }))).toBe("CARTON_NOT_IN_TASK");
      expect((await getScanPreview({ taskId: id, code: second.lpn })).cartonStatus).toBe("REMOVED");

      // Thùng bị loại vào hàng chờ cất lại, cất vào khu QUARANTINE (không về bin)
      const putBacks = await listPutBacks({});
      const queued = required(
        putBacks.items.find((r) => r.lpn === second.lpn),
        "thùng hư hỏng trong hàng chờ cất lại",
      );
      expect(queued).toMatchObject({ quarantine: true, orderNumber: removed.orderNumber });
      const putBackInput = {
        taskId: id,
        lineId: queued.lineId,
        lpn: second.lpn,
        idempotencyKey: "pb-1",
      } as const;
      expect(await codeOf(putBackLine({ ...putBackInput, locationCode: "HN-A01-01-01-A" }))).toBe(
        "PUT_BACK_LOCATION_INVALID",
      );
      // Khu cách ly HN-QTN-01 của mock-data đang Blocked → không dùng được; LPN sai được kiểm trước vị trí
      expect(await codeOf(putBackLine({ ...putBackInput, locationCode: "HN-QTN-01" }))).toBe(
        "PUT_BACK_LOCATION_INVALID",
      );
      expect(
        await codeOf(putBackLine({ ...putBackInput, lpn: "LPN-LA", locationCode: "HN-QTN-01" })),
      ).toBe("PICK_ITEM_MISMATCH");

      // Thiếu thùng so với dòng đơn: không xin giao một phần → PACKING_INCOMPLETE; Sale chưa cho → PACK_PARTIAL_NOT_ALLOWED
      expect(
        await codeOf(
          completeCartonCheck({
            taskId: id,
            requestId: "00000000-0000-4000-8000-000000000003",
            partial: false,
          }),
        ),
      ).toBe("PACKING_INCOMPLETE");
      expect(
        await codeOf(
          completeCartonCheck({
            taskId: id,
            requestId: "00000000-0000-4000-8000-000000000004",
            partial: true,
            note: "Thùng hỏng đã loại",
          }),
        ),
      ).toBe("PACK_PARTIAL_NOT_ALLOWED");

      // Sale cho phép giao một phần: thiếu ghi chú → 400 `note`; có ghi chú → shipment, phiên ở lại In Progress
      await api.put(`/orders/${ORDER_ID}/partial-shipment`, { allowed: true });
      const noNote = await completeCartonCheck({
        taskId: id,
        requestId: "00000000-0000-4000-8000-000000000005",
        partial: true,
      }).catch((error: unknown) => error);
      expect((noNote as ApiError).code).toBe("VALIDATION_FAILED");
      expect((noNote as ApiError).fieldErrors).toHaveProperty("note");
      const done = await completeCartonCheck({
        taskId: id,
        requestId: "00000000-0000-4000-8000-000000000006",
        partial: true,
        note: "Thùng hỏng đã loại",
      });
      expect(done).toMatchObject({ packStatus: "In Progress" });
      expect(done.shipmentId).toBeTruthy();
      // Đơn đã thanh toán đủ → không có cảnh báo (câu trả lời kèm `paymentDue` khi còn đợt BEFORE_DELIVERY chưa thu)
      expect(done.paymentDue).toBeUndefined();
      const after = await getCartonCheckSession(id);
      expect(after.status).toBe("In Progress");
      expect(after.shipments).toHaveLength(1);
      expect(after.shipments[0]).toMatchObject({
        partial: true,
        partialNote: "Thùng hỏng đã loại",
        status: "READY_TO_DISPATCH",
        packageCount: 1,
      });
      // "Đã kiểm thùng" chuyển thùng To Check → Labeled, không quét gì
      expect(carton(after, 0)).toMatchObject({ status: "Labeled" });
      expect(carton(after, 0).shipmentId).toBe(after.shipments[0]?.shipmentId);
      expect(after.paymentDue).toBeUndefined();
      // Gửi lại cùng requestId → cùng shipment, không tạo thêm
      const replay = await completeCartonCheck({
        taskId: id,
        requestId: "00000000-0000-4000-8000-000000000006",
        partial: true,
        note: "Thùng hỏng đã loại",
      });
      expect(replay.shipmentId).toBe(done.shipmentId);
      expect((await getCartonCheckSession(id)).shipments).toHaveLength(1);
      // Thùng đã vào shipment không loại khỏi đơn được (409 PACKAGE_SHIPPED)
      expect(await codeOf(removeCarton({ taskId: id, lpn: first.lpn }))).toBe("PACKAGE_SHIPPED");
      // Đơn giữ nguyên Picking tới khi bàn giao (BE: một phần chỉ `recordPacked`)
      expect(await backendOrderStatusOf(ORDER_ID)).toBe("PICKING");
    },
    FLOW_TIMEOUT_MS,
  );

  it(
    "seed: phiên In Progress đọc được; phiên Completed có mọi thùng Labeled trong một shipment + bộ mẫu in đã in, vẫn in lại nhãn được",
    async () => {
      actAs(USERS.manager);
      const tasks = (await listFulfillmentTasks({ size: 200 })).items;
      const inProgress = required(
        tasks.find((t) => t.packStatus === "In Progress"),
        "task đang kiểm thùng",
      );
      const progressSession = await getCartonCheckSession(inProgress.taskId);
      expect(progressSession.status).toBe("In Progress");
      // Đã có shipment thì bộ mẫu in đã in một lần; thùng chưa vào shipment không còn trạng thái "đã quét"
      expect(progressSession.printSet !== null).toBe(progressSession.shipments.length > 0);
      expect(progressSession.cartons.some((c) => c.status === "Checked")).toBe(false);

      const completed = required(
        tasks.find((t) => t.packStatus === "Completed"),
        "task đã kiểm xong",
      );
      const doneSession = await getCartonCheckSession(completed.taskId);
      expect(doneSession.status).toBe("Completed");
      expect(doneSession.cartons.length).toBeGreaterThan(0);
      expect(doneSession.cartons.every((c) => c.status === "Labeled" && c.shipmentId)).toBe(true);
      expect(doneSession.cartons.every((c) => !c.needsReprint && !!c.labelPrintedAt)).toBe(true);
      expect(doneSession.printSet).toMatchObject({ count: doneSession.cartons.length });
      expect(doneSession.shipments).toHaveLength(1);
      expect(doneSession.shipments[0]).toMatchObject({
        partial: false,
        packageCount: doneSession.cartons.length,
      });
      expect(doneSession.completedAt).toBeTruthy();
      // Phiên đã Completed vẫn in lại nhãn được (người bắt đầu / quản lý kho) → thùng "Cần in lại nhãn"
      const sample = carton(doneSession, 0);
      const reprinted = await reprintCartonLabel({
        taskId: completed.taskId,
        lpn: sample.lpn,
        fromVersion: sample.labelVersion,
      });
      expect(carton(reprinted, 0)).toMatchObject({
        labelVersion: sample.labelVersion + 1,
        needsReprint: true,
      });
      // Thử quét vẫn dùng được trên phiên đã xong, nêu cả lô giao của thùng
      expect(
        (await getScanPreview({ taskId: completed.taskId, code: sample.lpn })).shipmentCode,
      ).toBe(doneSession.shipments[0]?.code);
    },
    FLOW_TIMEOUT_MS,
  );

  it(
    "task huỷ: thùng bị loại vì đơn huỷ (ORDER_CANCELLED); không bắt đầu được",
    async () => {
      actAs(USERS.manager);
      const cancelled = required(
        (await listFulfillmentTasks({ size: 200 })).items.find((t) => t.packStatus === "Cancelled"),
        "task đã huỷ",
      );
      const session = await getCartonCheckSession(cancelled.taskId);
      expect(session.status).toBe("Cancelled");
      expect(session.cartons.every((c) => c.status === "Removed")).toBe(true);
      expect(await codeOf(startCartonCheck(cancelled.taskId))).toBe("PICK_TASK_STATE_CONFLICT");
    },
    FLOW_TIMEOUT_MS,
  );
});
