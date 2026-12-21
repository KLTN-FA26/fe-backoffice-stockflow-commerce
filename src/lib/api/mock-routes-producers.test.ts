/**
 * Mock danh mục đơn vị sản xuất — chạy qua axios thật + `features/producer/api.ts` (parse đúng hình BE): quyền, lọc,
 * 404, tạo (400 thiếu địa chỉ, 409 trùng mã), sửa (409 OPTIMISTIC_LOCK).
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createProducer,
  getProducer,
  listProducers,
  updateProducer,
} from "@/features/producer/api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { fetchProducerDirectory } from "@/lib/references/producer-options";

import { activateMockAdapter } from "./mock-adapter";
import { resetMockProducers } from "./mock-routes-producers";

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

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

const NEW_BODY = {
  code: "in-moi",
  name: "Xưởng in Mới",
  address: "Thủ Đức, TP.HCM",
  latitude: 10.85,
  longitude: 106.77,
  channel: "PDF" as const,
  standardLeadDays: 10,
  printMethods: [],
};

beforeAll(() => {
  activateMockAdapter();
  // the adapter answers 5% of calls with a random 500 when Math.random() < 0.05: never here
  vi.spyOn(Math, "random").mockReturnValue(0.05);
});
// Điều phối sản xuất có sales-producers READ / CREATE / UPDATE
beforeEach(() => actAs("USER-PC-01"));
afterEach(() => resetMockProducers());
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("GET /producers", () => {
  it("trang theo tên, lọc trạng thái và từ khoá; ô chọn đọc được danh bạ", async () => {
    const all = await listProducers({ page: 0 });
    expect(all.items.map((p) => p.name)).toEqual(
      [...all.items.map((p) => p.name)].sort((a, b) => a.localeCompare(b, "vi")),
    );
    expect(all.items.find((p) => p.code === "INA")?.printMethods.map((m) => m.code)).toEqual([
      "SCREEN",
      "FLEXO",
    ]);
    const active = await listProducers({ page: 0, status: "ACTIVE" });
    expect(active.items.every((p) => p.status === "ACTIVE")).toBe(true);
    expect((await listProducers({ page: 0, q: "bảo" })).items.map((p) => p.code)).toEqual(["INB"]);
    expect((await fetchProducerDirectory()).length).toBe(all.items.length);
  });

  it("thiếu sales-producers:READ → 403; id lạ → 404 PRODUCER_NOT_FOUND", async () => {
    expect((await captureError(getProducer("nope"))).code).toBe("PRODUCER_NOT_FOUND");
    actAs("NOBODY");
    expect((await captureError(listProducers({ page: 0 }))).status).toBe(403);
  });
});

describe("POST / PUT /producers", () => {
  it("tạo: mã viết hoa, 409 khi trùng, 400 khi thiếu địa chỉ", async () => {
    const created = await createProducer(NEW_BODY);
    expect(created).toMatchObject({ code: "IN-MOI", status: "ACTIVE", version: 0 });
    expect((await getProducer(created.id)).address).toBe("Thủ Đức, TP.HCM");
    expect((await captureError(createProducer(NEW_BODY))).code).toBe("PRODUCER_CODE_TAKEN");
    const missing = await captureError(createProducer({ ...NEW_BODY, code: "IN-X", address: "" }));
    expect(missing).toMatchObject({ status: 400, code: "VALIDATION_FAILED" });
  });

  it("sửa: tăng version, giữ mã; version cũ → 409 OPTIMISTIC_LOCK", async () => {
    const current = await getProducer("producer-mock-b");
    const body = { ...NEW_BODY, code: undefined, name: "Bảo Minh 2", status: "INACTIVE" as const };
    const updated = await updateProducer({
      id: current.id,
      body: { ...body, version: current.version },
    });
    expect(updated).toMatchObject({
      code: "INB",
      name: "Bảo Minh 2",
      status: "INACTIVE",
      version: 1,
    });
    const stale = await captureError(
      updateProducer({ id: current.id, body: { ...body, version: current.version } }),
    );
    expect(stale.code).toBe("OPTIMISTIC_LOCK");
  });
});
