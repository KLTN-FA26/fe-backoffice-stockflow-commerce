/**
 * Fixture JSON theo response BE (envelope đã gỡ). Nguồn: ví dụ trong `docs/assistant-work-features-fe-contract.md` và
 * record `controller/dto/*Response.java` trên develop của repo BE (267342266), giá trị lấy từ test MockMvc của BE khi có
 * (`AssistantIntegrationTest`: "Kho HCM còn 10.", `getStockLevels`; `AssistantMoneyIntegrationTest`). Trường null mà BE
 * bỏ khỏi JSON (`non_null`) cũng vắng ở đây. Khi có BE chạy thật, so lại với response thật.
 */
const ID = (n: number) => `018f0000-0000-7000-8000-${String(n).padStart(12, "0")}`;

export const workQueueFixture = {
  generatedAt: "2026-12-02T01:30:00Z",
  sections: [
    {
      key: "heldOrders",
      title: "Đơn đang giữ",
      count: 2,
      severity: "WARN",
      href: "/admin/orders?status=On%20Hold",
      items: [
        {
          label: "SO-20261120-0001",
          detail: "CREDIT · Công ty TNHH Minh Phát",
          at: "2026-11-20T03:00:00Z",
          href: `/admin/orders/${ID(1)}`,
        },
      ],
      failed: false,
    },
    {
      key: "awaitingPayment",
      title: "Đơn chờ thanh toán",
      count: 0,
      severity: "INFO",
      href: "/admin/orders?status=Pending%20Payment",
      items: [],
      failed: false,
    },
    {
      key: "batchesDueToday",
      title: "Đợt giao hôm nay",
      count: 1,
      severity: "CRITICAL",
      href: "/admin/orders",
      items: [{ label: "SO-20261121-0002 · đợt 1", href: `/admin/orders/${ID(2)}` }],
      failed: false,
    },
    {
      key: "productionOrdersLate",
      title: "Đơn sản xuất trễ",
      severity: "WARN",
      items: [],
      failed: true,
    },
  ],
};

export const nextStepsFixture = {
  orderNumber: "SO-20261120-0001",
  status: "ON_HOLD",
  statusLabel: "Đang giữ",
  blockers: [
    {
      code: "ON_HOLD",
      waitingOn: "ACCOUNTANT",
      title: "Đơn đang bị giữ vì công nợ",
      detail: "Khách vượt hạn mức",
      nextStep: "Kế toán xét duyệt vượt hạn mức",
      href: "/admin/orders/credit-holds",
    },
    {
      code: "AWAITING_RELEASE",
      waitingOn: "WAREHOUSE",
      title: "Chờ quản lý kho xuất đợt",
      batchSeq: 1,
      href: `/admin/orders/${ID(1)}`,
    },
    {
      code: "INSTALLMENT_DUE",
      waitingOn: "CUSTOMER",
      title: "Đợt 2 chưa thanh toán",
      amountDue: 50000000,
      batchSeq: 2,
      href: `/admin/orders/${ID(1)}`,
    },
  ],
  notChecked: ["PRODUCTION_ORDERS"],
  movingNormally: false,
  blockersTruncated: false,
};

export const collectionsFixture = {
  items: [
    {
      installmentId: ID(10),
      contractNumber: "HD-20261117-000123-1",
      orderNumber: "SO-20261117-0123",
      customer: { id: ID(20), name: "Công ty TNHH Minh Phát" },
      salesperson: { id: ID(30), name: "Nguyễn Văn A" },
      label: "Đợt 2",
      amountDue: 50000000,
      dueDate: "2026-11-20",
      daysOverdue: 12,
      priority: "MEDIUM",
      why: ["Quá hạn 12 ngày (hạn 20/11/2026)", "Còn phải thu 50.000.000 VND"],
      href: `/admin/payment/installments/${ID(10)}`,
    },
    {
      installmentId: ID(11),
      contractNumber: "HD-20261101-000045-1",
      orderNumber: "SO-20261101-0045",
      customer: { id: ID(21) },
      label: "Đợt 1",
      amountDue: 250000000,
      dueDate: "2026-10-01",
      daysOverdue: 62,
      priority: "HIGH",
      why: ["Quá hạn 62 ngày (hạn 01/10/2026)"],
      href: `/admin/payment/installments/${ID(11)}`,
    },
  ],
  total: 2,
  truncated: false,
};

export const matchSuggestionsFixture = {
  transaction: {
    id: ID(40),
    status: "NEEDS_REVIEW",
    amount: 50000000,
    transactionAt: "2026-12-01T02:00:00Z",
    content: "HD-20261117-000123-1 DOT2",
    reviewReason: "SEVERAL_INSTALLMENTS",
  },
  suggestions: [
    {
      installmentId: ID(10),
      customerId: ID(20),
      contractNumber: "HD-20261117-000123-1",
      orderNumber: "SO-20261117-0123",
      customerName: "Công ty TNHH Minh Phát",
      label: "Đợt 2",
      transferReference: "HD-20261117-000123-1 DOT2",
      amountDue: 50000000,
      dueDate: "2026-11-20",
      score: 100,
      reasons: ["CONTRACT_NUMBER_IN_CONTENT", "INSTALLMENT_IN_CONTENT", "AMOUNT_EXACT", "OVERDUE"],
      href: `/admin/payment/installments/${ID(10)}`,
    },
  ],
  ambiguous: false,
};

export const priceReviewFixture = {
  quoteId: ID(50),
  quoteNumber: "BG-20261125-0007",
  quoteStatus: "DRAFT",
  customer: { id: ID(20), name: "Công ty TNHH Minh Phát", code: "KH-0001" },
  bandAsOf: "TODAY",
  lines: [
    {
      lineNo: 1,
      sku: "CUP-PP-12OZ-MP",
      cartons: 20,
      unitsPerCarton: 1000,
      quotedUnitPrice: 950,
      floorUnitPrice: 960,
      suggestedUnitPrice: 1000,
      costValidUntil: "2099-12-31",
      lastSoldUnitPrice: 980,
      lastSoldOn: "2026-10-02",
      lastSoldOrderNumber: "SO-20261002-0010",
      deltaVsReference: -5,
      reference: "SUGGESTED_PRICE",
      flags: ["BELOW_FLOOR", "BELOW_REFERENCE", "BELOW_LAST_SOLD"],
    },
    {
      lineNo: 2,
      sku: "LID-PP-90",
      cartons: 5,
      unitsPerCarton: 2000,
      reference: null,
      flags: ["NOT_PRICED", "NO_COST", "NO_REFERENCE"],
    },
  ],
  credit: {
    limit: 500000000,
    outstanding: 300000000,
    overdue: 50000000,
    available: 200000000,
    oldestOverdueDueDate: "2026-11-20",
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

export const cartonFixture = {
  lpn: "LPN-HCM-000123",
  sku: "CUP-PP-12OZ-MP",
  status: "IN_STOCK",
  stockStatus: "AVAILABLE",
  locationCode: "HCM-A-01-02-03",
  warehouseCode: "HCM",
  lotNumber: null,
  receivedAt: "2026-11-01T02:00:00Z",
  timeline: [],
  timelineTotal: null,
  timelineWithheld: "BLIND_COUNT",
  openWork: [{ kind: "COUNT_LINE", reference: "CC-20261201-0001", status: "OPEN", href: null }],
  whereToLook: [
    { locationCode: "HCM-A-01-02-03", why: "LAST_RECORDED", detail: "Vị trí ghi trên sổ kho" },
    { locationCode: "HCM-A-01-02-04", why: "NEIGHBOUR_BIN", detail: "Ô kế bên trên cùng tầng" },
  ],
};

export const followUpsFixture = {
  today: "2026-12-02",
  total: 1,
  truncated: false,
  items: [
    {
      productionOrderId: ID(60),
      code: "PO-PRD-20261115-0003",
      warehouseCode: "HCM",
      status: "IN_PRODUCTION",
      reason: "LATE",
      expectedCompletion: "2026-11-28",
      neededBy: "2026-11-30",
      daysLate: 2,
      cartons: 40,
      receivedCartons: 10,
      affects: [
        {
          orderNumber: "SO-20261117-0123",
          batchSeq: 1,
          customerName: "Công ty TNHH Minh Phát",
          windowStart: "2026-12-01",
          windowEnd: "2026-12-05",
        },
      ],
      priority: "HIGH",
      href: `/admin/production-orders/${ID(60)}`,
    },
  ],
};

export const draftFixture = {
  text: "Kính gửi Công ty TNHH Minh Phát, đợt 2 của hợp đồng HD-20261117-000123-1 còn 50.000.000 VND.",
  sources: [
    { kind: "CONTRACT", label: "HD-20261117-000123-1", href: null },
    { kind: "INSTALLMENT", label: "Đợt 2", href: `/admin/payment/installments/${ID(10)}` },
  ],
  unverifiedCodes: ["SO-99999"],
  model: "gemini-2.5-flash",
  generatedAt: "2026-12-02T02:00:00Z",
};

export const chatSummaryFixture = {
  summary: {
    ...draftFixture,
    sources: [{ kind: "CHAT", label: "Hội thoại", href: `/admin/chat/${ID(70)}` }],
  },
  customerAsks: ["Khi nào giao đợt 1?"],
  promisesMade: ["Báo lịch giao trước thứ Sáu"],
  openQuestions: [],
  orderNumbers: ["SO-20261117-0123"],
};

export const errorExplanationFixture = {
  errorCode: "LOAD_HANDOVER_BLOCKED",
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
  nextSteps: ["Nhắc khách thanh toán đợt còn nợ"],
};

export const answerFixture = {
  messageId: ID(80),
  answer: "Kho HCM còn 10.",
  toolCalls: [{ tool: "getStockLevels", outcome: "OK" }],
  cutShort: false,
  usage: { inputTokens: 100, cachedInputTokens: 0, outputTokens: 10 },
  citations: [],
  tables: [
    {
      key: "getStockLevels.warehouses",
      tool: "getStockLevels",
      columns: ["sku", "warehouseCode", "onHand"],
      rows: [{ sku: "CUP-A", warehouseCode: "HCM", onHand: 10 }],
      total: 1,
      truncated: false,
    },
  ],
  suggestions: ["Tồn kho của CUP-A ở từng kho là bao nhiêu?"],
  unverifiedNumbers: ["250"],
  unverifiedCodes: [],
  instructionLike: [],
};

export const transcriptFixture = [
  {
    messageId: ID(81),
    sequence: 1,
    role: "USER",
    text: "Còn bao nhiêu CUP-A?",
    at: "2026-12-02T02:00:00Z",
    toolCalls: [],
    cutShort: false,
    citations: [],
    tables: [],
    suggestions: [],
    unverifiedNumbers: [],
    unverifiedCodes: [],
    instructionLike: [],
    feedback: null,
  },
  {
    messageId: ID(80),
    sequence: 2,
    role: "ASSISTANT",
    text: "Kho HCM còn 10.",
    at: "2026-12-02T02:00:05Z",
    toolCalls: [{ tool: "getStockLevels", outcome: "OK" }],
    cutShort: false,
    citations: [],
    tables: [],
    suggestions: [],
    unverifiedNumbers: [],
    unverifiedCodes: [],
    instructionLike: [],
    feedback: "UP",
  },
];

export const conversationPageFixture = {
  items: [
    {
      id: ID(70),
      title: "Còn bao nhiêu CUP-A?",
      messageCount: 2,
      lastActivityAt: "2026-12-02T02:00:05Z",
      createdAt: "2026-12-02T02:00:00Z",
      origin: "CHAT",
    },
  ],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
};

export const capabilitiesFixture = {
  scope: "WAREHOUSE",
  warehouses: ["HCM"],
  dailyLimit: 50,
  askedToday: 3,
  tools: [
    {
      name: "getStockLevels",
      granted: true,
      requires: ["inventory-stock-items:READ"],
      missing: [],
      limitation: "PARTIAL",
    },
  ],
};

export const todayFixture = {
  generatedAt: "2026-12-02T01:30:00Z",
  sections: [
    {
      key: "heldOrders",
      tool: "findOrders",
      outcome: "OK",
      table: {
        key: "heldOrders",
        tool: "findOrders",
        columns: ["orderNumber"],
        rows: [{ orderNumber: "SO-20261120-0001" }],
        total: 1,
        truncated: false,
      },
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

export const markedAnswerPageFixture = {
  items: [
    {
      feedbackId: ID(90),
      messageId: ID(80),
      verdict: "DOWN",
      comment: "Số tồn của kho EVN không đúng",
      givenAt: "2026-12-01T09:00:00Z",
      raterRoles: ["WAREHOUSE_MANAGER"],
      raterWarehouses: ["HCM"],
      question: "Còn bao nhiêu CUP-A?",
      answer: "Kho HCM còn 10.",
      answeredAt: "2026-12-01T08:59:00Z",
      model: "gemini-2.5-flash",
      tools: [{ step: 1, tool: "getStockLevels", arguments: { sku: "CUP-A" }, outcome: "OK" }],
      goldenCase: {
        useCase: "TODO",
        persona: { role: "WAREHOUSE_MANAGER", warehouses: ["HCM"] },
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

export const usageFixture = {
  from: "2026-11-03",
  to: "2026-12-02",
  featureKeys: ["chat", "today", "work-queue", "reminder-draft"],
  rows: [
    { day: "2026-12-01", featureKey: "chat", role: "SALES_STAFF", uses: 12 },
    { day: "2026-12-01", featureKey: "work-queue", role: "SALES_STAFF+SALES_MANAGER", uses: 3 },
  ],
};
