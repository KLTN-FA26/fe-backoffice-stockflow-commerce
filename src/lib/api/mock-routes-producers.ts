/**
 * Mock danh mục đơn vị sản xuất (BE `ProducerController`, kltn-docs 17 §4.3; HOP-DONG-API §9) — màn danh mục, ô chọn
 * đơn vị ở lập / sửa Đơn sản xuất (`lib/references/producer-options`):
 *
 * - GET /producers?q&status&page&size — `sales-producers:READ`; tìm trong mã / tên, sắp theo tên.
 * - GET /producers/:id — 404 PRODUCER_NOT_FOUND.
 * - POST /producers — `:CREATE`; 400 VALIDATION_FAILED (tên, địa chỉ + toạ độ, mã, email khi kênh EMAIL); 409
 *   PRODUCER_CODE_TAKEN; 201.
 * - PUT /producers/:id {…, status, version} — `:UPDATE`; mã không đổi; 409 OPTIMISTIC_LOCK.
 *
 * ASSUMPTION (mock-only): id / mã / tên hai đơn vị đầu trùng `MOCK_PRICING_PRODUCERS` để màn xin giá và danh mục nói cùng
 * một xưởng; cách in lấy từ `MOCK_PRINT_METHODS`.
 */

import { PRODUCER_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { MOCK_PRINT_METHODS } from "./mock-print-methods";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
} from "./mock-route-utils";
import { hasMockPermission } from "./mock-routes-order-schedule";

interface MockProducerMethod {
  id: string;
  minOrderQuantity: number | null;
  leadTimeDays: number | null;
}

export interface MockProducer {
  id: string;
  code: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  contactName: string | null;
  contactPhone: string | null;
  email: string | null;
  channel: "EMAIL" | "PDF";
  standardLeadDays: number;
  status: "ACTIVE" | "INACTIVE";
  note: string | null;
  version: number;
  printMethods: MockProducerMethod[];
}

const methodId = (code: string) => MOCK_PRINT_METHODS.find((m) => m.code === code)?.id ?? code;
const method = (
  code: string,
  minOrderQuantity: number | null = null,
  leadTimeDays: number | null = null,
) => ({
  id: methodId(code),
  minOrderQuantity,
  leadTimeDays,
});

function seed(): MockProducer[] {
  return [
    {
      id: "producer-mock-a",
      code: "INA",
      name: "Xưởng in An Phát",
      address: "KCN Sóng Thần, Dĩ An, Bình Dương",
      latitude: 10.8939,
      longitude: 106.7552,
      contactName: "Chị Hạnh",
      contactPhone: "0909123456",
      email: "don@anphat.vn",
      channel: "EMAIL",
      standardLeadDays: 14,
      status: "ACTIVE",
      note: null,
      version: 0,
      printMethods: [method("SCREEN"), method("FLEXO", 5000, 10)],
    },
    {
      id: "producer-mock-b",
      code: "INB",
      name: "Xưởng in Bảo Minh",
      address: "KCN Đức Hòa 1, Đức Hòa, Long An",
      latitude: 10.8783,
      longitude: 106.4198,
      contactName: "Anh Tuấn",
      contactPhone: "0912345678",
      email: "sanxuat@baominh.vn",
      channel: "EMAIL",
      standardLeadDays: 12,
      status: "ACTIVE",
      note: null,
      version: 0,
      printMethods: [method("OFFSET"), method("DRY_OFFSET")],
    },
    {
      id: "producer-mock-c",
      code: "IN-MINHPHAT",
      name: "In Minh Phát",
      address: "KCN Quang Minh, Mê Linh, Hà Nội",
      latitude: 21.180561,
      longitude: 105.76239,
      contactName: "Chị Lan",
      contactPhone: "0987654321",
      email: null,
      channel: "PDF",
      standardLeadDays: 14,
      status: "ACTIVE",
      note: "Nhận in lụa, flexo",
      version: 0,
      printMethods: [method("SCREEN"), method("FLEXO")],
    },
    {
      id: "producer-mock-d",
      code: "IN-HAAN",
      name: "In Hà An",
      address: null,
      latitude: null,
      longitude: null,
      contactName: null,
      contactPhone: null,
      email: "hoan@haan.vn",
      channel: "EMAIL",
      standardLeadDays: 20,
      status: "INACTIVE",
      note: "Ngừng nhận đơn",
      version: 1,
      printMethods: [],
    },
  ];
}

let producers: MockProducer[] = seed();

/** Về seed — test gọi sau mỗi ca. */
export function resetMockProducers(): void {
  producers = seed();
}

/** BE `ProducerResponse`: cách in kèm mã / tên / trạng thái; số hiệu lực = số đơn vị khai, không thì theo cách in. */
function responseOf(producer: MockProducer) {
  return {
    ...producer,
    printMethods: producer.printMethods.map((own) => {
      const known = MOCK_PRINT_METHODS.find((m) => m.id === own.id);
      return {
        id: own.id,
        code: known?.code ?? own.id,
        name: known?.name ?? own.id,
        status: known?.status ?? "ACTIVE",
        minOrderQuantity: own.minOrderQuantity,
        leadTimeDays: own.leadTimeDays,
        effectiveMinOrderQuantity: own.minOrderQuantity,
        effectiveLeadTimeDays: own.leadTimeDays,
      };
    }),
  };
}

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");
const notFound = () => fail(404, "PRODUCER_NOT_FOUND", "Producer not found");
const CODE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/;

const optionalText = (value: unknown) => text(value) || null;
const optionalInt = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) ? value : null;

/** Kiểm body như `ProducerRequest`; trả lỗi đầu tiên (field, message) hoặc null. */
function invalidField(body: Record<string, unknown>, creating: boolean): [string, string] | null {
  if (creating && !CODE.test(text(body.code))) return ["code", "must match the code format"];
  if (!text(body.name)) return ["name", "must not be blank"];
  const address = text(body.address);
  if (!address || address.length > 500) return ["address", "size must be between 1 and 500"];
  if (typeof body.latitude !== "number" || typeof body.longitude !== "number")
    return ["latitude", "must not be null"];
  if (body.channel !== "EMAIL" && body.channel !== "PDF") return ["channel", "must not be null"];
  if (body.channel === "EMAIL" && !text(body.email)) return ["email", "required for channel EMAIL"];
  if (!creating && body.status !== "ACTIVE" && body.status !== "INACTIVE")
    return ["status", "must not be null"];
  return null;
}

function methodsOf(body: Record<string, unknown>): MockProducerMethod[] {
  const raw = Array.isArray(body.printMethods) ? (body.printMethods as unknown[]) : [];
  return raw
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object")
    .map((entry) => ({
      id: text(entry.id),
      minOrderQuantity: optionalInt(entry.minOrderQuantity),
      leadTimeDays: optionalInt(entry.leadTimeDays),
    }))
    .filter((entry) => entry.id !== "");
}

function fieldsOf(body: Record<string, unknown>) {
  return {
    name: text(body.name),
    address: text(body.address),
    latitude: body.latitude as number,
    longitude: body.longitude as number,
    contactName: optionalText(body.contactName),
    contactPhone: optionalText(body.contactPhone),
    email: optionalText(body.email),
    channel: body.channel as MockProducer["channel"],
    standardLeadDays: optionalInt(body.standardLeadDays) ?? 14,
    note: optionalText(body.note),
    printMethods: methodsOf(body),
  };
}

export function registerProducerMockRoutes(): void {
  registerMockRoute("GET", "/producers", async (config) => {
    if (!(await hasMockPermission(PRODUCER_PERMISSIONS.read))) return forbidden();
    const params = queryOf(config);
    const q = params.get("q")?.trim().toLowerCase();
    const status = params.get("status");
    const page = Math.max(0, Number(params.get("page")) || 0);
    const size = Math.max(1, Number(params.get("size")) || 20);
    const rows = producers
      .filter((p) => !q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
      .filter((p) => !status || p.status === status)
      .sort((left, right) => left.name.localeCompare(right.name, "vi"))
      .map(responseOf);
    return ok(pageOf(rows, page, size));
  });

  registerMockRoute("GET", "/producers/:id", async (config) => {
    if (!(await hasMockPermission(PRODUCER_PERMISSIONS.read))) return forbidden();
    const producer = producers.find((p) => p.id === pathParams(config).id);
    return producer ? ok(responseOf(producer)) : notFound();
  });

  registerMockRoute("POST", "/producers", async (config) => {
    if (!(await hasMockPermission(PRODUCER_PERMISSIONS.create))) return forbidden();
    const body = bodyOf(config);
    const invalid = invalidField(body, true);
    if (invalid)
      return fail(400, "VALIDATION_FAILED", "Validation failed", [
        { field: invalid[0], message: invalid[1] },
      ]);
    const code = text(body.code).toUpperCase();
    if (producers.some((p) => p.code === code))
      return fail(409, "PRODUCER_CODE_TAKEN", "Producer code already exists");
    const created: MockProducer = {
      id: `producer-mock-${Date.now().toString(36)}-${producers.length}`,
      code,
      ...fieldsOf(body),
      status: "ACTIVE",
      version: 0,
    };
    producers = [...producers, created];
    return ok(responseOf(created), 201);
  });

  registerMockRoute("PUT", "/producers/:id", async (config) => {
    if (!(await hasMockPermission(PRODUCER_PERMISSIONS.update))) return forbidden();
    const current = producers.find((p) => p.id === pathParams(config).id);
    if (!current) return notFound();
    const body = bodyOf(config);
    const invalid = invalidField(body, false);
    if (invalid)
      return fail(400, "VALIDATION_FAILED", "Validation failed", [
        { field: invalid[0], message: invalid[1] },
      ]);
    if (body.version !== current.version) return optimisticLock();
    const updated: MockProducer = {
      ...current,
      ...fieldsOf(body),
      status: body.status as MockProducer["status"],
      version: current.version + 1,
    };
    producers = producers.map((p) => (p.id === current.id ? updated : p));
    return ok(responseOf(updated));
  });
}
