import { describe, expect, it, vi } from "vitest";

import { PRICING_ERRORS } from "@/constants/labels-pricing-settings";

import { ApiError } from "@/lib/api/error";

import { pricingFormError } from "./pricing-form-error";

import type { UseFormSetError } from "react-hook-form";

describe("pricing field errors", () => {
  it("maps BE bracket paths onto known RHF paths, ignores unknown fields", () => {
    const setError = vi.fn<UseFormSetError<{ bands: { toKm: string }[] }>>();
    pricingFormError<{ bands: { toKm: string }[] }>(
      setError,
      ["bands.0.toKm"],
      new ApiError(400, "VALIDATION_FAILED", "Mốc chưa hợp lệ", {
        "bands[0].toKm": "Mốc phải tăng dần",
        unexpected: "Không ghi trường lạ",
      }),
    );
    expect(setError).toHaveBeenCalledExactlyOnceWith("bands.0.toKm", {
      type: "server",
      message: "Mốc phải tăng dần",
    });
  });
  it("duplicate plate key is a Vietnamese field error; optimistic lock explains reopening", () => {
    const setError = vi.fn<UseFormSetError<{ colourCount: string }>>();
    expect(
      pricingFormError<{ colourCount: string }>(
        setError,
        ["colourCount"],
        new ApiError(409, "PLATE_FEE_DEFAULT_DUPLICATE", "duplicate"),
        "colourCount",
      ),
    ).toBe(PRICING_ERRORS.PLATE_FEE_DEFAULT_DUPLICATE);
    expect(setError).toHaveBeenCalledWith("colourCount", {
      type: "server",
      message: PRICING_ERRORS.PLATE_FEE_DEFAULT_DUPLICATE,
    });
    expect(
      pricingFormError<{ colourCount: string }>(
        setError,
        ["colourCount"],
        new ApiError(409, "OPTIMISTIC_LOCK", "stale"),
      ),
    ).toBe(PRICING_ERRORS.OPTIMISTIC_LOCK);
  });
});
