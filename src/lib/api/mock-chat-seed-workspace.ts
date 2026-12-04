/**
 * Seed of the chat workspace (CHAT-HOP-DONG §4.4, only USE_MOCK=true): six B2B customers who buy printed cups and
 * packaging, and sixteen conversations so every one of the eleven statuses (D1) shows, with internal questions (D4),
 * an escalation to a named supervisor (D6), a merged pair (D7), a snooze (D8), notes with @mentions (D12.5), the "Khách
 * đã xem" marker (D12.3), the log (D12.2) and the four after-sales cards (D11). Most customers have two or three
 * conversations, two of them in a design project, so the inbox's one-row-per-customer list has something to open.
 *
 * ASSUMPTION (CHAT-HOP-DONG §4.4): mock-only demo data for the chat overhaul — the BE demo seed has no such rows yet.
 * Times are relative to `now`, like the WF-02 seed.
 */

import { mockActorId } from "./mock-display-names";

import type { ChatConversationStatus } from "@/constants";
import type {
  MockChatCard,
  MockChatContext,
  MockChatCustomer,
  MockChatDocument,
  MockChatEvent,
  MockChatInstallment,
  MockChatMessage,
  MockConversation,
  MockInternalRequest,
  MockReadMarker,
} from "./mock-chat-seed";

const M = 60_000;
const H = 60 * M;
const D = 24 * H;
const VN_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

/** Stable UUIDs (version 4, variant 8): block `c4a7XXXX`, number in the last group. */
const u = (block: string, n: number) =>
  `c4a7${block}-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** The demo accounts of the sign-in picker, as the mock's UUIDs (`mockActorId`). */
export const WORKSPACE_ACTORS = {
  /** Phan Thị Ngọc — the Sales demo account. */
  sale1: mockActorId("USER-SALE-01"),
  /** Đỗ Quốc Huy. */
  sale2: mockActorId("USER-SALE-02"),
  /** Trần Minh Quang — System Admin, Warehouse Manager, the only chat supervisor. */
  admin: mockActorId("USER-ADMIN-01"),
  /** Bùi Thu Hà — Accountant: answers internal questions, reads no conversation. */
  accountant: mockActorId("USER-ACC-01"),
} as const;

export const WORKSPACE_SEED = {
  canTin: u("1000", 1),
  xoiGa: u("1000", 2),
  nuocEp: u("1000", 3),
  minhPhat: u("1000", 4),
  caPhe: u("1000", 5),
  traChanh: u("1000", 6),
  cantinInternal: u("2000", 1),
  xoigaQuote: u("2000", 2),
  nuocepRedelivery: u("2000", 3),
  minhphatResolved: u("2000", 4),
  capheAssigned: u("2000", 5),
  trachanhCancel: u("2000", 6),
  cantinProgress: u("2000", 7),
  cantinMerged: u("2000", 8),
  xoigaEscalated: u("2000", 9),
  nuocepSnoozed: u("2000", 10),
  capheReopened: u("2000", 11),
  minhphatAutoClosed: u("2000", 12),
  trachanhClosed: u("2000", 13),
  capheNew: u("2000", 14),
  nuocepQueued: u("2000", 15),
  minhphatSale2: u("2000", 16),
  /** D4: open question of `cantinInternal` to the accountant. */
  requestToAccountant: u("6000", 1),
  /** D4: answered question of `minhphatSale2` to the warehouse manager. */
  requestAnswered: u("6000", 2),
  orderCanTin: u("4000", 1),
  orderCanTin2: u("4000", 2),
  orderXoiGa: u("4000", 3),
  orderNuocEp: u("4000", 5),
  orderMinhPhatDone: u("4000", 6),
  orderMinhPhat: u("4000", 7),
  orderCaPhe: u("4000", 8),
  orderTraChanh: u("4000", 9),
  quoteXoiGa: u("4000", 20),
  installmentCanTinOverdue: u("5000", 1),
  /** Design projects of two customers, so their rows in the inbox open onto a project conversation beside the rest. */
  xoigaProject: u("7000", 1),
  capheProject: u("7000", 2),
} as const;

const W = WORKSPACE_SEED;
const A = WORKSPACE_ACTORS;

/** Portal accounts of the customers' contacts (the CUSTOMER side of read markers). */
const ACCOUNTS = {
  [W.canTin]: u("9000", 1),
  [W.xoiGa]: u("9000", 2),
  [W.nuocEp]: u("9000", 3),
  [W.minhPhat]: u("9000", 4),
  [W.caPhe]: u("9000", 5),
  [W.traChanh]: u("9000", 6),
} as const;

export const WORKSPACE_CUSTOMER_ACCOUNTS: readonly string[] = Object.values(ACCOUNTS);

const CUSTOMERS: MockChatCustomer[] = [
  {
    id: W.canTin,
    name: "Công ty TNHH Căn Tin Văn Phòng Xanh",
    code: "KH-0101",
    taxCode: "0318800999",
    contactName: "Thạch Thị Tin",
    email: "muahang@cantinxanh.example",
    phone: "+84 912 213 813",
    status: "ACTIVE",
  },
  {
    id: W.xoiGa,
    name: "Hộ kinh doanh Xôi Gà Sáng Sớm",
    code: "KH-0102",
    taxCode: "8123456789",
    contactName: "Lê Thị Hồng",
    email: "xoigasangsom@example.com",
    phone: "+84 903 441 220",
    status: "ACTIVE",
  },
  {
    id: W.nuocEp,
    name: "Công ty TNHH Nước Ép Xanh",
    code: "KH-0103",
    taxCode: "0316677881",
    contactName: "Phạm Minh Khoa",
    email: "khoa.pm@nuocepxanh.example",
    phone: "+84 938 552 017",
    status: "ACTIVE",
  },
  {
    id: W.minhPhat,
    name: "Công ty CP Bao Bì Minh Phát",
    code: "KH-0104",
    taxCode: "0301234567",
    contactName: "Võ Thanh Tâm",
    email: "tam.vt@minhphat.example",
    phone: "+84 909 118 336",
    status: "ACTIVE",
  },
  {
    id: W.caPhe,
    name: "Công ty TNHH Cà Phê Muối Hội An",
    code: "KH-0105",
    taxCode: "4001122334",
    contactName: "Nguyễn Văn Bảo",
    email: "bao.nv@caphemuoi.example",
    phone: "+84 935 660 914",
    status: "ACTIVE",
  },
  {
    id: W.traChanh,
    name: "Hộ kinh doanh Trà Chanh Phố Cổ",
    code: "KH-0106",
    taxCode: "8099887766",
    contactName: "Đặng Thu Trang",
    email: "trachanhphoco@example.com",
    phone: "+84 977 204 588",
    status: "ACTIVE",
  },
];

/** Display names of the customers' portal accounts (`identity.app_user.full_name`). */
export const WORKSPACE_PEOPLE: Readonly<Record<string, string>> = Object.fromEntries(
  CUSTOMERS.map((c) => [ACCOUNTS[c.id as keyof typeof ACCOUNTS], c.contactName ?? c.name]),
);

const vnDay = (now: number, days: number) => VN_DATE.format(new Date(now + days * D));

/* ── Documents and installments ─────────────────────────────────────────────────────────── */

function documents(at: (o: number) => string): MockChatDocument[] {
  const doc = (
    kind: MockChatDocument["kind"],
    id: string,
    customerId: string,
    number: string,
    status: string,
    amount: number | null,
    created: number,
  ): MockChatDocument => ({
    kind,
    id,
    customerId,
    number,
    status,
    responsibleUserId: A.sale1,
    amount,
    currency: amount === null ? null : "VND",
    createdAt: at(created),
  });
  return [
    doc(
      "ORDER",
      W.orderCanTin,
      W.canTin,
      "SO-20261030-700085",
      "AWAITING_STOCK",
      35267400,
      -33 * D,
    ),
    doc(
      "ORDER",
      W.orderCanTin2,
      W.canTin,
      "SO-20261120-700069",
      "IN_PRODUCTION",
      22654080,
      -12 * D,
    ),
    doc("CONTRACT", u("4000", 10), W.canTin, "HD-20261030-700085-1", "SIGNED", null, -32 * D),
    doc("QUOTE", u("4000", 11), W.canTin, "QT-20261028-0098", "CONVERTED", null, -35 * D),
    doc(
      "PRODUCTION_ORDER",
      u("4000", 12),
      W.canTin,
      "PO-20261121-0041",
      "IN_PRODUCTION",
      null,
      -11 * D,
    ),
    doc("DESIGN", u("4000", 13), W.canTin, "Ly giấy 12oz Căn Tin Xanh", "APPROVED", null, -40 * D),
    doc("DESIGN_PROJECT", u("4000", 14), W.canTin, "Bộ ly Căn Tin 2026", "ACTIVE", null, -41 * D),
    doc("CUSTOMER_SKU", u("4000", 15), W.canTin, "CTX-LY-12OZ-XANH", "ACTIVE", null, -39 * D),
    doc("EINVOICE", u("4000", 16), W.canTin, "1C26TSF-00000123", "ISSUED", 12350000, -20 * D),
    doc("QUOTE", W.quoteXoiGa, W.xoiGa, "QT-20261201-0112", "SENT", 18900000, -D),
    doc("ORDER", W.orderXoiGa, W.xoiGa, "SO-20261118-700090", "CONFIRMED", 18900000, -14 * D),
    doc("ORDER", u("4000", 4), W.xoiGa, "SO-20261020-700050", "DELIVERED", 9720000, -43 * D),
    doc("ORDER", W.orderNuocEp, W.nuocEp, "SO-20261115-700031", "ON_HOLD", 41580000, -17 * D),
    doc(
      "ORDER",
      W.orderMinhPhatDone,
      W.minhPhat,
      "SO-20261101-700012",
      "DELIVERED",
      12960000,
      -31 * D,
    ),
    doc(
      "ORDER",
      W.orderMinhPhat,
      W.minhPhat,
      "SO-20261125-700101",
      "PENDING_CONTRACT",
      26460000,
      -7 * D,
    ),
    doc("QUOTE", u("4000", 21), W.minhPhat, "QT-20261120-0105", "EXPIRED", 15120000, -12 * D),
    doc("ORDER", W.orderCaPhe, W.caPhe, "SO-20261105-700020", "DELIVERED", 30240000, -27 * D),
    doc(
      "ORDER",
      W.orderTraChanh,
      W.traChanh,
      "SO-20261120-700077",
      "IN_PRODUCTION",
      45360000,
      -12 * D,
    ),
    // PRODUCT comes from the catalogue, no customer (D12.6)
    doc("PRODUCT", u("4000", 30), "", "Ly giấy 12oz (SP-LY-12OZ)", "ACTIVE", null, -90 * D),
    doc("PRODUCT", u("4000", 31), "", "Ly giấy 16oz (SP-LY-16OZ)", "ACTIVE", null, -90 * D),
    doc("PRODUCT", u("4000", 32), "", "Ly nhựa PP 500ml (SP-PP-500)", "ACTIVE", null, -90 * D),
  ];
}

function installments(now: number): MockChatInstallment[] {
  const row = (
    n: number,
    customerId: string,
    orderId: string,
    order: string,
    seq: number,
    amount: number,
    dueIn: number,
  ): MockChatInstallment => ({
    id: u("5000", n),
    customerId,
    contractId: u("5000", 100 + n),
    contractNumber: `HD-${order.slice(3)}-1`,
    orderId,
    orderNumber: order,
    seq,
    name: seq === 1 ? "Đặt cọc khi ký" : "Thanh toán sau giao hàng",
    amount,
    paidAmount: 0,
    currency: "VND",
    dueDate: vnDay(now, dueIn),
    status: dueIn > 0 ? "NOT_DUE" : "DUE",
  });
  return [
    row(1, W.canTin, W.orderCanTin, "SO-20261030-700085", 2, 24687180, -6),
    row(2, W.canTin, W.orderCanTin2, "SO-20261120-700069", 2, 15857856, 10),
    row(3, W.xoiGa, W.orderXoiGa, "SO-20261118-700090", 1, 5670000, 0),
    row(4, W.nuocEp, W.orderNuocEp, "SO-20261115-700031", 2, 29106000, -12),
    row(5, W.minhPhat, W.orderMinhPhat, "SO-20261125-700101", 1, 7938000, 3),
    row(6, W.traChanh, W.orderTraChanh, "SO-20261120-700077", 2, 31752000, 20),
  ];
}

/* ── Conversations and their threads ────────────────────────────────────────────────────── */

type Who = { type: "CUSTOMER" | "AGENT" | "SYSTEM"; id: string | null };
interface Line {
  at: number;
  who: Who;
  body: string;
  note?: boolean;
  mentions?: string[];
  card?: Omit<MockChatCard, "updatedAt">;
  contextId?: string;
}

const customerOf = (customerId: keyof typeof ACCOUNTS): Who => ({
  type: "CUSTOMER",
  id: ACCOUNTS[customerId],
});
const agent = (id: string): Who => ({ type: "AGENT", id });
const SYSTEM: Who = { type: "SYSTEM", id: null };

interface ConversationSpec {
  row: Partial<MockConversation> &
    Pick<MockConversation, "id" | "customerId" | "subject" | "status" | "assignedAgentId">;
  created: number;
  lines: Line[];
}

function conversationsOf(now: number, at: (o: number) => string): ConversationSpec[] {
  const dueIn = (days: number) => vnDay(now, days);
  const c1 = customerOf(W.canTin);
  const c2 = customerOf(W.xoiGa);
  const c3 = customerOf(W.nuocEp);
  const c4 = customerOf(W.minhPhat);
  const c5 = customerOf(W.caPhe);
  const c6 = customerOf(W.traChanh);
  const s1 = agent(A.sale1);
  const s2 = agent(A.sale2);
  return [
    {
      row: {
        id: W.cantinInternal,
        customerId: W.canTin,
        subject: "Giao trước phần hàng đã về",
        status: "WAITING_ON_INTERNAL",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-3 * D + 8 * M),
        statusChangedAt: at(-3 * D + 10 * M),
        resolutionDueAt: at(-D),
      },
      created: -3 * D,
      lines: [
        {
          at: -3 * D,
          who: c1,
          body: "Chào em, đơn SO-20261030-700085 có thể giao trước phần hàng đã về kho không? Bên anh đang thiếu ly.",
        },
        {
          at: -3 * D + 8 * M,
          who: s1,
          body: "Dạ để em kiểm tra số thùng đã nhập kho và hỏi lịch xe, em báo anh trong sáng nay ạ.",
        },
        {
          at: -3 * D + 9 * M,
          who: s1,
          note: true,
          mentions: [A.admin],
          body: "@Trần Minh Quang kiểm tra giúp em số thùng đơn SO-20261030-700085 đã nhập kho và khả năng giao trước một phần nhé.",
        },
        {
          at: -3 * D + 10 * M,
          who: s1,
          note: true,
          body: "Đã hỏi Bùi Thu Hà: Khách còn đợt 2 của HD-20261030-700085-1 quá hạn — giao trước một phần có cần thu đợt này trước không?",
        },
      ],
    },
    {
      row: {
        id: W.xoigaQuote,
        customerId: W.xoiGa,
        projectId: W.xoigaProject,
        subject: "Báo giá ly 12oz in logo",
        status: "ACTIVE",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-D + 15 * M),
        awaitingReplySince: at(-2 * H),
        resolutionDueAt: at(D),
      },
      created: -D,
      lines: [
        {
          at: -D,
          who: c2,
          body: "Chào em, chị cần báo giá 80 thùng ly giấy 12oz in logo Xôi Gà Sáng Sớm.",
        },
        { at: -D + 15 * M, who: s1, body: "Dạ em gửi chị báo giá QT-20261201-0112 ạ." },
        {
          at: -D + 16 * M,
          who: s1,
          body: "Báo giá QT-20261201-0112",
          card: {
            kind: "QUOTE",
            state: "OPEN",
            payload: {
              quoteId: W.quoteXoiGa,
              number: "QT-20261201-0112",
              status: "SENT",
              proposedTotal: 18900000,
              currency: "VND",
              validUntil: at(6 * D),
            },
          },
        },
        {
          at: -2 * H,
          who: c2,
          body: "Báo giá này em xem rồi, cho chị hỏi phí ship về Thủ Đức tính thế nào?",
        },
      ],
    },
    {
      row: {
        id: W.nuocepRedelivery,
        customerId: W.nuocEp,
        subject: "Giao lại đơn SO-20261115-700031",
        status: "WAITING_ON_CUSTOMER",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-2 * D + 45 * M),
        statusChangedAt: at(-2 * D + 46 * M),
      },
      created: -2 * D,
      lines: [
        {
          at: -2 * D,
          who: SYSTEM,
          body: "Giao không thành công: đơn SO-20261115-700031",
          card: {
            kind: "DELIVERY_FAILURE",
            state: "OPEN",
            payload: {
              caseId: u("4000", 40),
              orderId: W.orderNuocEp,
              orderNumber: "SO-20261115-700031",
              shipmentId: u("4100", 41),
              shipmentCode: null,
              status: "REDELIVERY",
              reasonCode: "REFUSED",
              redeliveryMode: "WITH_BATCH",
              travelsWithBatchSeq: 2,
              feeGross: 1650000,
              currency: "VND",
              redeliveredShipmentId: null,
              redeliveredShipmentCode: null,
              updatedAt: at(-2 * D + 40 * M),
            },
          },
        },
        { at: -2 * D + 30 * M, who: c3, body: "Hôm đó bên mình đóng cửa sớm, xin lỗi em." },
        {
          at: -2 * D + 45 * M,
          who: s1,
          body: "Dạ không sao ạ. Em xếp giao lại cùng đợt 2; phí chuyến hỏng 1.650.000 ₫ cộng vào đợt thanh toán. Anh xác nhận giúp em nhé.",
        },
      ],
    },
    {
      row: {
        id: W.minhphatResolved,
        customerId: W.minhPhat,
        subject: "Hoá đơn đơn SO-20261101-700012",
        status: "RESOLVED",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-4 * D + 20 * M),
        resolvedAt: at(-D),
        reopenUntil: at(13 * D),
        statusChangedAt: at(-D),
      },
      created: -4 * D,
      lines: [
        { at: -4 * D, who: c4, body: "Em gửi chị hoá đơn đơn SO-20261101-700012 nhé." },
        {
          at: -4 * D + 20 * M,
          who: s1,
          body: "Dạ hoá đơn điện tử đã gửi vào e-mail tam.vt@minhphat.example ạ.",
        },
        {
          at: -3 * D,
          who: SYSTEM,
          body: "Đơn SO-20261101-700012: DELIVERED",
          card: {
            kind: "ORDER_STATUS",
            state: "OPEN",
            payload: {
              orderId: W.orderMinhPhatDone,
              orderNumber: "SO-20261101-700012",
              status: "DELIVERED",
            },
          },
        },
        { at: -D - 10 * M, who: c4, body: "Cảm ơn em, chị đã nhận hoá đơn." },
        { at: -D - 5 * M, who: s1, body: "Dạ cảm ơn chị, cần gì chị nhắn em ạ." },
      ],
    },
    {
      row: {
        id: W.capheAssigned,
        customerId: W.caPhe,
        projectId: W.capheProject,
        subject: "In ly 16oz cho chi nhánh mới",
        status: "ASSIGNED",
        assignedAgentId: A.sale1,
        general: true,
        awaitingReplySince: at(-50 * M),
        firstResponseDueAt: at(-35 * M),
      },
      created: -50 * M,
      lines: [
        {
          at: -50 * M,
          who: c5,
          body: "Chào shop, bên mình muốn in 120 thùng ly 16oz cho chi nhánh mới, cần trước 20/12.",
        },
      ],
    },
    {
      row: {
        id: W.trachanhCancel,
        customerId: W.traChanh,
        subject: "Huỷ đơn SO-20261120-700077",
        status: "ACTIVE",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-2 * D + 20 * M),
        awaitingReplySince: at(-26 * H),
        resolutionDueAt: at(-2 * H),
      },
      created: -2 * D,
      lines: [
        {
          at: -2 * D,
          who: c6,
          body: "Chị muốn huỷ đơn SO-20261120-700077 vì quán tạm đóng cửa sửa chữa.",
        },
        {
          at: -2 * D + 5 * M,
          who: SYSTEM,
          body: "Yêu cầu huỷ đơn SO-20261120-700077",
          card: {
            kind: "CANCELLATION_REQUEST",
            state: "OPEN",
            payload: {
              requestId: u("4000", 41),
              orderId: W.orderTraChanh,
              orderNumber: "SO-20261120-700077",
              status: "PENDING",
              reasonCode: "CUSTOMER_REQUEST",
              requestedAt: at(-2 * D + 5 * M),
              decidedAt: null,
              decisionNote: null,
              retainedAmount: null,
              currency: "VND",
            },
          },
        },
        {
          at: -2 * D + 20 * M,
          who: s1,
          body: "Dạ em đã nhận yêu cầu huỷ, em kiểm tra tiến độ in và báo chị phí phát sinh nếu có ạ.",
        },
        { at: -26 * H, who: c6, body: "Em kiểm tra giúp chị nhé, chị cần sớm." },
        {
          at: -3 * H,
          who: s2,
          note: true,
          mentions: [A.sale1],
          body: "@Phan Thị Ngọc khách này em từng làm, hợp đồng có điều khoản phí huỷ 5% nếu đã đặt in.",
        },
      ],
    },
    {
      row: {
        id: W.cantinProgress,
        customerId: W.canTin,
        subject: "Tiến độ in đợt 2 đơn SO-20261120-700069",
        status: "ACTIVE",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-6 * D + 30 * M),
      },
      created: -6 * D,
      lines: [
        { at: -6 * D, who: c1, body: "Em ơi đợt 2 đơn SO-20261120-700069 bao giờ in xong?" },
        { at: -6 * D + 30 * M, who: s1, body: "Dạ em kiểm tra với bên in và báo anh ạ." },
        { at: -2 * D, who: SYSTEM, body: "Đã gộp cuộc trò chuyện «Hỏi tiến độ in» vào đây" },
        {
          at: -D,
          who: SYSTEM,
          body: "Tiến độ in đợt 2 đơn SO-20261120-700069",
          card: {
            kind: "PRODUCTION_PROGRESS",
            state: "OPEN",
            payload: {
              productionOrderId: u("4000", 12),
              orderId: W.orderCanTin2,
              orderNumber: "SO-20261120-700069",
              batchSeq: 2,
              stage: "PRINTING",
              expectedCompletionDate: dueIn(5),
              cartonsOrdered: 120,
              cartonsReceived: 0,
              updatedAt: at(-D),
            },
          },
        },
        {
          at: -20 * H,
          who: s1,
          body: `Đợt 2 đang in, dự kiến xong ngày ${dueIn(5).split("-").reverse().join("/")}; em báo anh khi hàng về kho ạ.`,
        },
      ],
    },
    {
      row: {
        id: W.cantinMerged,
        customerId: W.canTin,
        subject: "Hỏi tiến độ in",
        status: "CLOSED",
        assignedAgentId: A.sale2,
        firstRespondedAt: at(-3 * D + 3 * H),
        mergedIntoId: W.cantinProgress,
        mergedAt: at(-2 * D),
        mergedBy: A.admin,
        resolvedAt: at(-2 * D),
        statusChangedAt: at(-2 * D),
      },
      created: -3 * D + 2 * H,
      lines: [
        { at: -3 * D + 2 * H, who: c1, body: "Cho anh hỏi tiến độ in đợt 2 với." },
        { at: -3 * D + 3 * H, who: s2, body: "Dạ em đang hỏi bên in ạ." },
        {
          at: -2 * D,
          who: SYSTEM,
          body: "Cuộc trò chuyện này đã được gộp vào «Tiến độ in đợt 2 đơn SO-20261120-700069»",
        },
      ],
    },
    {
      row: {
        id: W.xoigaEscalated,
        customerId: W.xoiGa,
        subject: "Trả hàng ly bị lem mực",
        status: "ESCALATED",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-D - 3 * H),
        escalationReason: "Khách đòi bồi thường phí vận chuyển ngoài phần hoàn tiền.",
        escalatedToId: A.admin,
        escalatedAt: at(-3 * H),
        statusChangedAt: at(-3 * H),
      },
      created: -D - 5 * H,
      lines: [
        {
          at: -D - 5 * H,
          who: SYSTEM,
          body: "Yêu cầu trả hàng RMA-20261201-0007",
          card: {
            kind: "RETURN_REQUEST",
            state: "OPEN",
            payload: {
              returnRequestId: u("4000", 42),
              rmaNumber: "RMA-20261201-0007",
              orderId: W.orderXoiGa,
              orderNumber: "SO-20261118-700090",
              status: "AWAITING_RETURN",
              returnDeadline: dueIn(6),
              lines: [
                {
                  sku: "XG-LY-12OZ-IN2M",
                  productName: "Ly giấy 12oz in 2 màu",
                  requestedQuantity: 6,
                  approvedQuantity: 6,
                },
              ],
              refundedAmount: null,
              currency: "VND",
              updatedAt: at(-D - 4 * H),
            },
          },
        },
        {
          at: -D - 4 * H,
          who: c2,
          body: "6 thùng ly bị lem mực, chị muốn đổi lại và được bồi thường thêm phí vận chuyển.",
        },
        {
          at: -D - 3 * H,
          who: s1,
          body: "Dạ em đã ghi nhận yêu cầu trả hàng; phần bồi thường thêm em xin ý kiến quản lý ạ.",
        },
      ],
    },
    {
      row: {
        id: W.nuocepSnoozed,
        customerId: W.nuocEp,
        subject: "Ảnh mẫu nắp ly mới",
        status: "ACTIVE",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-4 * H),
        snoozedUntil: at(3 * H),
        snoozedBy: A.sale1,
      },
      created: -5 * H,
      lines: [
        { at: -5 * H, who: c3, body: "Mẫu nắp ly mới bao giờ có hình chụp vậy em?" },
        { at: -4 * H, who: s1, body: "Dạ chiều nay bên in gửi ảnh, em gửi anh ngay khi có ạ." },
      ],
    },
    {
      row: {
        id: W.capheReopened,
        customerId: W.caPhe,
        subject: "Biên bản giao hàng SO-20261105-700020",
        status: "REOPENED",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-5 * D + 10 * M),
        resolvedAt: at(-3 * D),
        reopenUntil: at(11 * D),
        awaitingReplySince: at(-30 * M),
        statusChangedAt: at(-30 * M),
      },
      created: -5 * D,
      lines: [
        { at: -5 * D, who: c5, body: "Cho mình xin biên bản giao hàng đơn SO-20261105-700020." },
        { at: -5 * D + 10 * M, who: s1, body: "Dạ em gửi anh biên bản ở đây ạ." },
        {
          at: -30 * M,
          who: c5,
          body: "Biên bản thiếu chữ ký bên vận chuyển, em kiểm tra lại giúp mình.",
        },
      ],
    },
    {
      row: {
        id: W.minhphatAutoClosed,
        customerId: W.minhPhat,
        subject: "Báo giá thùng carton 5 lớp",
        status: "AUTO_CLOSED",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-12 * D),
        resolvedAt: at(-5 * D),
        reopenUntil: at(9 * D),
        statusChangedAt: at(-5 * D),
      },
      created: -12 * D,
      lines: [
        { at: -12 * D, who: c4, body: "Gửi giúp chị báo giá thùng carton 5 lớp in 1 màu." },
        {
          at: -12 * D + 20 * M,
          who: s1,
          body: "Em gửi chị báo giá QT-20261120-0105, chị xem và phản hồi giúp em ạ.",
        },
      ],
    },
    {
      row: {
        id: W.trachanhClosed,
        customerId: W.traChanh,
        subject: "Đổi địa chỉ giao",
        status: "CLOSED",
        assignedAgentId: A.sale1,
        firstRespondedAt: at(-30 * D + 10 * M),
        resolvedAt: at(-29 * D),
        reopenUntil: at(-15 * D),
        statusChangedAt: at(-15 * D),
      },
      created: -30 * D,
      lines: [
        { at: -30 * D, who: c6, body: "Đổi địa chỉ giao sang 12 Lê Lợi giúp chị." },
        { at: -30 * D + 10 * M, who: s1, body: "Dạ em đã cập nhật địa chỉ giao ạ." },
      ],
    },
    {
      row: {
        id: W.capheNew,
        customerId: W.caPhe,
        subject: "Hỏi ly giấy 8oz",
        status: "NEW",
        assignedAgentId: null,
        general: true,
        awaitingReplySince: at(-3 * M),
        firstResponseDueAt: at(12 * M),
      },
      created: -3 * M,
      lines: [{ at: -3 * M, who: c5, body: "Shop có in ly giấy 8oz không ạ?" }],
    },
    {
      row: {
        id: W.nuocepQueued,
        customerId: W.nuocEp,
        subject: "Báo giá gấp ly nhựa PP 500ml",
        status: "QUEUED",
        assignedAgentId: null,
        general: true,
        awaitingReplySince: at(-2 * H),
        firstResponseDueAt: at(-105 * M),
        requeuedAt: at(-40 * M),
      },
      created: -2 * H,
      lines: [
        {
          at: -2 * H,
          who: c3,
          body: "Cần báo giá gấp 50 thùng ly nhựa PP 500ml, giao trong tuần sau.",
        },
      ],
    },
    {
      row: {
        id: W.minhphatSale2,
        customerId: W.minhPhat,
        subject: "Phụ lục giao thêm 20 thùng",
        status: "ACTIVE",
        assignedAgentId: A.sale2,
        firstRespondedAt: at(-D + 20 * M),
      },
      created: -D,
      lines: [
        {
          at: -D,
          who: c4,
          body: "Bên chị muốn bổ sung phụ lục hợp đồng giao thêm 20 thùng ly 16oz.",
        },
        { at: -D + 20 * M, who: s2, body: "Dạ em hỏi kho về khả năng giao thêm ạ." },
        {
          at: -D + 21 * M,
          who: s2,
          note: true,
          body: "Đã hỏi Trần Minh Quang: Kho còn chỗ cho 20 thùng ly 16oz giao kèm đợt 2 không?",
        },
        {
          at: -20 * H,
          who: agent(A.admin),
          note: true,
          body: "Trả lời Đỗ Quốc Huy: Còn đủ chỗ, giao kèm đợt 2 được.",
        },
        {
          at: -19 * H,
          who: s2,
          body: "Dạ kho xác nhận giao kèm đợt 2 được, em soạn phụ lục gửi chị ạ.",
        },
      ],
    },
  ];
}

/** Context rows (D3): the primary document each conversation is about. */
function contexts(at: (o: number) => string): MockChatContext[] {
  const ctx = (n: number, conversationId: string, kind: string, refId: string, offset: number) => ({
    id: u("8000", n),
    conversationId,
    kind,
    refId,
    primary: true,
    attachedAt: at(offset),
  });
  return [
    ctx(1, W.cantinInternal, "ORDER", W.orderCanTin, -3 * D),
    ctx(2, W.xoigaQuote, "QUOTE", W.quoteXoiGa, -D + 16 * M),
    ctx(3, W.nuocepRedelivery, "ORDER", W.orderNuocEp, -2 * D),
    ctx(4, W.minhphatResolved, "ORDER", W.orderMinhPhatDone, -4 * D),
    ctx(6, W.trachanhCancel, "ORDER", W.orderTraChanh, -2 * D),
    ctx(7, W.cantinProgress, "ORDER", W.orderCanTin2, -6 * D),
    ctx(8, W.cantinMerged, "ORDER", W.orderCanTin2, -3 * D + 2 * H),
    ctx(9, W.xoigaEscalated, "ORDER", W.orderXoiGa, -D - 5 * H),
    ctx(11, W.capheReopened, "ORDER", W.orderCaPhe, -5 * D),
    ctx(16, W.minhphatSale2, "ORDER", W.orderMinhPhat, -D),
  ];
}

function event(
  n: number,
  conversationId: string,
  type: string,
  at: string,
  actorId: string | null,
  extra: Partial<MockChatEvent> = {},
): MockChatEvent {
  return {
    id: u("7000", n),
    conversationId,
    type,
    actorType: actorId ? "AGENT" : "SYSTEM",
    actorId,
    at,
    from: null,
    to: null,
    contextId: null,
    targetUserId: null,
    note: null,
    detail: null,
    ...extra,
  };
}

const moved = (from: ChatConversationStatus, to: ChatConversationStatus) => ({ from, to });

function events(at: (o: number) => string): MockChatEvent[] {
  return [
    event(1, W.cantinInternal, "ASSIGNED", at(-3 * D), null, { targetUserId: A.sale1 }),
    event(
      2,
      W.cantinInternal,
      "STATUS_CHANGED",
      at(-3 * D + 8 * M),
      A.sale1,
      moved("ASSIGNED", "ACTIVE"),
    ),
    event(3, W.cantinInternal, "INTERNAL_REQUEST_OPENED", at(-3 * D + 10 * M), A.sale1, {
      targetUserId: A.accountant,
    }),
    event(
      4,
      W.cantinInternal,
      "STATUS_CHANGED",
      at(-3 * D + 10 * M),
      A.sale1,
      moved("ACTIVE", "WAITING_ON_INTERNAL"),
    ),
    event(5, W.xoigaQuote, "CLAIMED", at(-D + 5 * M), A.sale1),
    event(6, W.xoigaQuote, "CONTEXT_ATTACHED", at(-D + 16 * M), A.sale1, {
      contextId: u("8000", 2),
    }),
    event(
      7,
      W.nuocepRedelivery,
      "STATUS_CHANGED",
      at(-2 * D + 46 * M),
      A.sale1,
      moved("ACTIVE", "WAITING_ON_CUSTOMER"),
    ),
    event(8, W.minhphatResolved, "STATUS_CHANGED", at(-D), A.sale1, moved("ACTIVE", "RESOLVED")),
    event(9, W.capheAssigned, "ASSIGNED", at(-50 * M), null, { targetUserId: A.sale1 }),
    event(10, W.trachanhCancel, "TRANSFERRED", at(-2 * D + 10 * M), A.sale2, {
      targetUserId: A.sale1,
    }),
    event(11, W.cantinProgress, "MERGED", at(-2 * D), A.admin, {
      detail: { from: W.cantinMerged, by: A.admin },
    }),
    event(12, W.cantinMerged, "MERGED", at(-2 * D), A.admin, {
      detail: { into: W.cantinProgress, by: A.admin },
    }),
    event(13, W.xoigaEscalated, "STATUS_CHANGED", at(-3 * H), A.sale1, {
      ...moved("ACTIVE", "ESCALATED"),
      targetUserId: A.admin,
      note: "Khách đòi bồi thường phí vận chuyển ngoài phần hoàn tiền.",
    }),
    event(14, W.nuocepSnoozed, "SNOOZED", at(-4 * H + M), A.sale1),
    event(15, W.capheReopened, "STATUS_CHANGED", at(-3 * D), A.sale1, moved("ACTIVE", "RESOLVED")),
    event(16, W.capheReopened, "STATUS_CHANGED", at(-30 * M), null, moved("RESOLVED", "REOPENED")),
    event(
      17,
      W.minhphatAutoClosed,
      "STATUS_CHANGED",
      at(-5 * D),
      null,
      moved("WAITING_ON_CUSTOMER", "AUTO_CLOSED"),
    ),
    event(18, W.nuocepQueued, "QUEUED", at(-40 * M), null),
    event(19, W.minhphatSale2, "INTERNAL_REQUEST_OPENED", at(-D + 21 * M), A.sale2, {
      targetUserId: A.admin,
    }),
    event(20, W.minhphatSale2, "INTERNAL_REQUEST_ANSWERED", at(-20 * H), A.admin, {
      targetUserId: A.sale2,
    }),
    // History behind the bell entries (D10 B4, B6, B7, B9)
    event(21, W.cantinProgress, "STATUS_CHANGED", at(-5 * D), A.sale1, {
      ...moved("ACTIVE", "ESCALATED"),
      targetUserId: A.admin,
      note: "Khách xin dời lịch in sớm hơn hợp đồng.",
    }),
    event(
      22,
      W.cantinProgress,
      "STATUS_CHANGED",
      at(-4 * D),
      A.admin,
      moved("ESCALATED", "ACTIVE"),
    ),
    event(23, W.nuocepRedelivery, "INTERNAL_REQUEST_OPENED", at(-2 * D + 35 * M), A.sale1, {
      targetUserId: A.admin,
    }),
    event(24, W.nuocepRedelivery, "INTERNAL_REQUEST_ANSWERED", at(-2 * D + 40 * M), A.admin, {
      targetUserId: A.sale1,
    }),
    event(25, W.xoigaQuote, "INTERNAL_REQUEST_OPENED", at(-D + 18 * M), A.sale1, {
      targetUserId: A.accountant,
    }),
    event(26, W.xoigaQuote, "INTERNAL_REQUEST_WITHDRAWN", at(-D + 25 * M), A.sale1, {
      targetUserId: A.accountant,
    }),
    event(27, W.xoigaQuote, "SNOOZED", at(-D + 30 * M), A.sale1, {
      detail: { until: at(-D + 210 * M) },
    }),
    event(28, W.xoigaQuote, "UNSNOOZED", at(-D + 210 * M), null, { detail: { reason: "DUE" } }),
  ];
}

function internalRequests(at: (o: number) => string): MockInternalRequest[] {
  return [
    {
      id: W.requestToAccountant,
      conversationId: W.cantinInternal,
      askedBy: A.sale1,
      assigneeId: A.accountant,
      contextId: u("8000", 1),
      question:
        "Khách còn đợt 2 của HD-20261030-700085-1 quá hạn — giao trước một phần có cần thu đợt này trước không?",
      status: "OPEN",
      askedAt: at(-3 * D + 10 * M),
      answer: null,
      answeredAt: null,
      withdrawnBy: null,
      withdrawnAt: null,
      withdrawnReason: null,
    },
    {
      id: W.requestAnswered,
      conversationId: W.minhphatSale2,
      askedBy: A.sale2,
      assigneeId: A.admin,
      contextId: u("8000", 16),
      question: "Kho còn chỗ cho 20 thùng ly 16oz giao kèm đợt 2 không?",
      status: "ANSWERED",
      askedAt: at(-D + 21 * M),
      answer: "Còn đủ chỗ, giao kèm đợt 2 được.",
      answeredAt: at(-20 * H),
      withdrawnBy: null,
      withdrawnAt: null,
      withdrawnReason: null,
    },
    {
      id: u("6000", 3),
      conversationId: W.nuocepRedelivery,
      askedBy: A.sale1,
      assigneeId: A.admin,
      contextId: u("8000", 3),
      question: "Chuyến giao lại của đơn SO-20261115-700031 đi cùng đợt 2 được không?",
      status: "ANSWERED",
      askedAt: at(-2 * D + 35 * M),
      answer: "Được, xe đợt 2 còn chỗ 40 thùng.",
      answeredAt: at(-2 * D + 40 * M),
      withdrawnBy: null,
      withdrawnAt: null,
      withdrawnReason: null,
    },
    {
      id: u("6000", 4),
      conversationId: W.xoigaQuote,
      askedBy: A.sale1,
      assigneeId: A.accountant,
      contextId: u("8000", 2),
      question: "Khách xin trả chậm đợt cọc 3 ngày, có cần duyệt công nợ không?",
      status: "WITHDRAWN",
      askedAt: at(-D + 18 * M),
      answer: null,
      answeredAt: null,
      withdrawnBy: A.sale1,
      withdrawnAt: at(-D + 25 * M),
      withdrawnReason: "BY_STAFF",
    },
  ];
}

export interface WorkspaceSeed {
  conversations: MockConversation[];
  messages: MockChatMessage[];
  contexts: MockChatContext[];
  markers: MockReadMarker[];
  customers: MockChatCustomer[];
  documents: MockChatDocument[];
  installments: MockChatInstallment[];
  internalRequests: MockInternalRequest[];
  events: MockChatEvent[];
}

/** Read markers: Sales read up to `staffSeq`, the customer up to `customerSeq` (D12.3 "Khách đã xem"). */
const MARKERS: Record<string, { staff?: number; customer?: number }> = {
  [W.cantinInternal]: { staff: 4, customer: 2 },
  [W.xoigaQuote]: { staff: 3, customer: 3 },
  [W.nuocepRedelivery]: { staff: 3, customer: 3 },
  [W.minhphatResolved]: { staff: 5, customer: 5 },
  [W.trachanhCancel]: { staff: 3, customer: 3 },
  [W.cantinProgress]: { staff: 5, customer: 5 },
  [W.cantinMerged]: { staff: 3, customer: 2 },
  [W.xoigaEscalated]: { staff: 3, customer: 3 },
  [W.nuocepSnoozed]: { staff: 2, customer: 1 },
  [W.capheReopened]: { staff: 2, customer: 2 },
  [W.minhphatAutoClosed]: { staff: 2 },
  [W.trachanhClosed]: { staff: 2, customer: 2 },
  [W.minhphatSale2]: { staff: 5, customer: 4 },
};

export function workspaceSeed(now: number): WorkspaceSeed {
  const at = (offset: number) => new Date(now + offset).toISOString();
  const conversations: MockConversation[] = [];
  const messages: MockChatMessage[] = [];
  const markers: MockReadMarker[] = [];
  conversationsOf(now, at).forEach((spec, index) => {
    const id = spec.row.id;
    const thread = spec.lines.map((line, i): MockChatMessage => ({
      id: u("3000", (index + 1) * 100 + i + 1),
      conversationId: id,
      seq: i + 1,
      kind: line.note ? "INTERNAL_NOTE" : line.card ? "CARD" : "TEXT",
      visibility: line.note ? "STAFF" : "CUSTOMER",
      senderType: line.who.type,
      senderId: line.who.id,
      body: line.body,
      clientMessageId: null,
      contextId: line.contextId ?? null,
      card: line.card ? { ...line.card, updatedAt: null } : null,
      attachments: [],
      mentions: line.mentions ?? [],
      sentAt: at(line.at),
    }));
    messages.push(...thread);
    const last = thread[thread.length - 1];
    conversations.push({
      escalationReason: null,
      firstResponseDueAt: null,
      firstRespondedAt: null,
      resolutionDueAt: null,
      resolvedAt: null,
      reopenUntil: null,
      csatScore: null,
      csatComment: null,
      csatSubmittedAt: null,
      general: false,
      ...spec.row,
      createdAt: at(spec.created),
      lastMessageSeq: last?.seq ?? 0,
      lastMessageAt: last?.sentAt ?? null,
    });
    const marker = MARKERS[id];
    const staffReader = spec.row.assignedAgentId;
    const seqAt = (seq: number) => thread[seq - 1]?.sentAt ?? at(spec.created);
    if (marker?.staff && staffReader)
      markers.push({
        conversationId: id,
        userId: staffReader,
        seq: marker.staff,
        at: seqAt(marker.staff),
      });
    const account = ACCOUNTS[spec.row.customerId as keyof typeof ACCOUNTS];
    if (marker?.customer && account)
      markers.push({
        conversationId: id,
        userId: account,
        seq: marker.customer,
        at: new Date(Date.parse(seqAt(marker.customer)) + 2 * M).toISOString(),
      });
  });
  return {
    conversations,
    messages,
    contexts: contexts(at),
    markers,
    customers: CUSTOMERS.map((c) => ({ ...c })),
    documents: documents(at),
    installments: installments(now),
    internalRequests: internalRequests(at),
    events: events(at),
  };
}
