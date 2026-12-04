import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";
import { serverErrorMessage } from "@/lib/api/error-message";

import { quoteRequestConflictsSchema } from "./quote-request-conflict";

describe("unified already-asked conflict", () => {
  it.each(["REQUEST", "QUOTE", "SUPPLEMENT"])(
    "parses %s and displays actual quantities and choices",
    (where) => {
      const details = {
        conflicts: [
          {
            index: 0,
            designId: "d",
            designName: "Ly",
            where,
            requestId: "r",
            quoteId: "q",
            baseQuoteId: "base",
            quoteNumber: "QT-1",
            cartonsNow: 10,
            cartonsAsked: 20,
            choices: ["ADD", "REPLACE"],
            reason: "USE_MERGE",
          },
        ],
      };
      expect(quoteRequestConflictsSchema.parse(details).conflicts[0]?.baseQuoteId).toBe("base");
      const message = serverErrorMessage(
        new ApiError(
          409,
          "QUOTE_REQUEST_DESIGN_ALREADY_ASKED",
          "Conflict",
          undefined,
          undefined,
          undefined,
          undefined,
          details,
        ),
      );
      expect(message).toContain("10 thùng");
      expect(message).toContain("20 thùng");
      expect(message).toContain("Cộng số thùng");
    },
  );
});
