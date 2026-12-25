import { describe, expect, it } from "vitest";

import { costEntryFieldErrors, costErrorMessage } from "@/features/cost-sheet/errors";
import { customerHistoryErrorMessage } from "@/features/customer-history/errors";
import { marginErrorMessage } from "@/features/margin-policy/errors";
import { platePriceErrorMessage } from "@/features/plate-price/errors";
import { plateSetFieldErrors } from "@/features/plate-set/errors";
import { productionOrderErrorMessage } from "@/features/production-order/errors";
import { quoteErrorMessage } from "@/features/quote/errors";
import { ApiError } from "@/lib/api/error";
import { localizedServerErrorMessage } from "@/lib/api/error-message";

/**
 * The BE answers in the caller's language only when a refusal names a bundle key or has no message of its own
 * (`GlobalExceptionHandler.handleBusiness`); the cost sheet, margin policy, plate set and `NotFoundException` refusals
 * carry English of their own. These are the answers seen live (CHAY-THAT-FE "SHOULD FIX 1") and their siblings: no
 * English sentence and no id reaches the screen.
 */
const UUID = "394b29df-9880-2c6f-62ba-f6f2f86b19b8";
const english = (text: string) => !/[À-ỹđĐ]/.test(text) || text.includes(UUID);

describe("English refusals of the quote round never reach the screen", () => {
  it.each([
    [409, "COST_SHEET_SUPERSEDED", `Cost sheet ${UUID} was already replaced`],
    [404, "COST_SHEET_NOT_FOUND", `Cost sheet ${UUID} has no band of its own`],
    [404, "CUSTOMER_SKU_NOT_FOUND", "Customer SKU NO-SUCH-SKU-XYZ not found"],
    [409, "COST_SHEET_SKU_INACTIVE", "Customer SKU X is not active"],
    [404, "NOT_FOUND", `cost-request ${UUID} not found`],
    [409, "SOMETHING_NEW", `Cost sheet ${UUID} cannot be changed`],
  ])("cost flow %s %s", (status, code, message) => {
    const text = costErrorMessage(new ApiError(status, code, message));
    expect(english(text)).toBe(false);
  });

  it("a line field error of a cost entry is Vietnamese", () => {
    const [field] = costEntryFieldErrors(
      new ApiError(400, "VALIDATION_FAILED", "Validation failed", {
        "lines[0].unitCost": "must be greater than or equal to 1",
      }),
    );
    expect(field?.path).toBe("lines.0.unitCost");
    expect(english(field?.message ?? "")).toBe(false);
  });

  it("the margin policy's own refusals", () => {
    for (const code of [
      "MARGIN_POLICY_INVALID",
      "PRINT_PRODUCT_TYPE_NOT_FOUND",
      "COST_SHEET_NOT_FOUND",
    ])
      expect(english(marginErrorMessage(new ApiError(409, code, `Type ${UUID} is unknown`)))).toBe(
        false,
      );
  });

  it("the plate price list's own refusals", () => {
    for (const code of [
      "PLATE_PRICE_INVALID",
      "PLATE_PRICE_NOT_FOUND",
      "PRINT_METHOD_NOT_FOUND",
      "PRINT_PRODUCT_TYPE_NOT_FOUND",
      "OPTIMISTIC_LOCK",
    ])
      expect(
        english(platePriceErrorMessage(new ApiError(409, code, `Price ${UUID} is unknown`))),
      ).toBe(false);
  });

  it("plate set field messages without a sentence of their own fall back to Vietnamese", () => {
    const error = new ApiError(
      400,
      "PLATE_SET_INVALID",
      "A partial remake makes 1 to 4 plates",
      {
        plateCount: "A partial remake makes 1 to 4 plates",
        other: "Something odd",
      },
      undefined,
      { plateCount: "Range", other: "Weird" },
    );
    const out = plateSetFieldErrors(error);
    expect(english(out.plateCount ?? "")).toBe(false);
    expect(english(out.other ?? "")).toBe(false);
  });

  it("customer history, production order plates, a quote's English NotFound", () => {
    expect(
      english(
        customerHistoryErrorMessage(new ApiError(400, "VALIDATION_FAILED", "skus is at most 100")),
      ),
    ).toBe(false);
    expect(
      english(
        productionOrderErrorMessage(
          new ApiError(409, "PLATE_SET_STATE_INVALID", `Plate set ${UUID}`),
        ),
      ),
    ).toBe(false);
    expect(
      english(quoteErrorMessage(new ApiError(404, "NOT_FOUND", `quote ${UUID} not found`))),
    ).toBe(false);
  });

  it("a Vietnamese BE message (a refusal with a bundle key) is still shown as is", () => {
    const vi = "Báo giá QT-1 không còn chờ duyệt giá.";
    expect(
      localizedServerErrorMessage(new ApiError(409, "QUOTE_PRICE_REVIEW_NOT_PENDING", vi)),
    ).toBe(vi);
  });
});
