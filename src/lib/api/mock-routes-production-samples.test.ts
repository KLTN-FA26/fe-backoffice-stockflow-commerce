/**
 * Mock mẫu in theo SKU (D137) — gọi thẳng handler đã đăng ký (body `{ success, data }` / `errorCode`), kiểm hợp đồng BE
 * `ProductionSampleRoundController` / `ProductionSampleQueueController` và luật `SampleRounds#open` / `#addMedia`, rồi
 * parse bằng schema của feature (màn đọc được đúng thứ mock trả).
 */

import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { PRODUCTION_SAMPLE_API } from "@/constants";

import { useAuthStore } from "@/lib/auth/auth-store";

import { dispatchDto } from "@/features/production-order/dispatch-schemas";
import { mailFailureNotices } from "@/features/production-order/mail-selectors";
import { sampleQueuePageDto } from "@/features/production-order/sample-queue-schemas";
import { sampleRoundsDto } from "@/features/production-order/sample-schemas";
import { productionOrderDto } from "@/features/production-order/schemas";

import { resolveMockRoute } from "./mock-adapter";
import { MOCK_PRODUCERS, resetSampleStore } from "./mock-production-sample-store";
import { registerOrderActionMockRoutes } from "./mock-routes-orders-actions";
import { registerProductionSampleMockRoutes } from "./mock-routes-production-samples";

import type { AxiosRequestConfig } from "axios";

type Json = Record<string, unknown>;

async function call(method: string, url: string, payload?: unknown) {
  const match = resolveMockRoute(method, url);
  if (!match) throw new Error(`Không có route ${method} ${url}`);
  const config = {
    method,
    url,
    data: payload === undefined || payload instanceof Blob ? payload : JSON.stringify(payload),
    _mockParams: match.params,
  } as AxiosRequestConfig;
  const response = await match.handler(config);
  const body = (response.data ?? {}) as Json;
  return { status: response.status, data: (body.data ?? body) as Json, error: body.errorCode };
}

const rounds = async (id: string) =>
  sampleRoundsDto.parse((await call("GET", `/production-orders/${id}/sample-rounds`)).data);
const queue = async (query: string) =>
  sampleQueuePageDto.parse((await call("GET", `${PRODUCTION_SAMPLE_API.queue}?${query}`)).data);

/** Khai báo + PUT một tệp; trả uploadId. */
async function upload(orderId: string, name: string) {
  const slot = await call("POST", `/production-orders/${orderId}/sample-rounds/uploads`, {
    fileName: name,
    contentType: "image/jpeg",
    sizeBytes: 10,
    sha256: "x",
  });
  expect(slot.status).toBe(201);
  const put = await call("PUT", String(slot.data.url), new Blob(["x"]));
  expect(put.status).toBe(200);
  return String(slot.data.uploadId);
}

function login(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      username: "t@t.vn",
      fullName: "Test",
      email: "t@t.vn",
      status: "ACTIVE",
      roles: [],
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
  });
}

beforeAll(() => {
  // Như mock-adapter: mẫu in trước module đơn, `/production-orders/sample-queue` không bị `:id` nuốt
  registerProductionSampleMockRoutes();
  registerOrderActionMockRoutes();
  login("USER-ADMIN-01");
});
afterEach(() => resetSampleStore());

describe("hàng chờ Việc mẫu in", () => {
  it("ba ngăn có đơn, xếp theo ngày cần hàng; sample-queue không bị /production-orders/:id nuốt", async () => {
    expect(resolveMockRoute("GET", PRODUCTION_SAMPLE_API.queue)?.params).toEqual({});
    const needs = await queue("state=NEEDS_ROUND");
    const waiting = await queue("state=AWAITING_CUSTOMER");
    const reprint = await queue("state=REPRINT_REQUESTED");
    expect(needs.items.map((i) => i.code)).toHaveLength(1);
    expect(waiting.items.map((i) => i.roundNo)).toEqual([1]);
    const needsMedia = await queue("state=NEEDS_MEDIA");
    expect(needsMedia.items).toHaveLength(1);
    expect(needsMedia.items[0]?.roundNo).toBe(2);
    expect(needsMedia.items[0]?.skus[0]?.hasMedia).toBe(false);
    expect(waiting.items[0]?.daysWaiting).toBe(4);
    expect(reprint.items).toHaveLength(1);
    const dates = waiting.items.map((i) => i.needByDate);
    expect(dates).toEqual([...dates].sort());
    expect((await call("GET", `${PRODUCTION_SAMPLE_API.queue}?state=DONE`)).error).toBe(
      "VALIDATION_FAILED",
    );
  });

  it("không gửi state = mọi trạng thái (ngăn Tất cả), mỗi dòng mang ngăn của nó", async () => {
    const all = await call("GET", PRODUCTION_SAMPLE_API.queue);
    expect(all.error).toBeUndefined();
    const items = sampleQueuePageDto.parse(all.data).items;
    const perState = await Promise.all(
      ["NEEDS_ROUND", "NEEDS_MEDIA", "AWAITING_CUSTOMER", "REPRINT_REQUESTED"].map(
        async (state) => (await queue(`state=${state}`)).items.length,
      ),
    );
    expect(items).toHaveLength(perState.reduce((sum, n) => sum + n, 0));
    expect(new Set(items.map((i) => i.state)).size).toBeGreaterThan(1);
  });

  it("lọc đơn vị cần production-dispatch:READ (else 403 OUT_OF_DATA_SCOPE)", async () => {
    const producer = MOCK_PRODUCERS[1].id;
    const filtered = await queue(`state=AWAITING_CUSTOMER&producerId=${producer}`);
    expect(filtered.items.every((i) => i.producerId === producer)).toBe(true);
    login("USER-SALE-01");
    const refused = await call(
      "GET",
      `${PRODUCTION_SAMPLE_API.queue}?state=NEEDS_ROUND&producerId=${producer}`,
    );
    expect([refused.status, refused.error]).toEqual([403, "OUT_OF_DATA_SCOPE"]);
    login("USER-ADMIN-01");
  });

  it("đơn vị in theo quyền (BE Shown): Sale không thấy mã lẫn tên; QLKD có dispatch:READ thấy cả hai", async () => {
    login("USER-SALE-01");
    const sale = await call("GET", `${PRODUCTION_SAMPLE_API.queue}?state=AWAITING_CUSTOMER`);
    const saleItems = (sale.data.items ?? []) as Json[];
    expect(saleItems.length).toBeGreaterThan(0);
    expect(saleItems.some((i) => "producerId" in i || "producerName" in i)).toBe(false);
    login("USER-SM-01");
    const manager = await queue("state=AWAITING_CUSTOMER");
    expect(manager.items.every((i) => !!i.producerId && !!i.producerName)).toBe(true);
    login("USER-ADMIN-01");
  });
});

describe("vòng mẫu theo SKU", () => {
  it("vòng 1: mỗi tệp một SKU → đơn chờ mẫu; chi tiết đơn parse được", async () => {
    const [item] = (await queue("state=NEEDS_ROUND")).items;
    const id = item?.productionOrderId ?? "";
    expect(productionOrderDto.parse((await call("GET", `/production-orders/${id}`)).data).id).toBe(
      id,
    );
    const view = await rounds(id);
    const lineIds = view.lines.map((l) => l.productionOrderLineId);
    expect(view.lines.every((l) => l.state === "NOT_SHOWN")).toBe(true);
    const base = `/production-orders/${id}/sample-rounds`;
    const uploads = await Promise.all(lineIds.map((_, i) => upload(id, `m${i}.jpg`)));
    if (lineIds.length > 1)
      expect((await call("POST", base, { uploadIds: uploads })).error).toBe("VALIDATION_FAILED");
    expect(
      (
        await call("POST", base, {
          uploadIds: uploads,
          productionOrderLineIds: uploads.map(() => "nope"),
        })
      ).error,
    ).toBe("SAMPLE_ROUND_LINE_NOT_FOUND");
    const opened = await call("POST", base, {
      uploadIds: uploads,
      productionOrderLineIds: lineIds,
    });
    expect(opened.status).toBe(201);
    const after = sampleRoundsDto.parse(opened.data);
    expect(after.status).toBe("SAMPLE_PENDING");
    expect(after.lines.every((l) => l.state === "PENDING")).toBe(true);
    expect(after.rounds[0]?.skus.map((s) => s.media.length)).toEqual(lineIds.map(() => 1));
    expect((await queue("state=NEEDS_ROUND")).items).toHaveLength(0);
  });

  it("vòng in lại chỉ gồm SKU khách gửi trả; vòng cũ còn chờ thì SAMPLE_ROUND_NOT_OPENABLE", async () => {
    const [sentBack] = (await queue("state=REPRINT_REQUESTED")).items;
    const id = sentBack?.productionOrderId ?? "";
    const before = await rounds(id);
    const reprint = before.lines.filter((l) => l.state === "REPRINT_REQUESTED");
    const approved = before.lines.find((l) => l.state === "APPROVED");
    const base = `/production-orders/${id}/sample-rounds`;
    const file = await upload(id, "v2.jpg");
    expect(
      (
        await call("POST", base, {
          uploadIds: [file],
          productionOrderLineIds: [reprint[0]?.productionOrderLineId],
        })
      ).error,
    ).toBe("VALIDATION_FAILED");
    if (approved)
      expect(
        (
          await call("POST", base, {
            uploadIds: [file],
            productionOrderLineIds: [approved.productionOrderLineId],
            reprintReason: "PRINT_DEFECT",
          })
        ).error,
      ).toBe("SAMPLE_ROUND_LINE_NOT_FOUND");
    const opened = await call("POST", base, {
      uploadIds: [file],
      productionOrderLineIds: [reprint[0]?.productionOrderLineId],
      reprintReason: "PRINT_DEFECT",
    });
    const view = sampleRoundsDto.parse(opened.data);
    expect(view.rounds.at(-1)?.skus.map((s) => s.productionOrderLineId)).toEqual(
      reprint.map((l) => l.productionOrderLineId),
    );
    expect(view.rounds.at(-1)?.counted).toBe(false);
    const again = await upload(id, "v3.jpg");
    expect(
      (await call("POST", base, { uploadIds: [again], reprintReason: "PRINT_DEFECT" })).error,
    ).toBe("SAMPLE_ROUND_NOT_OPENABLE");
  });

  it("vòng 2 đang chờ: ảnh chung cũ (không SKU) vẫn đọc được; thêm tệp chỉ cho SKU còn chờ", async () => {
    const waiting = (await queue("state=NEEDS_MEDIA")).items.find((i) => i.roundNo === 2);
    const id = waiting?.productionOrderId ?? "";
    const view = await rounds(id);
    const first = view.rounds[0];
    expect(first?.media.some((m) => !m.productionOrderLineId)).toBe(true);
    const round2 = view.rounds[1];
    const lineId = round2?.skus[0]?.productionOrderLineId ?? "";
    const file = await upload(id, "them.jpg");
    const added = await call(
      "POST",
      `/production-orders/${id}/sample-rounds/${round2?.id ?? ""}/media`,
      { uploadIds: [file], productionOrderLineIds: [lineId] },
    );
    expect(added.status).toBe(200);
    expect(sampleRoundsDto.parse(added.data).rounds[1]?.media).toHaveLength(1);
    expect((await queue("state=NEEDS_MEDIA")).items.some((i) => i.productionOrderId === id)).toBe(
      false,
    );
    expect(
      (await queue("state=AWAITING_CUSTOMER")).items.some((i) => i.productionOrderId === id),
    ).toBe(true);
    const link = await call(
      "GET",
      `/production-orders/${id}/sample-rounds/${first?.id ?? ""}/media/${first?.media[0]?.id ?? ""}/view-url`,
    );
    expect(String(link.data.url)).toMatch(/^data:image\/svg\+xml|^blob:/);
  });
});

describe("nhật ký gửi mail", () => {
  it("mailType + latest[]: mail duyệt mẫu thất bại còn tự gửi lại → banner info", async () => {
    await queue("state=NEEDS_ROUND");
    const dispatch = dispatchDto.parse(
      (await call("GET", "/production-orders/PRD-SAMPLE-5/dispatch")).data,
    );
    expect(dispatch.latest?.map((a) => a.mailType)).toEqual(["SAMPLE_APPROVED", "SENT"]);
    expect(mailFailureNotices(dispatch, "IN_PRODUCTION")).toEqual([
      expect.objectContaining({ tone: "info", canResend: false }),
    ]);
  });

  it("như BE: channel, gaveUp luôn có, theo size; thiếu production-dispatch:READ → 403", async () => {
    await queue("state=NEEDS_ROUND");
    const url = "/production-orders/PRD-SAMPLE-5/dispatch";
    const raw = await call("GET", `${url}?page=0&size=1`);
    const dispatch = dispatchDto.parse(raw.data);
    expect(dispatch.channel).toBe("EMAIL");
    expect("slip" in raw.data).toBe(false);
    expect(dispatch.messages.items).toHaveLength(1);
    expect(dispatch.latest?.every((a) => a.gaveUp === false)).toBe(true);
    login("USER-SALE-01");
    expect((await call("GET", url)).status).toBe(403);
    login("USER-ADMIN-01");
  });
});
