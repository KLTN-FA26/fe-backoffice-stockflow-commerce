import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteDetail } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ACCEPTED, QUOTE_ID } from "../__fixtures__/quote-ds02";
import { FREIGHT_READY } from "../__fixtures__/quote-freight";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => vi.restoreAllMocks());

describe("old requests with unapproved designs (owner 2026-12-05)", () => {
  it.each([
    ["PENDING_REVIEW", "DRAFT", false, /Gửi khách/],
    ["DRAFT", "DRAFT", true, /Duyệt giá/],
    ["PENDING_REVIEW", "ACCEPTED", false, /Tạo đơn/],
  ] as const)(
    "blocks %s on a %s quote (price review %s)",
    async (designStatus, status, pending, label) => {
      const role = pending ? "SALES_MANAGER" : "SALES_STAFF";
      mockApi(role, {
        get: {
          [`/quotes/${QUOTE_ID}`]: () => ({
            ...QUOTE_ACCEPTED,
            ...FREIGHT_READY,
            status,
            priceReviewPending: pending,
            priceCheck: { thresholdPercent: 10, needsApproval: false, lines: [] },
            priceReview: pending
              ? {
                  id: "review-1",
                  revision: 1,
                  outcome: "PENDING",
                  thresholdPercent: 10,
                  submittedAt: "2026-12-05",
                  submittedBy: "other-sales",
                  lines: [],
                }
              : undefined,
          }),
          [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
          "/design-project-quote-requests": () =>
            bePage([
              {
                id: "r1",
                quoteId: QUOTE_ID,
                lines: [{ designStatus: "APPROVED" }, { designStatus }],
              },
            ]),
        },
      });
      renderScreen(<QuoteDetail id={QUOTE_ID} />, role);
      const button = await screen.findByRole("button", { name: label });
      await waitFor(() => expect(button).toBeDisabled());
      expect(button).toHaveAttribute("title", "Chưa duyệt");
    },
  );
});
