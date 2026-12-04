/**
 * Mock của báo giá theo dự án thiết kế (flow audit 2026-12-03 §2, §3.3; BE `QuoteService.requireProjectOf`,
 * `requireInProject`, `editAs`, `withdraw`). Danh mục dự án là của mock: BE đọc qua `design :: api`.
 */

import { QUOTE_PROJECT_ERROR_MESSAGES as M } from "@/constants/labels-quote-project";

import { WORKSPACE_SEED } from "./mock-chat-seed-workspace";
import { NOT_FOUND_MESSAGE, refuse } from "./mock-quote-refusal";
import { WF02_DEMO_CUSTOMER_ID, WF02_TSM_CUSTOMER_ID, TSM_SKU, XANH_SKU } from "./mock-quote-seed";
import { isUuidText, text } from "./mock-route-utils";

import type { QuoteRevisionCause } from "@/constants";
import type { MockQuote } from "./mock-quote-store";

export interface MockDesignProject {
  id: string;
  customerId: string;
  name: string;
  /** SKU riêng của các bản thiết kế trong dự án. */
  skus: readonly string[];
}

export const MOCK_PROJECT_XANH = "e1000000-0000-4000-8000-000000000001";
export const MOCK_PROJECT_TET = "e1000000-0000-4000-8000-000000000002";
export const MOCK_PROJECT_TSM = "e1000000-0000-4000-8000-000000000003";

export const MOCK_DESIGN_PROJECTS: readonly MockDesignProject[] = [
  {
    id: MOCK_PROJECT_XANH,
    customerId: WF02_DEMO_CUSTOMER_ID,
    name: "Ly logo xanh 2026",
    skus: [XANH_SKU],
  },
  { id: MOCK_PROJECT_TET, customerId: WF02_DEMO_CUSTOMER_ID, name: "Bao bì Tết 2027", skus: [] },
  {
    id: MOCK_PROJECT_TSM,
    customerId: WF02_TSM_CUSTOMER_ID,
    name: "Trà Sữa Mây — ly 12 oz",
    skus: [TSM_SKU],
  },
  // Chat workspace seed: project conversations of two inbox customers (one row per customer, several conversations)
  {
    id: WORKSPACE_SEED.xoigaProject,
    customerId: WORKSPACE_SEED.xoiGa,
    name: "Ly 12oz logo Xôi Gà",
    skus: [],
  },
  {
    id: WORKSPACE_SEED.capheProject,
    customerId: WORKSPACE_SEED.caPhe,
    name: "Ly 16oz chi nhánh mới",
    skus: [],
  },
];

export const findMockProject = (id: string | null | undefined) =>
  id ? MOCK_DESIGN_PROJECTS.find((project) => project.id === id.toLowerCase()) : undefined;

/** Quote fields the mock keeps beside `MockQuote` (BE `Quote.projectId`, `revisionCause`, `revisionNote`). */
export interface MockQuoteProjectState {
  projectId?: string | null;
  revisionCause?: QuoteRevisionCause | null;
  revisionNote?: string | null;
}

/** BE `requireProjectOf`: dự án của khách khác, hoặc không có, là 404 như không tồn tại. */
function requireProjectOf(customerId: string, projectId: string): MockDesignProject {
  const project = findMockProject(projectId);
  if (!project || project.customerId !== customerId.toLowerCase())
    refuse(404, "NOT_FOUND", NOT_FOUND_MESSAGE);
  return project;
}

/** BE `requireInProject`: mọi SKU của dòng thuộc bản thiết kế của dự án; báo giá cũ (không dự án) không kiểm. */
export function requireInProject(
  projectId: string | null | undefined,
  skus: readonly string[],
): void {
  const project = findMockProject(projectId);
  if (!project) return;
  const outside = [...new Set(skus.map((sku) => sku.trim().toUpperCase()))].filter(
    (sku) => !project.skus.includes(sku),
  );
  if (outside.length > 0)
    refuse(
      409,
      "QUOTE_LINE_OUTSIDE_PROJECT",
      `${M.QUOTE_LINE_OUTSIDE_PROJECT}: ${outside.join(", ")}`,
      [],
      {
        skus: outside,
        projectId: project.id,
      },
    );
}

/**
 * `POST /quotes`: `projectId` bắt buộc (400 QUOTE_PROJECT_REQUIRED ở ô projectId) và của khách. Dòng trong dự án được kiểm
 * sau SKU của khách (`requireInProject`, như BE `offer`).
 */
export function createProject(customerId: string, body: Record<string, unknown>) {
  const projectId = text(body.projectId).toLowerCase();
  if (!isUuidText(projectId))
    refuse(400, "QUOTE_PROJECT_REQUIRED", M.QUOTE_PROJECT_REQUIRED, [
      {
        field: "projectId",
        message: "Chọn dự án thiết kế cho báo giá",
        code: "QUOTE_PROJECT_REQUIRED",
      },
    ]);
  requireProjectOf(customerId, projectId);
  return projectId;
}

/** `PUT /quotes/{id}`: nháp cũ gắn dự án một lần; đổi dự án đã có → 409 QUOTE_PROJECT_FIXED. */
export function bindProject(quote: MockQuote, body: Record<string, unknown>): void {
  const given = text(body.projectId).toLowerCase();
  if (given && !quote.projectId) requireProjectOf(quote.customerId, given);
  if (given && quote.projectId && quote.projectId !== given)
    refuse(409, "QUOTE_PROJECT_FIXED", M.QUOTE_PROJECT_FIXED);
  if (given) quote.projectId = given;
}

/** BE `QuoteResponse` project and revision fields. */
export function quoteProjectView(quote: MockQuote) {
  const project = findMockProject(quote.projectId);
  const revising = quote.status === "DRAFT" && !!quote.revisionCause;
  return {
    projectId: quote.projectId ?? null,
    projectName: project?.name ?? null,
    noProject: !quote.projectId,
    revising,
    revisionCause: revising ? (quote.revisionCause ?? null) : null,
    revisionNote: revising ? (quote.revisionNote ?? null) : null,
  };
}

/** BE `QuoteRowResponse` project fields. */
export const quoteProjectRow = (quote: MockQuote) => ({
  projectId: quote.projectId ?? null,
  projectName: findMockProject(quote.projectId)?.name ?? null,
  noProject: !quote.projectId,
});
