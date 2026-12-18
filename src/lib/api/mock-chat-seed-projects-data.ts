/**
 * Seed of the project conversations (vòng kiểm 3, only USE_MOCK=true): "Khách hàng demo" talks to the Sales demo
 * account (USER-SALE-01 → `WORKSPACE_ACTORS.sale1`) in the chat of the design project "Ly logo xanh 2026" and in a
 * general one ("Trao đổi chung", no project), so a Sales user can walk the project flows in the browser:
 * - an OPEN project-scope quote request card (`MOCK_REQUEST_XANH_MAIN`): every design approved, no quote → "Lập báo giá";
 * - a second request card (`MOCK_REQUEST_XANH_BRANCH`) the customer asked to merge into QT-20261120-9001: its payload
 *   carries `merge` PENDING; the merge ask itself is seeded by `seedDemoWalkthrough` (`PROJECT_MERGE_ASK`), which also
 *   ties that quote to the project — absorbing it lands in the open supplement QT-20261120-9001-BS1;
 * - a customer text in the general conversation, to try "Chuyển sang dự án" and "Lập báo giá nhanh".
 *
 * This file is the data (ids, threads, cards); `mock-chat-seed-projects.ts` builds the rows from it.
 * ASSUMPTION: mock-only demo data (the BE demo seed has no project conversation yet). Times are relative to `now`.
 */

import { CHAT_SEED } from "./mock-chat-seed";
import { WORKSPACE_ACTORS } from "./mock-chat-seed-workspace";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { XANH_SKU } from "./mock-quote-seed";
import {
  MOCK_REQUEST_XANH_BRANCH,
  MOCK_REQUEST_XANH_MAIN,
} from "./mock-routes-project-quote-requests";

import type { MockChatCard, MockChatMessage } from "./mock-chat-seed";

export const M = 60_000;
export const H = 60 * M;

/** Stable UUIDs of this seed: block `c4a7a000`, number in the last group. */
export const u = (n: number) => `c4a7a000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const PROJECT_NAME = "Ly logo xanh 2026";
/**
 * Preview of the approved "Ly logo xanh" design (static `public/mock/designs/ly-logo-xanh.svg`), so the quick quote
 * shows a picture on the mock screen. Absolute URL, like the BE's signed link (`safeHttpUrl` refuses relative ones).
 * ASSUMPTION: mock-only picture; the BE returns its own signed `previewUrl`.
 */
export function mockXanhPreviewUrl() {
  const origin = typeof window === "undefined" ? "http://localhost" : window.location.origin;
  return new URL("/mock/designs/ly-logo-xanh.svg", origin).href;
}
const DESIGN_NAME = `${PROJECT_NAME} — mặt chính`;
/** The design id the project request list gives these requests (`f2000000…` → `d3000000…`). */
const designOf = (requestId: string) => requestId.replace("f2000000", "d3000000");

export const PROJECT_CHAT_SEED = {
  /** Project conversation of "Khách hàng demo" about "Ly logo xanh 2026". */
  projectConversation: u(1),
  /** General conversation ("Trao đổi chung") of the same customer. */
  generalConversation: u(2),
  projectContext: u(3),
  /** Card of the open project request: offers CONFIRM_REQUEST. */
  openRequestCard: u(103),
  /** Card of the request asked to merge into QT-20261120-9001. */
  mergeRequestCard: u(105),
  /** Customer text of the general conversation (the one to move into the project). */
  generalCustomerMessage: u(201),
} as const;

/** The merge ask `seedDemoWalkthrough` adds: request `MOCK_REQUEST_XANH_BRANCH` into QT-20261120-9001. */
export const PROJECT_MERGE_ASK = {
  requestId: MOCK_REQUEST_XANH_BRANCH,
  quoteId: CHAT_SEED.quote,
  quoteNumber: CHAT_SEED.quoteNumber,
  lines: [
    {
      designId: designOf(MOCK_REQUEST_XANH_BRANCH),
      designName: DESIGN_NAME,
      customerSku: XANH_SKU,
      cartons: 20,
    },
  ],
} as const;

const customer = { senderType: "CUSTOMER" as const, senderId: CHAT_SEED.khachHang };
const agent = { senderType: "AGENT" as const, senderId: WORKSPACE_ACTORS.sale1 };
const system = { senderType: "SYSTEM" as const, senderId: null };

export type Line = Pick<MockChatMessage, "id" | "senderType" | "senderId" | "body"> & {
  offset: number;
  card?: Omit<MockChatCard, "updatedAt">;
};

/** An OPEN project-scope `QUOTE_REQUEST` card, shaped like the BE's (`mock-chat-cards.quoteRequestPayload`). */
function requestCard(requestId: string, cartons: number, merge: Record<string, unknown> | null) {
  const line = { designName: DESIGN_NAME, designStatus: "APPROVED", customerSku: XANH_SKU };
  return {
    kind: "QUOTE_REQUEST",
    state: "OPEN",
    payload: {
      scope: "PROJECT",
      requestId,
      projectId: MOCK_PROJECT_XANH,
      projectName: PROJECT_NAME,
      status: "OPEN",
      desiredDeliveryDate: null,
      approvedCount: 1,
      lineCount: 1,
      lines: [{ ...line, designId: designOf(requestId), cartons, returnReason: null }],
      merge,
    },
  };
}

const say = (
  id: string,
  offset: number,
  who: Pick<Line, "senderType" | "senderId">,
  body: string,
  card?: Line["card"],
): Line => ({ id, offset, ...who, body, card });

export const projectLines = (): Line[] => [
  say(
    u(101),
    -5 * H,
    customer,
    "Chào em, bên chị cần thêm ly logo xanh cho cửa hàng chính, chị gửi yêu cầu báo giá trên cửa hàng rồi nhé.",
  ),
  say(
    u(102),
    -5 * H + 10 * M,
    agent,
    "Dạ em nhận được rồi ạ, em lập báo giá cho chị trong hôm nay.",
  ),
  say(
    PROJECT_CHAT_SEED.openRequestCard,
    -4 * H,
    system,
    `Yêu cầu báo giá: ${PROJECT_NAME}`,
    requestCard(MOCK_REQUEST_XANH_MAIN, 40, null),
  ),
  say(
    u(104),
    -40 * M,
    customer,
    "Chi nhánh cũng cần 20 thùng, em gộp luôn vào báo giá QT-20261120-9001 đang làm giúp chị nhé.",
  ),
  say(
    PROJECT_CHAT_SEED.mergeRequestCard,
    -38 * M,
    system,
    `Yêu cầu báo giá: ${PROJECT_NAME}`,
    requestCard(MOCK_REQUEST_XANH_BRANCH, 20, {
      quoteId: PROJECT_MERGE_ASK.quoteId,
      quoteNumber: PROJECT_MERGE_ASK.quoteNumber,
      state: "PENDING",
    }),
  ),
];

export const generalLines = (): Line[] => [
  say(
    PROJECT_CHAT_SEED.generalCustomerMessage,
    -25 * M,
    customer,
    "Em ơi, đợt Tết bên chị muốn đặt thêm 30 thùng ly logo xanh, em báo giá nhanh giúp chị được không?",
  ),
];
