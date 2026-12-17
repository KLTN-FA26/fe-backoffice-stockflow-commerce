/**
 * Mock của trợ lý cho phần không có store mock để suy ra: thùng, lệnh sản xuất cần đôn đốc, soát giá, nháp chat, khung chat,
 * trang quản trị. Hình theo DTO BE; mọi giá trị là `ASSUMPTION (mock)` minh hoạ, phủ đủ giá trị enum để demo được các nhánh
 * giao diện. Chỉ `mock-routes-assistant.ts` dùng file này.
 */
import { useAuthStore } from "@/lib/auth/auth-store";

import { toBackendRoles } from "./mock-backend-roles";

/** Mã vai trò BE của người đang xem (mock không giữ người chấm khác): suy từ tài khoản demo, không gõ tay mã vai trò. */
const viewerRoles = (): string[] => toBackendRoles(useAuthStore.getState().user?.roles ?? []);

const ID = (prefix: string, n: number) =>
  `${prefix}${String(n).padStart(4, "0")}-0000-7000-8000-${String(n).padStart(12, "0")}`;
const now = () => new Date().toISOString();
const isoDay = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

export function mockPriceReview(quoteId: string) {
  return {
    quoteId,
    quoteNumber: "BG-MOCK-0001",
    quoteStatus: "DRAFT",
    customer: { id: ID("c0de", 1), name: "Khách hàng mẫu", code: "KH-MOCK" },
    bandAsOf: "TODAY",
    lines: [
      {
        lineNo: 1,
        sku: "CUP-MOCK-12OZ",
        cartons: 20,
        unitsPerCarton: 1000,
        quotedUnitPrice: 950,
        floorUnitPrice: 960,
        suggestedUnitPrice: 1000,
        costValidUntil: "2099-12-31",
        lastSoldUnitPrice: 980,
        lastSoldOn: isoDay(-60),
        lastSoldOrderNumber: "SO-MOCK-0010",
        deltaVsReference: -5,
        reference: "SUGGESTED_PRICE",
        flags: ["BELOW_FLOOR", "BELOW_REFERENCE", "BELOW_LAST_SOLD"],
      },
      {
        lineNo: 2,
        sku: "CUP-MOCK-16OZ",
        cartons: 10,
        unitsPerCarton: 1000,
        quotedUnitPrice: 1300,
        floorUnitPrice: 1125,
        suggestedUnitPrice: 1250,
        costValidUntil: "2099-12-31",
        lastSoldUnitPrice: 1200,
        lastSoldOn: isoDay(-30),
        lastSoldOrderNumber: "SO-MOCK-0011",
        deltaVsReference: 4,
        reference: "SUGGESTED_PRICE",
        flags: ["LAST_SOLD_OTHER_PACK"],
      },
      {
        lineNo: 3,
        sku: "LID-MOCK-90",
        cartons: 5,
        unitsPerCarton: 2000,
        quotedUnitPrice: 300,
        floorUnitPrice: null,
        suggestedUnitPrice: null,
        costValidUntil: null,
        lastSoldUnitPrice: 320,
        lastSoldOn: isoDay(-90),
        lastSoldOrderNumber: "SO-MOCK-0012",
        deltaVsReference: -6.25,
        reference: "LAST_SOLD",
        flags: ["NO_COST", "BELOW_REFERENCE", "BELOW_LAST_SOLD"],
      },
      {
        lineNo: 4,
        sku: "SLEEVE-MOCK",
        cartons: 2,
        unitsPerCarton: 500,
        quotedUnitPrice: null,
        floorUnitPrice: null,
        suggestedUnitPrice: null,
        costValidUntil: null,
        lastSoldUnitPrice: null,
        lastSoldOn: null,
        lastSoldOrderNumber: null,
        deltaVsReference: null,
        reference: null,
        flags: ["NOT_PRICED", "NO_COST", "NO_REFERENCE"],
      },
    ],
    credit: {
      limit: 500_000_000,
      outstanding: 300_000_000,
      overdue: 50_000_000,
      available: 200_000_000,
      oldestOverdueDueDate: isoDay(-12),
      currency: "VND",
    },
    flags: [
      "LINES_BELOW_FLOOR",
      "LINES_WITHOUT_COST",
      "LINES_BELOW_REFERENCE",
      "LINES_WITHOUT_REFERENCE",
      "LINES_BELOW_LAST_SOLD",
      "CREDIT_OVERDUE",
    ],
  };
}

export function mockCarton(lpn: string) {
  // ASSUMPTION (mock): LPN kết thúc bằng số chẵn → đang kiểm đếm mù (timeline ẩn), lẻ → có lịch sử
  const blind = /[02468]$/.test(lpn);
  return {
    lpn,
    sku: "CUP-MOCK-12OZ",
    status: "IN_STOCK",
    stockStatus: "AVAILABLE",
    locationCode: "HCM-A-01-02-03",
    warehouseCode: "HCM",
    lotNumber: null,
    receivedAt: `${isoDay(-20)}T02:00:00Z`,
    timeline: blind
      ? []
      : [
          {
            at: `${isoDay(-20)}T02:00:00Z`,
            movementType: "PUTAWAY",
            from: "HCM-RECV-01",
            to: "HCM-A-01-02-03",
            reference: "GOODS_RECEIPT",
            by: "Nhân viên kho mẫu",
          },
        ],
    timelineTotal: blind ? null : 1,
    timelineWithheld: blind ? "BLIND_COUNT" : null,
    openWork: [{ kind: "COUNT_LINE", reference: "CC-MOCK-0001", status: "OPEN", href: null }],
    whereToLook: [
      { locationCode: "HCM-A-01-02-03", why: "LAST_RECORDED", detail: "Vị trí ghi trên sổ kho" },
      { locationCode: "HCM-A-01-02-04", why: "NEIGHBOUR_BIN", detail: "Ô kế bên trên cùng tầng" },
      {
        locationCode: "HCM-STAGE-01",
        why: "STAGING_AREA",
        detail: "Khu tập kết của lệnh lấy đang mở",
      },
      { locationCode: "HCM-QUAR-01", why: "QUARANTINE", detail: "Khu cách ly của kho" },
      {
        locationCode: "HCM-A-02-01-01",
        why: "PUTAWAY_TARGET",
        detail: "Ô được giao ở chuyến cất hàng",
      },
      { locationCode: "HCM-RECV-01", why: "RECEIVING_AREA", detail: "Khu nhận hàng" },
    ],
  };
}

/**
 * Tên nhà sản xuất / mã lệnh dài cỡ dữ liệu thật trên VPS (vòng sửa 2): bảng "Cần đôn đốc" phải vừa 1366px cả với tên
 * dài nhất. Dữ liệu minh hoạ.
 */
const LONG_PRODUCER = "Công ty TNHH Hộp Giấy Việt Nam Xuất Khẩu Toàn Cầu";
const FOLLOW_UPS = [
  { reason: "LATE", priority: "HIGH", daysLate: 10, producer: LONG_PRODUCER },
  { reason: "PRODUCER_OVERDUE", priority: "HIGH", daysLate: 9, producer: null },
  {
    reason: "PRODUCER_OVERDUE",
    priority: "HIGH",
    daysLate: 7,
    producer: "Xưởng Túi Giấy Xanh Hưng Yên Chi Nhánh Bắc Ninh",
  },
  {
    reason: "AT_RISK",
    priority: "MEDIUM",
    daysLate: null,
    producer: "Công ty TNHH In Bao Bì Đồng Nai",
  },
  { reason: "AT_RISK", priority: "MEDIUM", daysLate: null, producer: LONG_PRODUCER },
  { reason: "DUE_SOON", priority: "LOW", daysLate: null, producer: "Xưởng in mẫu A" },
] as const;

export function mockFollowUps() {
  const items = FOLLOW_UPS.map((f, n) => ({
    productionOrderId: ID("9d00", n + 1),
    code: `PRD-2026110${n + 1}-708${n + 1}`,
    producer: f.producer,
    status: "IN_PRODUCTION",
    reason: f.reason,
    expectedCompletion: isoDay(n - 2),
    neededBy: isoDay(n),
    daysLate: f.daysLate,
    cartons: 40,
    receivedCartons: n * 10,
    affects: [
      {
        orderNumber: `SO-MOCK-00${n + 1}`,
        batchSeq: 1,
        customerName: "Khách hàng mẫu",
        windowStart: isoDay(n + 1),
        windowEnd: isoDay(n + 4),
      },
    ],
    priority: f.priority,
    href: `/admin/production-orders/${ID("9d00", n + 1)}`,
  }));
  return { today: isoDay(0), items, total: items.length, truncated: false };
}

const draft = (text: string, sources: { kind: string; label: string; href: string | null }[]) => ({
  text,
  sources,
  unverifiedCodes: ["SO-MOCK-9999"],
  model: "mock",
  generatedAt: now(),
});

export function mockProducerDraft(productionOrderId: string) {
  return draft(
    "Chào anh/chị, lệnh PRD-MOCK-0001 đã quá ngày cần hàng. Nhờ anh/chị báo ngày giao dự kiến.",
    [
      {
        kind: "PRODUCTION_ORDER",
        label: "PRD-MOCK-0001",
        href: `/admin/production-orders/${productionOrderId}`,
      },
    ],
  );
}

export function mockChatDraft(conversationId: string, instruction: string) {
  const ask = instruction ? ` (${instruction})` : "";
  return {
    draft: draft(
      `Dạ chào anh/chị, đơn SO-MOCK-001 đang được sản xuất, bên em sẽ báo lịch giao sớm${ask}.`,
      [
        { kind: "ORDER", label: "SO-MOCK-001", href: null },
        { kind: "CHAT", label: "Hội thoại", href: `/admin/chat/${conversationId}` },
      ],
    ),
    orderNumbers: ["SO-MOCK-001"],
    language: "vi",
  };
}

export function mockChatSummary(conversationId: string) {
  return {
    summary: draft("Khách hỏi lịch giao đơn SO-MOCK-001; Sale hứa báo trước thứ Sáu.", [
      { kind: "CHAT", label: "Hội thoại", href: `/admin/chat/${conversationId}` },
    ]),
    customerAsks: ["Khi nào giao đợt 1?"],
    promisesMade: ["Báo lịch giao trước thứ Sáu"],
    openQuestions: ["Khách chưa xác nhận địa chỉ giao"],
    orderNumbers: ["SO-MOCK-001"],
  };
}

export function mockErrorExplanation(code: string) {
  // Mã chưa có giải thích → 200, danh sách rỗng (contract §4.1)
  if (code !== "LOAD_HANDOVER_BLOCKED")
    return { errorCode: code, message: code, rules: [], nextSteps: [] };
  return {
    errorCode: code,
    message: "Không bàn giao được chuyến này",
    rules: [
      {
        ruleId: "15 BR-08",
        chapter: "15-payment",
        title: "15 BR-08 — Thanh toán trước khi giao",
        text: "Đợt chưa thanh toán thì không giao.",
        href: null,
      },
    ],
    nextSteps: ["Nhắc khách thanh toán đợt còn nợ", "Mở lại đơn sau khi khách trả"],
  };
}

/* Khung chat: hội thoại trong bộ nhớ */
interface MockMessage {
  messageId: string;
  sequence: number;
  role: "USER" | "ASSISTANT";
  text: string;
  at: string;
}
const conversations = new Map<string, { id: string; createdAt: string; messages: MockMessage[] }>();
let counter = 0;

export function resetAssistantMockStore(): void {
  conversations.clear();
  counter = 0;
}

export function startMockConversation() {
  counter += 1;
  const conversation = { id: ID("a551", counter), createdAt: now(), messages: [] };
  conversations.set(conversation.id, conversation);
  return {
    id: conversation.id,
    title: null,
    messageCount: 0,
    lastActivityAt: null,
    createdAt: conversation.createdAt,
    origin: "CHAT",
  };
}

export function mockConversations(page: number, size: number) {
  const all = [...conversations.values()].reverse().map((c) => ({
    id: c.id,
    title: c.messages[0]?.text.slice(0, 120) ?? null,
    messageCount: c.messages.length,
    lastActivityAt: c.messages.at(-1)?.at ?? null,
    createdAt: c.createdAt,
    origin: "CHAT",
  }));
  const totalPages = Math.ceil(all.length / size);
  return {
    items: all.slice(page * size, page * size + size),
    page,
    size,
    totalElements: all.length,
    totalPages,
    hasNext: page + 1 < totalPages,
    hasPrevious: page > 0,
  };
}

const entry = (m: MockMessage) => ({
  ...m,
  toolCalls: m.role === "ASSISTANT" ? [{ tool: "findOrders", outcome: "OK" }] : [],
  cutShort: false,
  citations: [],
  tables: [],
  suggestions: [],
  unverifiedNumbers: [],
  unverifiedCodes: [],
  instructionLike: [],
  feedback: null,
});

export function mockTranscript(conversationId: string) {
  return conversations.get(conversationId)?.messages.map(entry) ?? null;
}

export function mockAnswer(conversationId: string, question: string) {
  const conversation = conversations.get(conversationId);
  if (!conversation) return null;
  const at = now();
  const n = conversation.messages.length;
  conversation.messages.push({
    messageId: ID("a5e0", counter * 1000 + n + 1),
    sequence: n + 1,
    role: "USER",
    text: question,
    at,
  });
  const messageId = ID("a5e1", counter * 1000 + n + 2);
  const answer = `**Bản mock** không gọi mô hình. Bạn hỏi: "${question}". Xem [đơn hàng](/admin/orders).`;
  conversation.messages.push({ messageId, sequence: n + 2, role: "ASSISTANT", text: answer, at });
  return {
    messageId,
    answer,
    toolCalls: [{ tool: "findOrders", outcome: "OK" }],
    cutShort: false,
    usage: { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 },
    citations: [],
    tables: [],
    suggestions: ["Đơn nào đang bị giữ?"],
    unverifiedNumbers: [],
    unverifiedCodes: [],
    instructionLike: [],
  };
}

export function mockCapabilities() {
  return {
    scope: "ALL",
    warehouses: [],
    dailyLimit: 50,
    askedToday: [...conversations.values()].reduce((n, c) => n + c.messages.length / 2, 0),
    tools: [],
  };
}

/**
 * Thẻ "Hôm nay" mock cùng hình dữ liệu BE thật (vòng sửa 1, ảnh 11): ngày ISO có offset, tiền số nguyên kèm `currency`,
 * mã lý do giữ / trạng thái là enum BE — để khung chat chứng minh đã định dạng và dịch nhãn. Dữ liệu minh hoạ.
 */
const HELD_COLUMNS = [
  "orderNumber",
  "placedAt",
  "total",
  "currency",
  "hold.reason",
  "hold.note",
  "hold.statusBeforeHold",
];
const ORDER_COLUMNS = ["orderNumber", "placedAt", "total", "currency"];

export function mockTodayCard() {
  const held = [
    {
      orderNumber: "SO-20261201-000019",
      placedAt: "2026-12-01T10:57:03+07:00",
      total: 2764888,
      currency: "VND",
      "hold.reason": "INVENTORY",
      "hold.note": "Thiếu 4 thùng nắp ly, chờ hàng về",
      "hold.statusBeforeHold": "READY_TO_FULFILL",
    },
    {
      orderNumber: "SO-20261130-000011",
      placedAt: "2026-11-30T15:02:41+07:00",
      total: 18450000,
      currency: "VND",
      "hold.reason": "CREDIT",
      "hold.note": null,
      "hold.statusBeforeHold": "CONFIRMED",
    },
  ];
  const awaitingPayment = [
    {
      orderNumber: "SO-20261201-000013",
      placedAt: "2026-12-01T10:15:14+07:00",
      total: 24213688,
      currency: "VND",
    },
    {
      orderNumber: "SO-20261122-700051",
      placedAt: "2026-11-27T10:00:00+07:00",
      total: 31492888,
      currency: "VND",
    },
    {
      orderNumber: "SO-20261121-700054",
      placedAt: "2026-11-26T10:00:00+07:00",
      total: 57784488,
      currency: "VND",
    },
  ];
  const table = (
    key: string,
    columns: string[],
    rows: Record<string, string | number | null>[],
  ) => ({
    key,
    tool: "findOrders",
    columns,
    rows,
    total: rows.length,
    truncated: false,
  });
  return {
    generatedAt: now(),
    sections: [
      {
        key: "heldOrders",
        tool: "findOrders",
        outcome: "OK",
        table: table("heldOrders", HELD_COLUMNS, held),
        note: null,
      },
      {
        key: "awaitingPayment",
        tool: "findOrders",
        outcome: "OK",
        table: table("awaitingPayment", ORDER_COLUMNS, awaitingPayment),
        note: null,
      },
      {
        key: "receiptsToPutAway",
        tool: "findGoodsReceipts",
        outcome: "DENIED",
        table: null,
        note: "Bạn không có quyền xem phiếu nhận",
      },
    ],
  };
}

export function mockMarkedAnswers() {
  return {
    items: [
      {
        feedbackId: ID("fb00", 1),
        messageId: ID("a5e1", 1),
        verdict: "DOWN",
        comment: "Số tồn chưa đúng",
        givenAt: `${isoDay(-1)}T09:00:00Z`,
        raterRoles: viewerRoles(),
        raterWarehouses: ["HCM"],
        question: "Còn bao nhiêu CUP-MOCK-12OZ?",
        answer: "Kho HCM còn 10.",
        answeredAt: `${isoDay(-1)}T08:59:00Z`,
        model: "mock",
        tools: [
          { step: 1, tool: "getStockLevels", arguments: { sku: "CUP-MOCK-12OZ" }, outcome: "OK" },
        ],
        goldenCase: {
          useCase: "TODO",
          persona: { role: viewerRoles()[0] ?? "TODO", warehouses: ["HCM"] },
          expectTools: ["getStockLevels"],
          facts: [],
        },
      },
    ],
    page: 0,
    size: 50,
    totalElements: 1,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  };
}

export function mockUsage(from: string | null, to: string | null) {
  const end = to ?? isoDay(0);
  const start = from ?? isoDay(-29);
  const keys = ["chat", "today", "work-queue", "next-steps", "reminder-draft", "collections"];
  const rows = [0, 1, 2]
    .flatMap((d) => [
      {
        day: isoDay(-d),
        featureKey: "chat",
        role: viewerRoles().join("+") || "OTHER",
        uses: 5 + d,
      },
      { day: isoDay(-d), featureKey: "work-queue", role: "OTHER", uses: 2 + d },
    ])
    .filter((r) => r.day >= start && r.day <= end);
  return { from: start, to: end, featureKeys: keys, rows };
}
