/**
 * Contract mock đặt xe hàng loạt từ file và mã vận đơn do hệ thống cấp (BE `WaybillImportController`, `DispatchController`;
 * docs 09 §4.4, BR-25; NC-1, NC-2, 04/12/2026): chạy handler mock thật qua `resolveMockRoute`, parse bằng schema FE. Không còn
 * `PUT /loads/{id}/waybill`, lịch sử mã, danh mục hãng.
 */

import { beforeEach, describe, expect, it } from "vitest";

import {
  FULFILLMENT_DISPATCH_PERMISSIONS,
  FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS,
} from "@/constants";
import { resolveMockRoute } from "@/lib/api/mock-adapter";
import { resetDispatchMockStore } from "@/lib/api/mock-dispatch-store";
import { luhnDigit } from "@/lib/api/mock-dispatch-waybill-number";
import { freightMock } from "@/lib/api/mock-freight-store";
import { registerDispatchMockRoutes } from "@/lib/api/mock-routes-dispatch";
import { MOCK_USER_GRANTS } from "@/lib/api/mock-user-grants";
import { useAuthStore } from "@/lib/auth/auth-store";

import { beLoadPageSchema, beLoadSchema } from "./load-schemas";
import { beImportWarehousesSchema, beWaybillImportSchema } from "./waybill-schemas";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth";

registerDispatchMockRoutes();

async function call(method: string, url: string, data?: unknown, params?: unknown) {
  const route = resolveMockRoute(method, url);
  if (!route) throw new Error(`Không có route mock ${method} ${url}`);
  const config = {
    url,
    data: data === undefined || data instanceof FormData ? data : JSON.stringify(data),
    params,
    _mockParams: route.params,
  };
  return route.handler(config as AxiosRequestConfig);
}

const DISPATCH = FULFILLMENT_DISPATCH_PERMISSIONS.update;
const IMPORT = FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS;
const STAFF: PermissionCode[] = [DISPATCH, IMPORT.read, IMPORT.create];

function actAs(grants: readonly PermissionCode[]) {
  MOCK_USER_GRANTS["u-test"] = grants;
  useAuthStore.setState({
    user: {
      userId: "u-test",
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
  });
}

const LOADS = "/fulfillment/loads";
const IMPORTS = "/fulfillment/waybill-imports";
// Seed `mock-dispatch-ftl-store.ts`
const PLANNED = "LD-2026-F003";
const BOOKED = "LD-2026-F002";
const LOADING = "LD-2026-F001";
const CANCELLED = "LD-2026-F004";
const OTHER_PLANNED = "LD-2026-F005";
const DISPATCHED = "LD-2026-F006";
/** Mã hệ thống cấp: `SFC-<mã kho>-<YYMMDD>-<3 số>-<số kiểm tra>`. */
const SYSTEM_WAYBILL = /^SFC-[A-Z0-9]+-\d{6}-\d{3}-\d$/;

interface ErrorBody {
  errorCode?: string;
  fieldErrors?: { field: string; message: string }[];
}
const errorBody = (res: { data: unknown }) => res.data as ErrorBody;
const errorCode = (res: { data: unknown }) => errorBody(res).errorCode;
const errorField = (res: { data: unknown }) => errorBody(res).fieldErrors?.[0]?.field;

const readLoad = async (id: string) =>
  beLoadSchema.parse((await call("GET", `${LOADS}/${id}`)).data);
const book = (id: string, body: Record<string, unknown>) =>
  call("POST", `${LOADS}/${id}/booking`, body);
const GOOD = {
  vehiclePlate: "51C-999.99",
  driverName: "Nguyễn Văn A",
  driverPhone: "0901 000 111",
  agreedPrice: 1_500_000,
};

beforeEach(() => {
  resetDispatchMockStore();
  freightMock.booked.clear();
  actAs(STAFF);
});

describe("mock POST /loads/{id}/booking — không hãng, hệ thống cấp mã vận đơn (NC-1, NC-2)", () => {
  it("đặt xe chưa đặt: lưu biển số, tài xế, SĐT, ghi chú; cấp mã vận đơn đúng dạng và số kiểm tra Luhn; trả loại xe + thùng xe của kế hoạch", async () => {
    const before = await readLoad(PLANNED);
    expect(before.waybillNo).toBeUndefined();
    const res = await book(PLANNED, { ...GOOD, note: "Cổng 2" });
    expect(res.status).toBe(200);
    const saved = beLoadSchema.parse(res.data);
    expect(saved).toMatchObject({
      status: "VEHICLE_BOOKED",
      vehiclePlate: "51C-999.99",
      driverName: "Nguyễn Văn A",
      driverPhone: "0901 000 111",
      bookingNote: "Cổng 2",
      bookedPrice: 1_500_000,
    });
    expect(saved.waybillNo).toMatch(SYSTEM_WAYBILL);
    const parts = (saved.waybillNo ?? "").split("-");
    expect(luhnDigit(`${parts[2]}${parts[3]}`)).toBe(Number(parts[4]));
    expect(saved.vehicle).toMatchObject({
      typeCode: "TRUCK-1T25",
      boxLengthMm: 3100,
      boxWidthMm: 1600,
      boxHeightMm: 1600,
      maxPayloadKg: 1250,
    });
    expect(JSON.stringify(res.data)).not.toMatch(/carrier(Id|Name|Code)/);
  });

  it("đặt lại khi còn VEHICLE_BOOKED giữ nguyên mã; huỷ đặt xe xoá mã, đặt lại cấp mã MỚI (số thứ tự không lùi)", async () => {
    const first = beLoadSchema.parse((await book(PLANNED, GOOD)).data);
    const again = beLoadSchema.parse(
      (await book(PLANNED, { ...GOOD, vehiclePlate: "51C-111.11" })).data,
    );
    expect(again.waybillNo).toBe(first.waybillNo);
    expect(again.vehiclePlate).toBe("51C-111.11");

    const cancelled = await call("POST", `${LOADS}/${PLANNED}/booking-cancellation`, {
      reason: "Đổi xe",
    });
    expect(beLoadSchema.parse(cancelled.data)).toMatchObject({ status: "PLANNED" });
    expect((await readLoad(PLANNED)).waybillNo).toBeUndefined();
    const second = beLoadSchema.parse((await book(PLANNED, GOOD)).data);
    expect(second.waybillNo).toMatch(SYSTEM_WAYBILL);
    expect(second.waybillNo).not.toBe(first.waybillNo);
  });

  it("hai chuyến cùng kho cùng ngày: số thứ tự tăng dần, mã không trùng", async () => {
    const [a, b] = [
      beLoadSchema.parse((await book(PLANNED, GOOD)).data),
      beLoadSchema.parse((await book(OTHER_PLANNED, GOOD)).data),
    ];
    expect(a.waybillNo).not.toBe(b.waybillNo);
    const seq = (no?: string | null) => Number((no ?? "").split("-")[3]);
    expect(seq(b.waybillNo)).toBe(seq(a.waybillNo) + 1);
  });

  it.each([
    ["vehiclePlate", { vehiclePlate: "" }],
    ["driverName", { driverName: " " }],
    ["driverPhone", { driverPhone: "" }],
    ["agreedPrice", { agreedPrice: undefined }],
    ["agreedPrice", { agreedPrice: -1 }],
    ["note", { note: "x".repeat(501) }],
  ])("thiếu / sai %s → 400 VALIDATION_FAILED nêu đúng ô", async (field, patch) => {
    const res = await book(PLANNED, { ...GOOD, ...patch });
    expect(res.status).toBe(400);
    expect(errorCode(res)).toBe("VALIDATION_FAILED");
    expect(errorField(res)).toBe(field);
    expect((await readLoad(PLANNED)).status).toBe("PLANNED");
  });

  it("carrierId gửi thừa (client cũ) bị bỏ qua; chuyến đã đang xếp / đã rời kho / đã huỷ → 409 INVALID_LOAD_TRANSITION", async () => {
    const res = await book(PLANNED, { ...GOOD, carrierId: "car-x" });
    expect(res.status).toBe(200);
    for (const id of [LOADING, DISPATCHED, CANCELLED]) {
      const refused = await book(id, GOOD);
      expect(refused.status, id).toBe(409);
      expect(errorCode(refused), id).toBe("INVALID_LOAD_TRANSITION");
    }
  });

  it("đã bỏ PUT /loads/{id}/waybill, GET /loads/{id}/waybill-history và mọi route /carriers", () => {
    expect(resolveMockRoute("PUT", `${LOADS}/${BOOKED}/waybill`)).toBeFalsy();
    expect(resolveMockRoute("GET", `${LOADS}/${BOOKED}/waybill-history`)).toBeFalsy();
    expect(resolveMockRoute("GET", "/fulfillment/carriers")).toBeFalsy();
    expect(resolveMockRoute("POST", "/fulfillment/carriers")).toBeFalsy();
  });

  it("danh sách chuyến không còn lọc carrierId; tìm theo mã vận đơn tìm ra chuyến; mã đúng dạng sai số kiểm tra → 400 WAYBILL_CHECK_DIGIT_INVALID", async () => {
    const saved = beLoadSchema.parse((await book(PLANNED, GOOD)).data);
    const found = beLoadPageSchema.parse(
      (await call("GET", LOADS, undefined, { search: saved.waybillNo })).data,
    );
    expect(found.items.map((row) => row.code)).toEqual([PLANNED]);
    expect(JSON.stringify(found)).not.toMatch(/carrier/);

    const parts = (saved.waybillNo ?? "").split("-");
    parts[4] = String((Number(parts[4]) + 1) % 10);
    const wrong = await call("GET", LOADS, undefined, { search: parts.join("-") });
    expect(wrong.status).toBe(400);
    expect(errorCode(wrong)).toBe("WAYBILL_CHECK_DIGIT_INVALID");
    // Mã dạng cũ không bị kiểm số kiểm tra
    expect((await call("GET", LOADS, undefined, { search: "GHN-250000" })).status).toBe(200);
  });
});

/* ── Nhập file ───────────────────────────────────────────────────────── */

async function readBytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(reader.result instanceof ArrayBuffer ? reader.result : new ArrayBuffer(0));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

async function readText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

/** Dòng tiêu đề lấy từ chính file mẫu của mock, để file thử luôn đúng cột. */
async function templateHeader(): Promise<string> {
  const res = await call("GET", `${IMPORTS}/template`);
  return (await readText(res.data as Blob)).replace(/^\uFEFF/, "").split("\n")[0] ?? "";
}

function upload(content: string, name = "dat-xe.csv"): FormData {
  const form = new FormData();
  form.append("file", new File([content], name, { type: "text/csv" }));
  return form;
}

/** Dòng 1 là tiêu đề, dữ liệu từ dòng 2 (số dòng Excel). */
async function csv(...rows: string[]): Promise<string> {
  return [await templateHeader(), ...rows].join("\n");
}

const preview = async (content: string) => call("POST", `${IMPORTS}/preview`, upload(content));
const importFile = async (content: string, overwriteLines?: string) =>
  call("POST", IMPORTS, upload(content), overwriteLines ? { overwriteLines } : undefined);

describe("mock file mẫu đặt xe hàng loạt", () => {
  it("trả file CSV UTF-8 có BOM với dòng tiêu đề năm cột và không có dòng dữ liệu", async () => {
    const res = await call("GET", `${IMPORTS}/template`);
    expect(res.status).toBe(200);
    expect(res.data).toBeInstanceOf(Blob);
    // FileReader.readAsText bỏ BOM khi giải mã, nên kiểm trên byte
    const bytes = new Uint8Array(await readBytes(res.data as Blob));
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const lines = (await readText(res.data as Blob)).split("\n").filter(Boolean);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.split(",")).toHaveLength(5);
  });
});

describe("mock kho được chọn khi đặt xe từ file (RTM-WBIMPORT-WH)", () => {
  it("trả danh sách kho đúng schema FE cho người có quyền nhập, 403 cho người chỉ có quyền xem", async () => {
    actAs(STAFF);
    const res = await call("GET", `${IMPORTS}/warehouses`);
    expect(res.status).toBe(200);
    const warehouses = beImportWarehousesSchema.parse(res.data);
    expect(warehouses.length).toBeGreaterThan(0);
    expect(warehouses.every((w) => w.warehouseId && w.name)).toBe(true);

    actAs([IMPORT.read]);
    expect((await call("GET", `${IMPORTS}/warehouses`)).status).toBe(403);
  });
});

describe("mock xem trước đặt xe từ file — từng dòng NEW / OVERWRITE / SAME / ERROR", () => {
  it("mẫu có năm cột (mã chuyến, biển số, tài xế, SĐT, giá) và không có cột mã vận đơn", async () => {
    const header = await templateHeader();
    expect(header.split(",")).toHaveLength(5);
    expect(header).not.toMatch(/vận đơn/i);
    expect(header).toMatch(/Giá/);
  });

  it("mỗi dòng một kết quả kèm lý do, số dòng là số dòng trong file; không ghi gì và không cấp mã", async () => {
    await book(PLANNED, GOOD);
    const planned = await readLoad(PLANNED);
    const content = await csv(
      `${BOOKED},51D-1,Tài A,0901,1.500.000`, // 2: OVERWRITE (F002 đã đặt, thông tin khác)
      `${PLANNED},${GOOD.vehiclePlate},${GOOD.driverName},${GOOD.driverPhone},1500000`, // 3: SAME
      "LD-2026-F001x,51D-1,Tài A,0901,1000", // 4: LOAD_NOT_FOUND
      "", // 5 (bỏ qua, vẫn tính số dòng)
      `${DISPATCHED},51D-1,Tài A,0901,1000`, // 6: LOAD_REPEATED (còn ở dòng 12 — BE đánh dấu MỌI dòng lặp)
      `${OTHER_PLANNED},51D-2,Tài B,0902,2.000.000`, // 7: NEW
      `${CANCELLED},51D-1,Tài A,0901,1000`, // 8: LOAD_CANCELLED
      `${LOADING},51D-1,Tài A,0901,1000`, // 9: LOAD_LOADING
      `,51D-1,Tài A,0901,1000`, // 10: MISSING_FIELDS
      `${BOOKED}2,${"9".repeat(21)},Tài A,0901,1000`, // 11: INVALID_VEHICLE_DETAILS — chuyến không có nhưng ô sai bị báo trước
      `${DISPATCHED},51D-1,Tài A,0901,1000`, // 12: LOAD_REPEATED
      `${BOOKED}3,51D-1,Tài A,0901,12ab`, // 13: INVALID_PRICE
    );
    const res = await preview(content);
    expect(res.status).toBe(200);
    const parsed = beWaybillImportSchema.parse(res.data);
    expect(parsed.importId).toBeUndefined();
    const byLine = new Map(parsed.lines.map((l) => [l.line, l]));
    expect(parsed.rowsTotal).toBe(11);
    // Dòng hợp lệ (đặt mới / không đổi / sẽ ghi đè) = không lỗi, như BE `Verdict.applies()`
    expect(parsed.rowsApplied).toBe(3);
    expect(byLine.get(2)).toMatchObject({
      outcome: "OVERWRITE",
      loadCode: BOOKED,
      vehiclePlate: "51D-1",
      driverName: "Tài A",
      driverPhone: "0901",
      agreedPrice: "1.500.000",
      loadId: BOOKED,
    });
    expect(byLine.get(3)?.outcome).toBe("SAME");
    expect(byLine.get(7)).toMatchObject({ outcome: "NEW", loadId: OTHER_PLANNED });
    // Xem trước một chuyến chưa đặt: chưa có mã vận đơn
    expect(byLine.get(7)?.waybillNo).toBeUndefined();
    const problems: Record<number, string> = {
      4: "LOAD_NOT_FOUND",
      6: "LOAD_REPEATED",
      8: "LOAD_CANCELLED",
      9: "LOAD_LOADING",
      10: "MISSING_FIELDS",
      11: "INVALID_VEHICLE_DETAILS",
      12: "LOAD_REPEATED",
      13: "INVALID_PRICE",
    };
    for (const [line, problem] of Object.entries(problems)) {
      expect(byLine.get(Number(line)), `dòng ${line}`).toMatchObject({ outcome: "ERROR", problem });
    }
    expect(parsed.rowsRejected).toBe(Object.keys(problems).length);
    // Xem trước không ghi gì
    expect((await readLoad(OTHER_PLANNED)).status).toBe("PLANNED");
    expect((await readLoad(PLANNED)).waybillNo).toBe(planned.waybillNo);
  });
});

describe("mock nhập file đặt xe — áp dòng hợp lệ, hệ thống cấp mã, ghi đè chỉ khi xác nhận (BR-25)", () => {
  const rows = [
    `${OTHER_PLANNED},51D-100,Tài A,0901,1000000`, // 2: NEW (chuyến chưa đặt)
    `${BOOKED},51D-200,Tài B,0902,2000000`, // 3: OVERWRITE (F002 đã đặt)
    `${LOADING},51D-300,Tài C,0903,3000000`, // 4: LOAD_LOADING
  ];

  it("không có overwriteLines: dòng NEW đặt xe + nhận mã hệ thống cấp, ghi đè thành lỗi OVERWRITE_NOT_CONFIRMED; trả 201 kèm importId", async () => {
    const bookedBefore = await readLoad(BOOKED);
    const res = await importFile(await csv(...rows));
    expect(res.status).toBe(201);
    const result = beWaybillImportSchema.parse(res.data);
    expect(result.importId).toEqual(expect.any(String));
    expect(result).toMatchObject({ rowsTotal: 3, rowsApplied: 1, rowsRejected: 2 });
    expect(result.lines.map((l) => [l.line, l.outcome, l.problem])).toEqual([
      [2, "NEW", undefined],
      [3, "ERROR", "OVERWRITE_NOT_CONFIRMED"],
      [4, "ERROR", "LOAD_LOADING"],
    ]);
    // Dòng đã đặt: kết quả mang đúng mã hệ thống vừa cấp
    expect(result.lines[0]?.waybillNo).toMatch(SYSTEM_WAYBILL);
    const booked = await readLoad(OTHER_PLANNED);
    expect(booked).toMatchObject({
      status: "VEHICLE_BOOKED",
      vehiclePlate: "51D-100",
      driverName: "Tài A",
      driverPhone: "0901",
      bookedPrice: 1_000_000,
      waybillNo: result.lines[0]?.waybillNo,
    });
    // Dòng ghi đè chưa xác nhận: chuyến không đổi
    expect(await readLoad(BOOKED)).toMatchObject({
      vehiclePlate: bookedBefore.vehiclePlate,
      waybillNo: bookedBefore.waybillNo,
    });
  });

  it("overwriteLines=3 áp dòng ghi đè đã tick: thông tin + giá đổi, mã vận đơn giữ nguyên; dòng đã giống thành SAME", async () => {
    await importFile(await csv(...rows));
    const before = await readLoad(BOOKED);
    const res = await importFile(await csv(...rows), "3");
    const result = beWaybillImportSchema.parse(res.data);
    expect(result).toMatchObject({ rowsApplied: 1, rowsRejected: 1 });
    expect(result.lines.map((l) => [l.line, l.outcome])).toEqual([
      [2, "SAME"],
      [3, "OVERWRITE"],
      [4, "ERROR"],
    ]);
    const after = await readLoad(BOOKED);
    expect(after).toMatchObject({
      vehiclePlate: "51D-200",
      driverName: "Tài B",
      bookedPrice: 2_000_000,
      waybillNo: before.waybillNo,
    });
    expect(after.version).toBe(before.version + 1);
  });

  it("overwriteLines chỉ áp đúng số dòng nêu: nêu dòng khác thì dòng ghi đè vẫn bị từ chối; nhiều số cách nhau dấu phẩy; rác bị bỏ qua", async () => {
    const wrong = beWaybillImportSchema.parse((await importFile(await csv(...rows), "2")).data);
    expect(wrong.lines.find((l) => l.line === 3)).toMatchObject({
      outcome: "ERROR",
      problem: "OVERWRITE_NOT_CONFIRMED",
    });
    const ok = beWaybillImportSchema.parse((await importFile(await csv(...rows), "2,abc,3")).data);
    expect(ok.lines.find((l) => l.line === 3)).toMatchObject({ outcome: "OVERWRITE" });
    expect((await readLoad(BOOKED)).vehiclePlate).toBe("51D-200");
  });

  it("file dùng dấu chấm phẩy làm phân cách (Excel VN) vẫn đọc đúng", async () => {
    const header = (await templateHeader()).split(",").join(";");
    const parsed = beWaybillImportSchema.parse(
      (await preview(`${header}\n${OTHER_PLANNED};51D-9;Tài B;0902;1500000`)).data,
    );
    expect(parsed.lines[0]).toMatchObject({
      outcome: "NEW",
      vehiclePlate: "51D-9",
      driverName: "Tài B",
      agreedPrice: "1500000",
    });
  });
});

describe("mock file nhập không đọc được → 400 WAYBILL_IMPORT_INVALID_FILE", () => {
  it("không có file, file rỗng, chỉ có tiêu đề, quá 1 MB, quá 1000 dòng — cả xem trước lẫn nhập", async () => {
    const empty = new FormData();
    const tooMany = await csv(...Array.from({ length: 1001 }, (_, i) => `LD-X${i},P,D,0,1`));
    const cases: [string, FormData][] = [
      ["không file", empty],
      ["rỗng", upload("")],
      ["chỉ tiêu đề", upload(await templateHeader())],
      ["quá 1 MB", upload(`${await templateHeader()}\n${"x".repeat(1024 * 1024)}`)],
      ["quá 1000 dòng", upload(tooMany)],
    ];
    for (const [name, form] of cases) {
      for (const url of [`${IMPORTS}/preview`, IMPORTS]) {
        const res = await call("POST", url, form);
        expect(res.status, `${name} ${url}`).toBe(400);
        expect(errorCode(res), `${name} ${url}`).toBe("WAYBILL_IMPORT_INVALID_FILE");
      }
    }
  });
});
