import { describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { quoteDesignsApproved } from "@/lib/domain/quote-design-approval";

import { startQuoteFromRequest } from "../actions";
import { quoteBlocker, quoteRequestActions } from "../lifecycle";
import { projectQuoteRequestDtoSchema } from "../schemas";

const request = (designStatus: string, counts = {}) =>
  projectQuoteRequestDtoSchema.parse({
    id: "r1",
    projectId: "p1",
    projectName: "Bộ ly Tết",
    customerId: "c1",
    requestedBy: "c1",
    requestedAt: "2026-12-05",
    status: "OPEN",
    lines: [
      {
        designId: "d1",
        designName: "Ly A",
        cartons: 10,
        customerSku: "TRASEN-CUP-01",
        designStatus,
      },
    ],
    ...counts,
  });

describe("approved designs only (owner 2026-12-05)", () => {
  it.each(["PENDING_REVIEW", "DRAFT", "ARCHIVED"])(
    "blocks %s even with stale approved counts and a SKU",
    async (status) => {
      const row = request(status, { approvedCount: 1, lineCount: 1 });
      expect(quoteBlocker(row)).not.toBeNull();
      expect(
        quoteRequestActions(row, () => true).find((a) => a.id === "create-quote")?.enabled,
      ).toBe(false);
      const post = vi
        .spyOn(api, "post")
        .mockRejectedValue(new Error("Unexpected quote submission"));
      try {
        await expect(startQuoteFromRequest(row, vi.fn())).rejects.toThrow();
        expect(post).not.toHaveBeenCalled();
      } finally {
        post.mockRestore();
      }
    },
  );

  it("uses line statuses when counts are missing; rejects incomplete counts", () => {
    expect(quoteDesignsApproved(request("APPROVED"))).toBe(true);
    expect(quoteDesignsApproved(request("DRAFT"))).toBe(false);
    expect(quoteDesignsApproved(request("PENDING_REVIEW"))).toBe(false);
    expect(quoteDesignsApproved(request("APPROVED", { approvedCount: 1, lineCount: 2 }))).toBe(
      false,
    );
    expect(quoteBlocker(request("APPROVED", { approvedCount: 1, lineCount: 2 }))).not.toBeNull();
    expect(quoteDesignsApproved({ lines: [] })).toBe(false);
  });
});
