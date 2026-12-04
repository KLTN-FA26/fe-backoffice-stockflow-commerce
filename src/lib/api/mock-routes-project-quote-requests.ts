/**
 * Mock `GET /design-project-quote-requests` (BE `DesignProjectQuoteRequestController`; flow audit 2026-12-03 §3): vài yêu
 * cầu mở theo dự án của hai khách WF-02 — mỗi (dự án, địa chỉ giao) một yêu cầu, nhãn địa chỉ đọc từ sổ địa chỉ mock,
 * `lines[].alreadyOn` nơi thiết kế đã được báo / đặt. Lọc `customerId`, `projectId`, `status`, `ready`, phân trang từ 0.
 * `responsibleToMe` không lọc (hai khách demo cùng một Sale phụ trách). `POST …/{id}/quote` lập báo giá nháp từ yêu cầu
 * (BE `QuoteFromRequestController`). Chỉ dùng khi USE_MOCK=true.
 */

import { WORK_QUEUE_API as API } from "@/constants/dashboard";

import { paginatePage, registerMockRoute } from "./mock-adapter";
import { customerAddresses } from "./mock-quote-address-book";
import { findMergeAsk, mergeOfRequest } from "./mock-quote-amendment-store";
import { findMockProject, MOCK_PROJECT_TSM, MOCK_PROJECT_XANH } from "./mock-quote-project";
import { guarded } from "./mock-quote-refusal";
import { createQuote } from "./mock-quote-rules";
import {
  addDays,
  TSM_SKU,
  vnDay,
  vnInstantDaysAgo,
  WF02_DEMO_CUSTOMER_ID,
  WF02_TSM_CUSTOMER_ID,
  WF02_USERS,
  wf02Customer,
  XANH_SKU,
} from "./mock-quote-seed";
import { findMockQuote, quoteView } from "./mock-quote-store";
import {
  bodyOf,
  fail,
  isUuidText,
  noContent,
  ok,
  pathParams,
  queryOf,
  text,
  typeMismatch,
  validationFailed,
} from "./mock-route-utils";
import { mockCan } from "./mock-warehouse-rules";

import type { AxiosRequestConfig } from "axios";

interface SeedRequest {
  id: string;
  projectId: string;
  customerId: string;
  /** Địa chỉ giao trong sổ của khách: chỉ số (0 = giao hàng, 1 = hoá đơn) hoặc null = chưa chọn. */
  address: number | null;
  sku: string;
  cartons: number;
  daysAgo: number;
  /** Kế hoạch 2 §C: ngày khách muốn giao, số ngày tính từ hôm nay (tăng dần); vắng = khách không chọn. */
  desiredInDays?: number[];
  alreadyOn: { where: string; number: string | null; cartons: number; quoteId?: string }[];
}

export const MOCK_REQUEST_XANH_MAIN = "f2000000-0000-4000-8000-000000000001";
export const MOCK_REQUEST_XANH_BRANCH = "f2000000-0000-4000-8000-000000000002";
export const MOCK_REQUEST_TSM = "f2000000-0000-4000-8000-000000000003";

const SEED: readonly SeedRequest[] = [
  {
    id: MOCK_REQUEST_XANH_MAIN,
    projectId: MOCK_PROJECT_XANH,
    customerId: WF02_DEMO_CUSTOMER_ID,
    address: 0,
    sku: XANH_SKU,
    cartons: 40,
    daysAgo: 1,
    desiredInDays: [10, 24],
    alreadyOn: [{ where: "SIGNED_CONTRACT", number: "SO-20261120-0001", cartons: 60 }],
  },
  {
    id: MOCK_REQUEST_XANH_BRANCH,
    projectId: MOCK_PROJECT_XANH,
    customerId: WF02_DEMO_CUSTOMER_ID,
    address: 1,
    sku: XANH_SKU,
    cartons: 20,
    daysAgo: 0,
    alreadyOn: [{ where: "REQUEST", number: null, cartons: 40 }],
  },
  {
    id: MOCK_REQUEST_TSM,
    projectId: MOCK_PROJECT_TSM,
    customerId: WF02_TSM_CUSTOMER_ID,
    address: null,
    sku: TSM_SKU,
    cartons: 30,
    daysAgo: 2,
    alreadyOn: [],
  },
];

/** Requests Sales closed without a quote (`POST …/{id}/closure`), with the reason the customer reads. */
const closed = new Map<string, string>();

/** Requests answered with a quote (`POST …/{id}/quote`): request id → the DRAFT quote drawn up. */
const quoted = new Map<string, string>();

/** Test hook: every seed request OPEN again. */
export const resetProjectQuoteRequestMock = () => {
  closed.clear();
  quoted.clear();
};

export const mockProjectRequests = (projectId: string) =>
  SEED.filter((r) => r.projectId === projectId).map(view);

/** Ngày khách muốn giao: `desiredDeliveryDate` = ngày đầu, `desiredDeliveryDates` vắng khi không có ngày nào (BE bỏ). */
function desiredView(inDays: readonly number[] | undefined) {
  if (!inDays?.length) return {};
  const dates = inDays.map((days) => addDays(vnDay(), days));
  return { desiredDeliveryDate: dates[0], desiredDeliveryDates: dates };
}

/** BE `DesignProjectQuoteRequestResponse` of one seed request. */
function view(seed: SeedRequest) {
  const address =
    seed.address === null ? undefined : customerAddresses(seed.customerId)[seed.address];
  const project = findMockProject(seed.projectId);
  return {
    id: seed.id,
    projectId: seed.projectId,
    projectName: project?.name ?? "",
    customerId: seed.customerId,
    customerName: wf02Customer(seed.customerId)?.buyer.name ?? null,
    requestedBy:
      seed.customerId === WF02_TSM_CUSTOMER_ID ? WF02_USERS.tsmCustomer : WF02_USERS.demoCustomer,
    requestedAt: vnInstantDaysAgo(seed.daysAgo, "09:30"),
    status: closed.has(seed.id) || quoted.has(seed.id) ? "CLOSED" : "OPEN",
    ...desiredView(seed.desiredInDays),
    // BE R5-5: what closed it — Sale's reason, or the quote drawn up from it.
    ...(closed.has(seed.id)
      ? { closedOutcome: "CLOSED_BY_STAFF", closeReason: closed.get(seed.id) }
      : {}),
    ...quotedView(seed.id),
    lines: [
      {
        designId: seed.id.replace("f2000000", "d3000000"),
        designName: `${project?.name ?? ""} — mặt chính`,
        designStatus: "APPROVED",
        customerSku: seed.sku,
        cartons: seed.cartons,
        alreadyOn: seed.alreadyOn.map((item) => ({ requestId: null, quoteId: null, ...item })),
      },
    ],
    approvedCount: 1,
    lineCount: 1,
    version: 0,
    // Flow audit §4: yêu cầu gộp vào một báo giá đã có (null = yêu cầu thường).
    merge: mergeOfRequest(seed.id, (id) => findMockQuote(id)?.quoteNumber ?? null),
    ...(address
      ? {
          deliveryAddressId: address.addressId,
          deliveryAddressLabel: [
            address.recipientName,
            address.line1,
            address.wardName,
            address.provinceName,
          ]
            .filter(Boolean)
            .join(", "),
        }
      : {}),
  };
}

function quotedView(requestId: string) {
  const quote = findMockQuote(quoted.get(requestId) ?? "");
  return quote
    ? { closedOutcome: "QUOTED", quoteId: quote.id, quoteNumber: quote.quoteNumber }
    : {};
}

function list(config: AxiosRequestConfig) {
  const query = queryOf(config);
  const page = Number(query.get("page") ?? 0);
  const size = Number(query.get("size") ?? 20);
  if (!Number.isInteger(page) || page < 0) return typeMismatch("page", "int");
  if (!Number.isInteger(size) || size < 1) return typeMismatch("size", "Integer");
  const customerId = query.get("customerId")?.toLowerCase();
  const projectId = query.get("projectId")?.toLowerCase();
  if (customerId && !isUuidText(customerId)) return typeMismatch("customerId", "UUID");
  if (projectId && !isUuidText(projectId)) return typeMismatch("projectId", "UUID");
  const status = query.get("status");
  // Mọi yêu cầu seed đã đủ bản duyệt: `ready=false` → rỗng.
  const ready = query.get("ready");
  const rows = SEED.filter(
    (seed) =>
      (!customerId || seed.customerId === customerId) &&
      (!projectId || seed.projectId === projectId) &&
      ready !== "false",
  )
    .map(view)
    .filter((row) => !status || row.status === status);
  return ok(paginatePage(rows, page, size));
}

/**
 * `POST /design-project-quote-requests/{id}/closure` — close without a quote, a reason the customer reads (BE #451).
 * 409 `QUOTE_REQUEST_MERGE_PENDING` while the customer's ask to merge it into a quote waits (BE
 * `refusal.design.closeMergePending`): that ask is answered on the target quote, not by closing the request.
 */
function close(config: AxiosRequestConfig) {
  const { id = "" } = pathParams(config);
  const seed = SEED.find((item) => item.id === id.toLowerCase());
  if (!seed || closed.has(seed.id) || quoted.has(seed.id))
    return fail(404, "DESIGN_QUOTE_REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu báo giá đang mở");
  const reason = text(bodyOf(config).reason);
  if (!reason || reason.length > 1000)
    return validationFailed("reason", "Nhập lý do đóng (tối đa 1000 ký tự).");
  if (findMergeAsk(seed.id)?.state === "PENDING")
    return fail(
      409,
      "QUOTE_REQUEST_MERGE_PENDING",
      "Yêu cầu này đang chờ gộp vào báo giá: hãy thêm vào báo giá, hoặc từ chối gộp kèm lý do cho khách, thay vì đóng yêu cầu.",
    );
  closed.set(seed.id, reason);
  return noContent();
}

/**
 * `POST /design-project-quote-requests/{id}/quote` (BE `QuoteFromRequestController`, `sales-quotes:CREATE`): one DRAFT
 * quote of the request's designs, on its project, and the request closed `QUOTED` with that quote. 201 the first time;
 * 200 with the same quote when the request was answered already. 409 `DESIGN_QUOTE_REQUEST_CLOSED` for a request Sales
 * closed without a quote.
 */
async function quoteFromRequest(config: AxiosRequestConfig) {
  if (!(await mockCan("sales-quotes:CREATE"))) return fail(403, "FORBIDDEN", "Access denied");
  const { id = "" } = pathParams(config);
  const seed = SEED.find((item) => item.id === id.toLowerCase());
  if (!seed) return fail(404, "DESIGN_QUOTE_REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu báo giá");
  const earlier = findMockQuote(quoted.get(seed.id) ?? "");
  if (earlier) return ok(quoteView(earlier));
  if (closed.has(seed.id))
    return fail(
      409,
      "DESIGN_QUOTE_REQUEST_CLOSED",
      "Yêu cầu đã đóng không kèm báo giá: không lập báo giá từ nó được nữa.",
    );
  const address =
    seed.address === null ? undefined : customerAddresses(seed.customerId)[seed.address];
  const quote = createQuote({
    requestId: crypto.randomUUID(),
    customerId: seed.customerId,
    projectId: seed.projectId,
    validUntil: addDays(vnDay(), 30),
    lines: [{ sku: seed.sku, cartons: seed.cartons }],
    // Kế hoạch 2 §C: số đợt giao mặc định = số ngày khách muốn giao.
    ...(seed.desiredInDays?.length ? { plannedDeliveryBatches: seed.desiredInDays.length } : {}),
    ...(address?.type === "SHIPPING" ? { deliveryAddressId: address.addressId } : {}),
  });
  quoted.set(seed.id, quote.id);
  return ok(quoteView(quote), 201);
}

export function registerProjectQuoteRequestMockRoutes(): void {
  registerMockRoute("GET", API.projectQuoteRequests, list);
  registerMockRoute("POST", `${API.projectQuoteRequests}/:id/closure`, close);
  registerMockRoute("POST", `${API.projectQuoteRequests}/:id/quote`, guarded(quoteFromRequest));
}
