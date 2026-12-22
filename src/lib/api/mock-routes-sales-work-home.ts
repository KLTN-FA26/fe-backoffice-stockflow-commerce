/**
 * Mock `GET /sales/work-home` (HOP-DONG-API-A §3) — CHỈ USE_MOCK=true. Dựng từ chính dữ liệu mock của báo giá, hợp
 * đồng và yêu cầu xin giá (mock không lọc theo Sale phụ trách, như các danh sách mock khác). `?mockDay=empty` trả mọi
 * số 0 và danh sách rỗng; `?mockDay=busy` thêm tuổi trình diễn cho các hàng mà mock không có dữ liệu.
 */
import { QUOTE_PERMISSIONS } from "@/constants";
import { WORK_QUEUE_API as API } from "@/constants/dashboard";
import { QUOTE_REQUEST_HOLDER_ROLES } from "@/constants/quote-costing";

import { registerMockRoute } from "./mock-adapter";
import { contractEsignState } from "./mock-contract-esign";
import { mockContracts } from "./mock-contract-store";
import { permissionGuard } from "./mock-permission-guard";
import { mockPricingRequests } from "./mock-pricing-request-store";
import { mockQuotes, statusAt } from "./mock-quote-store";
import { ok } from "./mock-route-utils";
import { mockWorkDay } from "./mock-work-day";

const [, COORDINATOR, ACCOUNTANT] = QUOTE_REQUEST_HOLDER_ROLES;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** BE `stockflow.order.quote-follow-up.unanswered-after` mặc định `P3D`. */
const FOLLOW_UP_DAYS = 3;
const MAX_PRICING_ROWS = 50;

/** Bảy khoá hàng, đúng thứ tự hợp đồng. */
const QUEUE_KEYS = [
  "quote-changes-requested",
  "quote-accepted",
  "contract-awaiting-customer",
  "contract-awaiting-company",
  "cancellations-pending",
  "deliveries-to-decide",
  "shortfalls-to-choose",
] as const;

const oldest = (values: readonly (string | null | undefined)[]): string | null =>
  values.filter((value): value is string => !!value).sort()[0] ?? null;

/** ASSUMPTION (trình diễn `?mockDay=busy`): tuổi của hàng mà mock không có dữ liệu — không phải số nghiệp vụ. */
const BUSY_AGES_HOURS: Partial<Record<(typeof QUEUE_KEYS)[number], number>> = {
  "quote-changes-requested": 26,
  "quote-accepted": 50,
  "contract-awaiting-customer": 96,
  "contract-awaiting-company": 7,
  "cancellations-pending": 5,
  "deliveries-to-decide": 30,
};

function queues(now: number, busy: boolean) {
  const quotes = mockQuotes();
  const contracts = mockContracts();
  const since: Record<string, string | null> = {
    "quote-changes-requested": oldest(
      quotes.filter((q) => q.status === "CHANGES_REQUESTED").map((q) => q.respondedAt),
    ),
    "quote-accepted": oldest(
      quotes
        .filter((q) => q.status === "ACCEPTED" && !q.convertedOrderId)
        .map((q) => q.respondedAt),
    ),
    "contract-awaiting-customer": oldest(
      contracts.filter((c) => c.status === "SENT").map((c) => c.sentAt),
    ),
    "contract-awaiting-company": oldest(
      contracts
        .filter((c) => c.status === "CUSTOMER_SIGNED")
        .map((c) => contractEsignState(c).customerSignedAt ?? c.sentAt),
    ),
  };
  return QUEUE_KEYS.map((key) => {
    const busyAge = busy ? BUSY_AGES_HOURS[key] : undefined;
    const oldestSince =
      since[key] ?? (busyAge ? new Date(now - busyAge * HOUR).toISOString() : null);
    return { key, count: oldestSince ? 1 : 0, oldestSince };
  });
}

function unanswered(now: number) {
  const sent = mockQuotes()
    .filter((quote) => statusAt(quote, now) === "SENT" && quote.sentAt)
    .map((quote) => Date.parse(quote.sentAt ?? ""));
  const first = sent.length ? Math.min(...sent) : null;
  return {
    count: sent.length,
    oldestSentAt: first === null ? null : new Date(first).toISOString(),
    oldestAgeDays: first === null ? null : Math.floor((now - first) / DAY),
    followUpAfterDays: FOLLOW_UP_DAYS,
    pastFollowUp: sent.filter((at) => now - at >= FOLLOW_UP_DAYS * DAY).length,
    pastSecondFollowUp: sent.filter((at) => now - at >= 2 * FOLLOW_UP_DAYS * DAY).length,
  };
}

const NO_UNANSWERED = {
  count: 0,
  oldestSentAt: null,
  oldestAgeDays: null,
  followUpAfterDays: FOLLOW_UP_DAYS,
  pastFollowUp: 0,
  pastSecondFollowUp: 0,
};

/** ASSUMPTION (trình diễn `?mockDay=busy`): khớp số 2 của hàng "SENT" trong `mock-work-day.ts`, một cái quá mốc nhắc. */
function busyUnanswered(now: number) {
  return {
    count: 2,
    oldestSentAt: new Date(now - 5 * DAY).toISOString(),
    oldestAgeDays: 5,
    followUpAfterDays: FOLLOW_UP_DAYS,
    pastFollowUp: 1,
    pastSecondFollowUp: 0,
  };
}

/** Yêu cầu chờ Điều phối (AWAITING_ROUTE) hoặc Kế toán (AWAITING_COST), hạn gần nhất trước. */
function pricingWaits(now: number) {
  return mockPricingRequests()
    .filter((r) => r.status === "AWAITING_ROUTE" || r.status === "AWAITING_COST")
    .map((r) => {
      const routing = r.status === "AWAITING_ROUTE";
      const feasibility = r.feasibility as { confirmedAt?: string } | null;
      const dueAt = (routing ? r.routeDueAt : r.costDueAt) as string | null;
      return {
        pricingRequestId: r.id,
        requestNumber: r.requestNumber,
        revisionNo: r.revisionNo,
        customerId: r.customerId,
        customerName: String(r.customerName),
        customerCode: r.customerCode,
        step: routing ? "ROUTING" : "COSTING",
        holderRole: routing ? COORDINATOR : ACCOUNTANT,
        assigneeUserId: null,
        assigneeName: null,
        waitingSince: (routing ? r.confirmedAt : feasibility?.confirmedAt) ?? r.confirmedAt,
        dueAt,
        overdue: r.overdue === true || (!!dueAt && Date.parse(dueAt) < now),
      };
    })
    .sort((a, b) => (a.dueAt ?? "~").localeCompare(b.dueAt ?? "~"));
}

export function registerSalesWorkHomeMockRoutes(): void {
  registerMockRoute("GET", API.salesWorkHome, () =>
    permissionGuard(QUOTE_PERMISSIONS.read, () => {
      const now = Date.now();
      const day = mockWorkDay();
      const empty = day === "empty";
      const waits = empty ? [] : pricingWaits(now);
      return ok({
        asOf: new Date(now).toISOString(),
        unansweredQuotes: empty
          ? NO_UNANSWERED
          : day === "busy"
            ? busyUnanswered(now)
            : unanswered(now),
        pricingRequests: waits.slice(0, MAX_PRICING_ROWS),
        pricingRequestCount: waits.length,
        pricingRequestsTruncated: waits.length > MAX_PRICING_ROWS,
        queues: empty
          ? QUEUE_KEYS.map((key) => ({ key, count: 0, oldestSince: null }))
          : queues(now, day === "busy"),
      });
    }),
  );
}
