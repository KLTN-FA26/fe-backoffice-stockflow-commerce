import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { plateSetDto, plateSetPageDto, plateSettingDto } from "@/features/plate-set/schemas";
import { printMethodListSchema } from "@/features/print-method/schemas";
import { printMethodChoiceListDto } from "@/features/producer/schemas";

import { resolveMockRoute } from "./mock-adapter";
import { resetMockPlateSets } from "./mock-plate-set-store";
import { registerPlateSetMockRoutes } from "./mock-routes-plate-sets";

import type { AxiosRequestConfig } from "axios";

type Json = Record<string, unknown>;

async function call(method: string, url: string, payload?: unknown) {
  const match = resolveMockRoute(method, url.split("?")[0] ?? url);
  if (!match) throw new Error(`Không có route ${method} ${url}`);
  const config = {
    method,
    url,
    data: payload === undefined ? undefined : JSON.stringify(payload),
    _mockParams: match.params,
  } as AxiosRequestConfig;
  const response = await match.handler(config);
  const body = (response.data ?? {}) as Json;
  return { status: response.status, data: body, error: body.errorCode };
}

const ID = (n: number) => `77777777-7777-4777-8777-${String(n).padStart(12, "0")}`;

beforeAll(() => registerPlateSetMockRoutes());
afterEach(() => resetMockPlateSets());

describe("mock bộ khuôn (hợp đồng BE PlateSetController)", () => {
  it("GET /print-methods: one list that every reader parses (print method screens, producer choice)", async () => {
    const all = printMethodListSchema.parse((await call("GET", "/print-methods")).data);
    expect(all.map((method) => method.code)).toEqual(["SCREEN", "DRY_OFFSET", "OFFSET", "FLEXO"]);
    const active = printMethodChoiceListDto.parse(
      (await call("GET", "/print-methods?status=ACTIVE")).data,
    );
    expect(active).toHaveLength(4);
    expect((await call("GET", "/print-methods?status=INACTIVE")).data).toEqual([]);
  });

  it("danh sách lọc trạng thái Hết hạn, parse đúng schema", async () => {
    const page = plateSetPageDto.parse((await call("GET", "/plate-sets?status=EXPIRED")).data);
    expect(page.items.map((item) => item.skus[0]?.sku)).toEqual(["LY-GIAY-16OZ-NEX"]);
    expect(page.items[0]?.history).toBeUndefined();
  });

  it("lọc sắp hết hạn như BE: bộ đang dùng chưa hết hạn, hạn giữ ≤ hôm nay + N", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-08-15T03:00:00Z"));
    try {
      const skus = async (days: number) =>
        plateSetPageDto
          .parse((await call("GET", `/plate-sets?expiringWithinDays=${days}`)).data)
          .items.map((item) => item.skus[0]?.sku);
      // Bộ 1 và 5 giữ tới 2027-09-02; bộ 2 đã hết hạn, bộ 3 chưa làm, bộ 6 dùng một lần: không tính
      expect(await skus(30)).toEqual(["LY-GIAY-12OZ-NEX", "LY-GIAY-12OZ-NEX-V2"]);
      expect(await skus(7)).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gia hạn: version lệch → 409 OPTIMISTIC_LOCK; đúng version → tăng version", async () => {
    expect(
      (await call("POST", `/plate-sets/${ID(1)}/extension`, { version: 9, units: 10, note: "x" }))
        .error,
    ).toBe("OPTIMISTIC_LOCK");
    const done = await call("POST", `/plate-sets/${ID(1)}/extension`, {
      version: 0,
      units: 10,
      note: "x",
    });
    expect(plateSetDto.parse(done.data).version).toBe(1);
  });

  it("làm lại bộ hết hạn trả bộ mới chưa làm; bộ đang dùng còn hạn → PLATE_SET_STATE_INVALID", async () => {
    const remade = await call("POST", `/plate-sets/${ID(2)}/remake`, {
      version: 0,
      cause: "REMAKE_EXPIRED",
      companyBorne: false,
    });
    const born = plateSetDto.parse(remade.data);
    expect(born.status).toBe("NOT_MADE");
    expect(born.basedOnSetId).toBe(ID(2));
    // In flexo, 4 bản, 500.000 ₫ một bản: BE tự tính, không ai gửi tiền
    expect(born).toMatchObject({ plateCount: 4, unitPrice: 500_000, cost: 2_000_000 });
    const refused = await call("POST", `/plate-sets/${ID(1)}/remake`, {
      version: 0,
      cause: "REMAKE_EXPIRED",
    });
    expect(refused.error).toBe("PLATE_SET_STATE_INVALID");
  });

  it("cài báo trước: 1–365 ngày, version", async () => {
    expect((await call("PUT", "/plate-settings", { version: 0, expiryNoticeDays: 0 })).error).toBe(
      "PLATE_SET_INVALID",
    );
    const saved = plateSettingDto.parse(
      (await call("PUT", "/plate-settings", { version: 0, expiryNoticeDays: 45 })).data,
    );
    expect(saved).toEqual({ expiryNoticeDays: 45, version: 1 });
  });
});
