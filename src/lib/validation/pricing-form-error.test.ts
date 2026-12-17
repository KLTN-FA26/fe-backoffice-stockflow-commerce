import { describe, expect, it, vi } from "vitest";

import { SETTINGS_ERRORS } from "@/constants/labels-settings";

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
  it("optimistic lock explains reopening", () => {
    const setError = vi.fn<UseFormSetError<{ code: string }>>();
    expect(
      pricingFormError<{ code: string }>(
        setError,
        ["code"],
        new ApiError(409, "OPTIMISTIC_LOCK", "stale"),
      ),
    ).toBe(SETTINGS_ERRORS.OPTIMISTIC_LOCK);
  });
});
