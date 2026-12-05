/**
 * Seed of chat by deal, option A (owner decisions 2026-12-05; only USE_MOCK=true): the project conversation "Bao bì Tết
 * 2027" of "Khách hàng demo", answered by the Sales demo account (USER-SALE-01), walked like the approved mockup —
 * - deal 1 (QT-20261118-0012 · SO-20261120-0034): quote, signed contract, installments 2/3 paid, lot 1 delivered,
 *   an issued invoice, a payment reminder the customer answers and a note replying to that;
 * - deal 2 (QT-20261126-0019): a quote request drawn into a quote waiting for the customer, a quote-reply each way;
 * - deal 3 (QT-20261204-0023): a draft quote of the project with no message yet (Sales may tag a message with it);
 * - "Thiết kế": design files and an approval line; and messages with no deal (shown only under "Tất cả").
 * Under four deals → chips. The project "Ly logo xanh 2026" gets three more deals beside its real one (QT-20261120-9001,
 * `mock-chat-deals.ts`) → four, the "Giao dịch 4" dropdown, with its messages untagged to try "Gắn vào deal".
 *
 * ASSUMPTION: mock-only demo data (numbers, totals, dates): the BE derives deals from its own documents. Ids of the
 * static deals open no page in the mock. Times are relative to `now`.
 */

import { CHAT_COMPANY_BANK, CHAT_SEED } from "./mock-chat-seed";
import { mockXanhPreviewUrl } from "./mock-chat-seed-projects-data";
import { WORKSPACE_ACTORS } from "./mock-chat-seed-workspace";
import { MOCK_PROJECT_TET, MOCK_PROJECT_XANH } from "./mock-quote-project";

import type {
  MockChatAttachment,
  MockChatCard,
  MockChatContext,
  MockChatMessage,
  MockConversation,
  MockReadMarker,
} from "./mock-chat-seed";

/** Stable UUIDs of this seed: block `c4a7d000`, number in the last group. */
const u = (n: number) => `c4a7d000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const M = 60_000;
const H = 60 * M;
const D = 24 * H;

export const DEAL_CHAT_SEED = {
  conversation: u(1),
  context: u(2),
  deal1Quote: u(11),
  deal2Quote: u(12),
  deal3Quote: u(13),
  deal1Order: u(21),
  deal1Contract: u(31),
  deal1Shipment: u(41),
  deal1Invoice: u(51),
  deal2Request: u(71),
  /** The deal-less customer question at the end of the thread (to try "Gắn vào deal"). */
  untaggedQuestion: u(119),
} as const;

const S = DEAL_CHAT_SEED;
const PROJECT_NAME = "Bao bì Tết 2027";
const DESIGN = "DESIGN";

/** The dossier of a deal as the mock keeps it (contract §6 shape, without the counts the routes work out). */
export interface MockDealRecord {
  key: string;
  customerId: string;
  projectId: string | null;
  quote: { id: string; number: string; status: string } | null;
  order: { id: string; number: string; status: string; total: number; currency: string } | null;
  contract: { id: string; number: string; status: string } | null;
  installments: {
    paid: number;
    total: number;
    paidAmount: number;
    totalAmount: number;
    outstanding: number;
    nextDueDate: string | null;
    nextDueAmount: number | null;
  } | null;
  shipping: {
    deliveryBatches: number;
    shipments: {
      id: string;
      code: string;
      status: string;
      deliveryBatchSeq: number | null;
      handedOverAt: string | null;
      outcomeAt: string | null;
    }[];
  } | null;
  invoices: {
    id: string;
    code: string;
    symbol: string | null;
    invoiceNumber: number | null;
    issueDate: string | null;
    grandTotal: number;
    currency: string;
    status: string;
  }[];
}

const quoteOnly = (
  key: string,
  projectId: string,
  number: string,
  status: string,
): MockDealRecord => ({
  key,
  customerId: CHAT_SEED.demoCustomer,
  projectId,
  quote: { id: key, number, status },
  order: null,
  contract: null,
  installments: null,
  shipping: null,
  invoices: [],
});

/** The static deals: the three of "Bao bì Tết 2027", three more of "Ly logo xanh 2026". */
export function staticDeals(now: number): MockDealRecord[] {
  const day = (offset: number) => new Date(now + offset).toISOString();
  return [
    {
      key: S.deal1Quote,
      customerId: CHAT_SEED.demoCustomer,
      projectId: MOCK_PROJECT_TET,
      quote: { id: S.deal1Quote, number: "QT-20261118-0012", status: "CONVERTED" },
      order: {
        id: S.deal1Order,
        number: "SO-20261120-0034",
        status: "PARTIALLY_FULFILLED",
        total: 96_800_000,
        currency: "VND",
      },
      contract: { id: S.deal1Contract, number: "HD-20261120-0021", status: "SIGNED" },
      installments: {
        paid: 2,
        total: 3,
        paidAmount: 67_760_000,
        totalAmount: 96_800_000,
        outstanding: 29_040_000,
        nextDueDate: day(14 * D).slice(0, 10),
        nextDueAmount: 29_040_000,
      },
      shipping: {
        deliveryBatches: 2,
        shipments: [
          {
            id: S.deal1Shipment,
            code: "SH-20261129-0007",
            status: "DELIVERED",
            deliveryBatchSeq: 1,
            handedOverAt: day(-6 * D),
            outcomeAt: day(-6 * D + 7 * H),
          },
        ],
      },
      invoices: [
        {
          id: S.deal1Invoice,
          code: "EI-20261130-0003",
          symbol: "C26TAA",
          invoiceNumber: 123,
          issueDate: day(-5 * D).slice(0, 10),
          grandTotal: 48_400_000,
          currency: "VND",
          status: "ISSUED",
        },
      ],
    },
    quoteOnly(S.deal2Quote, MOCK_PROJECT_TET, "QT-20261126-0019", "SENT"),
    quoteOnly(S.deal3Quote, MOCK_PROJECT_TET, "QT-20261204-0023", "DRAFT"),
    quoteOnly(u(14), MOCK_PROJECT_XANH, "QT-20261201-9105", "SENT"),
    quoteOnly(u(15), MOCK_PROJECT_XANH, "QT-20261203-9106", "DRAFT"),
    quoteOnly(u(16), MOCK_PROJECT_XANH, "QT-20261128-9104", "EXPIRED"),
  ];
}

const customer = { senderType: "CUSTOMER" as const, senderId: CHAT_SEED.khachHang };
const agent = { senderType: "AGENT" as const, senderId: WORKSPACE_ACTORS.sale1 };
const system = { senderType: "SYSTEM" as const, senderId: null };

interface Line {
  id: string;
  offset: number;
  who: Pick<MockChatMessage, "senderType" | "senderId">;
  body: string | null;
  deal?: string;
  replyToId?: string;
  note?: boolean;
  card?: Omit<MockChatCard, "updatedAt">;
  file?: { name: string; type: string };
}

const transfer = (
  seq: number,
  name: string,
  amount: number,
  extra: Record<string, unknown> = {},
) => ({
  orderId: S.deal1Order,
  orderNumber: "SO-20261120-0034",
  contractNumber: "HD-20261120-0021",
  projectName: PROJECT_NAME,
  seq,
  name,
  amount,
  currency: "VND",
  transferContent: `HD0021 DOT${seq}`,
  bank: { ...CHAT_COMPANY_BANK },
  ...extra,
});

function lines(now: number): Line[] {
  const dueIn = (offset: number) => new Date(now + offset).toISOString().slice(0, 10);
  return [
    {
      id: u(101),
      offset: -16 * D,
      who: customer,
      body: "Mình gửi bản in ly 12oz mẫu Tết, nhờ bên em xem giúp.",
      deal: DESIGN,
      file: { name: "ly-12oz-tet-v2.pdf", type: "application/pdf" },
    },
    {
      id: u(102),
      offset: -16 * D + 28 * M,
      who: agent,
      body: "Logo lệch 2 mm, em chỉnh thành bản v3 rồi ạ.",
      deal: DESIGN,
      file: { name: "ly-12oz-tet-v3.pdf", type: "application/pdf" },
    },
    {
      id: u(103),
      offset: -16 * D + 53 * M,
      who: system,
      body: "Thiết kế Ly 12oz Tết v3 đã duyệt",
      deal: DESIGN,
    },
    {
      id: u(104),
      offset: -16 * D + 5 * H,
      who: system,
      body: "Báo giá QT-20261118-0012",
      card: {
        kind: "QUOTE",
        state: "ACTED",
        payload: {
          quoteId: S.deal1Quote,
          number: "QT-20261118-0012",
          status: "CONVERTED",
          acceptedTotal: 96_800_000,
          currency: "VND",
          convertedOrderId: S.deal1Order,
          convertedOrderNumber: "SO-20261120-0034",
          projectName: PROJECT_NAME,
        },
      },
    },
    {
      id: u(105),
      offset: -14 * D,
      who: system,
      body: "Hợp đồng HD-20261120-0021",
      card: {
        kind: "CONTRACT",
        state: "ACTED",
        payload: {
          orderId: S.deal1Order,
          number: "HD-20261120-0021",
          status: "SIGNED",
          totalAmount: 96_800_000,
          currency: "VND",
          projectName: PROJECT_NAME,
        },
      },
    },
    {
      id: u(106),
      offset: -14 * D + 3 * M,
      who: system,
      body: "Thông tin chuyển khoản đợt 1",
      card: { kind: "PAYMENT_INFO", state: "ACTED", payload: transfer(1, "Đặt cọc", 29_040_000) },
    },
    {
      id: u(107),
      offset: -8 * D,
      who: customer,
      body: "Bên mình muốn làm thêm nắp ly 90 mm in logo cho dự án này.",
    },
    {
      id: u(108),
      offset: -8 * D + 4 * M,
      who: system,
      body: `Yêu cầu báo giá: ${PROJECT_NAME}`,
      card: {
        kind: "QUOTE_REQUEST",
        state: "ACTED",
        payload: {
          scope: "PROJECT",
          requestId: S.deal2Request,
          projectId: MOCK_PROJECT_TET,
          projectName: PROJECT_NAME,
          status: "QUOTED",
          desiredDeliveryDate: dueIn(10 * D),
          approvedCount: 1,
          lineCount: 1,
          lines: [
            {
              designId: u(81),
              designName: "Nắp ly 90 mm in logo",
              designStatus: "APPROVED",
              customerSku: "NAP-90-LOGO-TET",
              cartons: 20,
              returnReason: null,
            },
          ],
          quoteId: S.deal2Quote,
          quoteNumber: "QT-20261126-0019",
          merge: null,
        },
      },
    },
    {
      id: u(109),
      offset: -8 * D + 6 * H,
      who: system,
      body: "Báo giá QT-20261126-0019",
      card: {
        kind: "QUOTE",
        state: "OPEN",
        payload: {
          quoteId: S.deal2Quote,
          number: "QT-20261126-0019",
          status: "SENT",
          proposedTotal: 30_800_000,
          currency: "VND",
          validUntil: dueIn(5 * D),
          projectName: PROJECT_NAME,
        },
      },
    },
    {
      id: u(110),
      offset: -6 * D - 6 * H,
      who: system,
      body: "Thông tin chuyển khoản đợt 2",
      card: {
        kind: "PAYMENT_INFO",
        state: "ACTED",
        payload: transfer(2, "Trước giao lô 1", 38_720_000),
      },
    },
    {
      id: u(111),
      offset: -6 * D + 7 * H,
      who: system,
      body: "Đơn SO-20261120-0034: lô 1 đã giao",
      card: {
        kind: "ORDER_STATUS",
        state: "ACTED",
        payload: {
          orderId: S.deal1Order,
          orderNumber: "SO-20261120-0034",
          number: "SH-20261129-0007",
          status: "DELIVERED",
        },
      },
    },
    {
      id: u(112),
      offset: -5 * D,
      who: system,
      body: "Hoá đơn C26TAA-0000123",
      card: {
        kind: "INVOICE",
        state: "OPEN",
        payload: {
          orderId: S.deal1Order,
          number: "C26TAA-0000123",
          grandTotal: 48_400_000,
          currency: "VND",
        },
      },
    },
    {
      id: u(113),
      offset: -3 * H,
      who: customer,
      body: "Nếu lấy 30 thùng thì đơn giá nắp còn bao nhiêu em?",
      deal: S.deal2Quote,
      replyToId: u(109),
    },
    {
      id: u(114),
      offset: -3 * H + 15 * M,
      who: agent,
      body: "Dạ 30 thùng còn 650 ₫/cái, em sửa báo giá gửi lại chị trong sáng nay.",
      deal: S.deal2Quote,
      replyToId: u(113),
    },
    {
      id: u(115),
      offset: -2 * H - 35 * M,
      who: system,
      body: "Nhắc thanh toán đợt 3",
      card: {
        kind: "PAYMENT_REMINDER",
        state: "OPEN",
        payload: transfer(3, "Sau giao lô 2", 29_040_000, { dueDate: dueIn(14 * D) }),
      },
    },
    {
      id: u(116),
      offset: -2 * H,
      who: customer,
      body: "Đợt 3 bên mình chuyển ngay khi nhận lô 2 nhé.",
      deal: S.deal1Quote,
      replyToId: u(115),
    },
    {
      id: u(117),
      offset: -2 * H + 4 * M,
      who: agent,
      body: "Kho xác nhận lô 2 xuất 12/12, nhắc khách đợt 3 sau giao.",
      deal: S.deal1Quote,
      replyToId: u(116),
      note: true,
    },
    {
      id: u(118),
      offset: -90 * M,
      who: customer,
      body: "Gửi thêm bản nắp in 2 màu để tham khảo.",
      deal: DESIGN,
      file: { name: "nap-90-2mau.png", type: "image/png" },
    },
    {
      id: S.untaggedQuestion,
      offset: -40 * M,
      who: customer,
      body: "À em ơi, kho bên em có nhận hàng ngày thứ Bảy không?",
    },
  ];
}

function attachment(file: Line["file"]): MockChatAttachment[] {
  if (!file) return [];
  return [
    {
      id: crypto.randomUUID(),
      fileName: file.name,
      contentType: file.type,
      sizeBytes: 182_400,
      url: mockXanhPreviewUrl(),
    },
  ];
}

/** The conversation, its messages, its project context and the Sales read marker. */
export function dealChatSeed(now: number) {
  const at = (offset: number) => new Date(now + offset).toISOString();
  const messages: MockChatMessage[] = lines(now).map((line, index) => ({
    id: line.id,
    conversationId: S.conversation,
    seq: index + 1,
    kind: line.card ? "CARD" : line.note ? "INTERNAL_NOTE" : line.file ? "ATTACHMENT" : "TEXT",
    visibility: line.note ? "STAFF" : "CUSTOMER",
    senderType: line.who.senderType,
    senderId: line.who.senderId,
    body: line.body,
    clientMessageId: null,
    contextId: null,
    card: line.card ? { ...line.card, updatedAt: at(line.offset) } : null,
    attachments: attachment(line.file),
    mentions: [],
    sentAt: at(line.offset),
    deal: line.deal ?? null,
    replyToId: line.replyToId ?? null,
  }));
  const last = messages[messages.length - 1];
  const firstAnswer = messages.find((m) => m.senderType === "AGENT");
  const conversation: MockConversation = {
    id: S.conversation,
    customerId: CHAT_SEED.demoCustomer,
    subject: PROJECT_NAME,
    projectId: MOCK_PROJECT_TET,
    general: false,
    status: "ACTIVE",
    assignedAgentId: WORKSPACE_ACTORS.sale1,
    escalationReason: null,
    firstResponseDueAt: null,
    firstRespondedAt: firstAnswer?.sentAt ?? null,
    resolutionDueAt: null,
    resolvedAt: null,
    reopenUntil: null,
    csatScore: null,
    csatComment: null,
    csatSubmittedAt: null,
    createdAt: messages[0]?.sentAt ?? at(0),
    lastMessageSeq: messages.length,
    lastMessageAt: last?.sentAt ?? null,
    awaitingReplySince: last?.sentAt ?? null,
  };
  const contexts: MockChatContext[] = [
    {
      id: S.context,
      conversationId: S.conversation,
      kind: "DESIGN_PROJECT",
      refId: MOCK_PROJECT_TET,
      primary: true,
      attachedAt: at(-16 * D),
    },
  ];
  const markers: MockReadMarker[] = [
    {
      conversationId: S.conversation,
      userId: WORKSPACE_ACTORS.sale1,
      seq: messages.length - 2,
      at: at(-90 * M),
    },
  ];
  return { conversations: [conversation], messages, contexts, markers };
}
