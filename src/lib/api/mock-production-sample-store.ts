/**
 * Mock store — Đơn sản xuất cần khách duyệt mẫu in theo từng SKU (D137; BE `ProductionSampleService`, `SampleRounds`,
 * V20270305000100). Đơn mock thường (`mockProductionOrders`) không có cờ duyệt mẫu; store này dựng thêm vài Đơn sản xuất
 * (đợt giao thứ hai của đơn bán có sẵn) phủ đủ ba ngăn của "Việc mẫu in" và một đơn đã duyệt đủ. Chúng chỉ mở được theo id
 * (`findMockProductionOrder`) và qua hàng chờ — không thêm vào danh sách `GET /production-orders` (test đơn bán cũ giữ nguyên).
 * ASSUMPTION (mock-only): tên SKU = mã SKU; khách = người nhận của đơn bán; hai đơn vị sản xuất cố định.
 */

import type { MockProductionOrder } from "./mock-routes-orders-actions";

export type MockSampleResult = "APPROVED" | "REPRINT_REQUESTED";
export type MockReprintReason = "PRINT_DEFECT" | "CUSTOMER_CHANGE";

export interface MockSampleMedia {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  video: boolean;
  uploadedAt: string;
  /** Null = ảnh chung của vòng cũ (trước D137). */
  productionOrderLineId: string | null;
  blob?: Blob;
}

export interface MockSampleLine {
  productionOrderLineId: string;
  sku: string;
  result: MockSampleResult | null;
  customerNote: string | null;
  answeredAt: string | null;
}

export interface MockSampleRound {
  id: string;
  roundNo: number;
  reprintReason: MockReprintReason | null;
  physicalSampleSentOn: string | null;
  openedBy: string;
  openedAt: string;
  lines: MockSampleLine[];
  media: MockSampleMedia[];
}

export interface MockSampleOrder extends MockProductionOrder {
  deliveryBatchId: string;
  customerId: string | null;
  customerName: string | null;
  producerId: string;
  producerName: string;
  producerCode: string;
  sampleRequiredByDefault: boolean;
  drawnUpBy: string;
  sentAt: string;
  /** Lúc đơn vị sản xuất nhận đơn — mốc "đang chờ" của ngăn Cần mở vòng. */
  acceptedAt: string;
  freeSampleRounds: number;
}

export interface MockSampleSeed {
  row: MockProductionOrder;
  customerId: string | null;
  customerName: string | null;
  deliveryBatchId: string;
}

export interface MockSampleUpload {
  orderId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  blob: Blob | null;
  /** Vòng đã gắn tệp này — gửi lại cùng uploadIds thì trả lại như cũ (BE replay). */
  roundId: string | null;
}

export const MOCK_COORDINATOR_ID = "11111111-1111-4111-8111-111111111111";
export const MOCK_PRODUCERS = [
  { id: "33333333-3333-4333-8333-333333333301", code: "XBD", name: "Xưởng in Bình Dương" },
  { id: "33333333-3333-4333-8333-333333333302", code: "BBLA", name: "In bao bì Long An" },
] as const;

const DAY = 86_400_000;
const state = {
  orders: new Map<string, MockSampleOrder>(),
  rounds: new Map<string, MockSampleRound[]>(),
  uploads: new Map<string, MockSampleUpload>(),
  seeded: false,
};

export const sampleUploads = state.uploads;
export const sampleOrders = (): MockSampleOrder[] => [...state.orders.values()];
export const sampleOrderOf = (id: string) => state.orders.get(id);
export const roundsOf = (id: string): MockSampleRound[] => state.rounds.get(id) ?? [];
export const saveRounds = (id: string, rounds: MockSampleRound[]) => state.rounds.set(id, rounds);

export function resetSampleStore(): void {
  state.orders.clear();
  state.rounds.clear();
  state.uploads.clear();
  state.seeded = false;
}

const iso = (offsetDays: number, now: number) => new Date(now + offsetDays * DAY).toISOString();

function photo(id: string, lineId: string | null, at: string): MockSampleMedia {
  return {
    id,
    fileName: `${id}.jpg`,
    contentType: "image/jpeg",
    sizeBytes: 182_000,
    video: false,
    uploadedAt: at,
    productionOrderLineId: lineId,
  };
}

const line = (
  l: { id: string; sku: string },
  result: MockSampleResult | null,
  at: string | null,
  note: string | null = null,
): MockSampleLine => ({
  productionOrderLineId: l.id,
  sku: l.sku,
  result,
  customerNote: note,
  answeredAt: result ? at : null,
});

/**
 * Năm đơn: cần mở vòng 1 · chờ khách 4 ngày · khách trả 1 SKU in lại · vòng 2 đang chờ (vòng 1 có ảnh chung cũ) · đã duyệt
 * đủ. Đơn bán nhiều dòng in được dùng trước để có đơn nhiều SKU.
 */
export function seedSampleOrders(seeds: readonly MockSampleSeed[], now = Date.now()): void {
  if (state.seeded || seeds.length === 0) return;
  state.seeded = true;
  const bases = [...seeds].sort((a, b) => b.row.lines.length - a.row.lines.length);
  const statuses = [
    "ACCEPTED",
    "SAMPLE_PENDING",
    "SAMPLE_PENDING",
    "SAMPLE_PENDING",
    "IN_PRODUCTION",
  ];
  statuses.forEach((status, n) => {
    const seed = bases[n % bases.length];
    if (!seed) return;
    const id = `PRD-SAMPLE-${n + 1}`;
    const producer = MOCK_PRODUCERS[n % MOCK_PRODUCERS.length] ?? MOCK_PRODUCERS[0];
    const lines = seed.row.lines.map((l, i) => ({
      ...l,
      id: `${id}-L${i + 1}`,
      receivedCartons: 0,
    }));
    const order: MockSampleOrder = {
      ...seed.row,
      id,
      code: seed.row.code.replace(/\d{4}$/, String(n + 2).padStart(4, "0")),
      status:
        status === "ACCEPTED"
          ? "ACCEPTED"
          : status === "IN_PRODUCTION"
            ? "IN_PRODUCTION"
            : "SAMPLE_PENDING",
      sampleApprovalRequired: true,
      needByDate: iso(10 + n * 4, now).slice(0, 10),
      lines,
      deliveryBatchId: seed.deliveryBatchId,
      customerId: seed.customerId,
      customerName: seed.customerName,
      producerId: producer.id,
      producerName: producer.name,
      producerCode: producer.code,
      sampleRequiredByDefault: true,
      drawnUpBy: MOCK_COORDINATOR_ID,
      sentAt: iso(-9, now),
      acceptedAt: iso(-(n + 1), now),
      freeSampleRounds: 2,
    };
    state.orders.set(id, order);
    const [a, b = a] = lines.map((l) => ({ id: l.id, sku: l.sku }));
    if (!a || !b) return;
    const all = (result: MockSampleResult | null, at: string | null) =>
      lines.map((l) => line({ id: l.id, sku: l.sku }, result, at));
    const round = (
      no: number,
      openedAt: string,
      ls: MockSampleLine[],
      media: MockSampleMedia[],
    ) => ({
      id: `${id}-R${no}`,
      roundNo: no,
      reprintReason: no === 1 ? null : ("CUSTOMER_CHANGE" as const),
      physicalSampleSentOn: null,
      openedBy: MOCK_COORDINATOR_ID,
      openedAt,
      lines: ls,
      media,
    });
    const photos = (no: number, at: string, ids: readonly string[]) =>
      ids.map((lineId, i) => photo(`${id}-R${no}-M${i + 1}`, lineId, at));
    const lineIds = lines.map((l) => l.id);
    const note = "Logo lệch trái khoảng 2 mm, in đậm hơn";
    // Đơn một SKU: SKU đó bị gửi trả; nhiều SKU: SKU thứ hai gửi trả, còn lại duyệt
    const sentBack = lines.length > 1 ? 1 : 0;
    const answered = (at: string) =>
      lines.map((l, i) =>
        i === sentBack ? line(l, "REPRINT_REQUESTED", at, note) : line(l, "APPROVED", at),
      );
    if (n === 1)
      saveRounds(id, [round(1, iso(-4, now), all(null, null), photos(1, iso(-4, now), lineIds))]);
    if (n === 2)
      saveRounds(id, [
        round(1, iso(-3, now), answered(iso(-1, now)), photos(1, iso(-3, now), lineIds)),
      ]);
    if (n === 3)
      saveRounds(id, [
        round(1, iso(-6, now), answered(iso(-3, now)), [photo(`${id}-R1-M0`, null, iso(-6, now))]),
        round(2, iso(-1, now), [line(b, null, null)], []),
      ]);
    if (n === 4)
      saveRounds(id, [
        round(1, iso(-8, now), all("APPROVED", iso(-6, now)), photos(1, iso(-8, now), lineIds)),
      ]);
  });
}
