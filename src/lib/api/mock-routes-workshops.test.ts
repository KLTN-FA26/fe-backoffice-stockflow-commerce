/** Mock xưởng in — chạy qua axios thật + `features/workshop/api.ts` (parse đúng hình BE): quyền, tạo, sửa, đổi trạng thái. */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  activateWorkshop,
  createWorkshop,
  deactivateWorkshop,
  getWorkshop,
  listWorkshopProgress,
  listWorkshops,
  updateWorkshop,
} from "@/features/workshop/api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { fetchBoardWarehouses } from "@/lib/references/warehouse-choices";
import { fetchWorkshopDirectory } from "@/lib/references/workshop-options";

import { activateMockAdapter } from "./mock-adapter";
import { MOCK_WAREHOUSE_ID } from "./mock-routes-goods-receipts-store";
import { MOCK_WORKSHOPS, resetMockWorkshops } from "./mock-workshop-store";

const originalAdapter = api.defaults.adapter;

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
  throw new Error("Expected request to fail");
}

const NEW = {
  warehouseId: MOCK_WAREHOUSE_ID,
  code: "hcm-x9",
  name: "Xưởng 9",
  standardLeadDays: 10,
  printMethods: [],
};

beforeAll(() => {
  activateMockAdapter();
  // the adapter answers 5% of calls with a random 500 when Math.random() < 0.05: never here
  vi.spyOn(Math, "random").mockReturnValue(0.05);
});
// Điều phối sản xuất có workshops READ / CREATE / UPDATE
beforeEach(() => actAs("USER-PC-01"));
afterEach(() => resetMockWorkshops());
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("mock /workshops", () => {
  it("danh sách là mảng theo mã; danh bạ và kho để chọn đọc được bằng quyền của Điều phối", async () => {
    const all = await listWorkshops();
    expect(all.map((w) => w.code)).toEqual(["HCM-X1", "HCM-X2", "HCM-X3"]);
    expect(all[0]?.printMethods.map((m) => m.code)).toEqual(["SCREEN", "FLEXO"]);
    expect(all[0]?.usage).toBeUndefined();
    expect(await fetchWorkshopDirectory()).toHaveLength(all.length);
    expect((await fetchBoardWarehouses()).map((w) => w.warehouseId)).toContain(MOCK_WAREHOUSE_ID);
  });

  it("chi tiết có việc đang làm; id lạ → 404; thiếu quyền → 403", async () => {
    expect((await getWorkshop(MOCK_WORKSHOPS[0].id)).usage?.plateSets).toBeGreaterThan(0);
    expect(await codeOf(getWorkshop("nope"))).toBe("WORKSHOP_NOT_FOUND");
    actAs("USER-SALE-01");
    expect(await codeOf(listWorkshops())).toBe("FORBIDDEN");
    actAs("USER-SM-01");
    expect(await listWorkshops()).toHaveLength(3);
    expect(await codeOf(createWorkshop(NEW))).toBe("FORBIDDEN");
  });

  it("số thùng theo xưởng: bằng tổng các đơn đã gửi in và chưa kết thúc; xưởng đã ngừng, không có đơn thì vắng", async () => {
    const [first, second] = MOCK_WORKSHOPS;
    const { data } = await api.get<{ items: { status: string; lines: { cartons: number }[] }[] }>(
      "/production-orders",
      { params: { workshopId: first.id, size: 500 } },
    );
    const printing = data.items.filter((order) =>
      ["SENT", "ACCEPTED", "SAMPLE_PENDING", "IN_PRODUCTION", "PARTIALLY_RECEIVED"].includes(
        order.status,
      ),
    );
    expect(printing.length).toBeGreaterThan(0);

    const rows = await listWorkshopProgress();
    expect(rows.map((row) => row.workshopId)).toEqual([first.id, second.id]);
    expect(rows[0]).toMatchObject({
      openProductionOrders: printing.length,
      cartons: printing.flatMap((order) => order.lines).reduce((sum, l) => sum + l.cartons, 0),
    });
    expect(rows[1]).toMatchObject({ openProductionOrders: 0, cartons: 0, remainingCartons: 0 });
    expect((await getWorkshop(first.id)).usage?.openProductionOrders).toBe(printing.length);
    actAs("USER-SALE-01");
    expect(await codeOf(listWorkshopProgress())).toBe("FORBIDDEN");
  });

  it("tạo: mã viết hoa; trùng mã, trùng tên trong kho, kho lạ bị từ chối", async () => {
    expect(await createWorkshop(NEW)).toMatchObject({ code: "HCM-X9", status: "ACTIVE" });
    expect(await codeOf(createWorkshop(NEW))).toBe("WORKSHOP_CODE_TAKEN");
    expect(await codeOf(createWorkshop({ ...NEW, code: "HCM-X10" }))).toBe("WORKSHOP_NAME_TAKEN");
    expect(await codeOf(createWorkshop({ ...NEW, warehouseId: "nope" }))).toBe(
      "WAREHOUSE_NOT_FOUND",
    );
  });

  it("sửa, ngừng dùng, dùng lại tăng version; version cũ → 409", async () => {
    const id = MOCK_WORKSHOPS[1].id;
    const { name, standardLeadDays } = NEW;
    const body = { version: 0, name, standardLeadDays, printMethods: [] };
    expect(await updateWorkshop({ id, body })).toMatchObject({ name, version: 1 });
    expect(await codeOf(updateWorkshop({ id, body }))).toBe("OPTIMISTIC_LOCK");
    expect((await deactivateWorkshop({ id, version: 1 })).status).toBe("INACTIVE");
    expect((await activateWorkshop({ id, version: 2 })).status).toBe("ACTIVE");
  });
});
