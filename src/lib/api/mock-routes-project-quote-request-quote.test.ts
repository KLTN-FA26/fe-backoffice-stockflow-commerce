/**
 * Mock `POST /design-project-quote-requests/{id}/quote` (BE `QuoteFromRequestController`, `sales-quotes:CREATE`): a DRAFT
 * quote on the request's project, the request closed QUOTED with that quote; a second call returns the same quote (200).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import {
  closeProjectQuoteRequest,
  createQuoteFromProjectRequest,
  listProjectQuoteRequests,
} from "@/features/design-quote-request/api";
import { getQuote } from "@/features/quote/api";

import { activateMockAdapter } from "./mock-adapter";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { resetQuoteMockStore } from "./mock-quote-store";
import {
  MOCK_REQUEST_XANH_BRANCH,
  MOCK_REQUEST_XANH_MAIN,
  resetProjectQuoteRequestMock,
} from "./mock-routes-project-quote-requests";

const originalAdapter = api.defaults.adapter;

function signIn(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(() => {
  resetQuoteMockStore();
  resetProjectQuoteRequestMock();
  signIn("USER-SALE-01");
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  useAuthStore.setState({ user: null });
});

describe("POST /design-project-quote-requests/{id}/quote", () => {
  it("201 báo giá nháp trên dự án của yêu cầu; yêu cầu đóng QUOTED kèm số báo giá; gọi lại → 200 cùng báo giá", async () => {
    const first = await api.post<{ id: string; status: string }>(
      `/design-project-quote-requests/${MOCK_REQUEST_XANH_MAIN}/quote`,
    );
    expect(first.status).toBe(201);
    const quote = await getQuote(first.data.id);
    expect(quote).toMatchObject({ status: "DRAFT", projectId: MOCK_PROJECT_XANH });
    const again = await api.post<{ id: string }>(
      `/design-project-quote-requests/${MOCK_REQUEST_XANH_MAIN}/quote`,
    );
    expect([again.status, again.data.id]).toEqual([200, quote.id]);
    expect((await createQuoteFromProjectRequest(MOCK_REQUEST_XANH_MAIN)).id).toBe(quote.id);
    const page = await listProjectQuoteRequests({
      projectId: MOCK_PROJECT_XANH,
      page: 0,
      size: 20,
    });
    expect(page.items.find((r) => r.id === MOCK_REQUEST_XANH_MAIN)).toMatchObject({
      status: "CLOSED",
      closedOutcome: "QUOTED",
      quoteId: quote.id,
      quoteNumber: quote.quoteNumber,
    });
  });

  it("yêu cầu Sale đã đóng không báo giá → 409 DESIGN_QUOTE_REQUEST_CLOSED", async () => {
    await closeProjectQuoteRequest(MOCK_REQUEST_XANH_BRANCH, "Khách đổi ý");
    expect(await errorOf(createQuoteFromProjectRequest(MOCK_REQUEST_XANH_BRANCH))).toMatchObject({
      status: 409,
      code: "DESIGN_QUOTE_REQUEST_CLOSED",
    });
  });

  it("không có sales-quotes:CREATE → 403", async () => {
    signIn("USER-WH-01");
    expect(await errorOf(createQuoteFromProjectRequest(MOCK_REQUEST_XANH_MAIN))).toMatchObject({
      status: 403,
    });
  });
});
